import React, { useEffect, useMemo, useRef } from 'react';
import { useOS } from '../context/OSContext';
import { useCustomApps } from '../context/CustomAppsContext';
import {
  buildSandboxedSrcDoc,
  CUSTOM_APP_MAX_STORAGE_BYTES,
  CustomAppRecord,
  getCustomAppDisplayName,
  jsonByteSize,
} from '../engine/customApps';

interface CustomAppRunnerProps {
  app: Pick<CustomAppRecord, 'id' | 'nameAr' | 'nameEn' | 'permissions' | 'html' | 'data'>;
  reloadKey?: number;
  previewMode?: boolean;
  onRuntimeError?: (message: string) => void;
  className?: string;
}

function sanitizeNoteFileName(rawTitle: string): string {
  const cleaned = rawTitle
    .replace(/[\\/:*?"<>|]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 60);
  const base = cleaned || `note-${Date.now().toString(36)}`;
  return /\.(txt|md)$/i.test(base) ? base : `${base}.txt`;
}

export const CustomAppRunner: React.FC<CustomAppRunnerProps> = ({
  app,
  reloadKey = 0,
  previewMode = false,
  onRuntimeError,
  className = '',
}) => {
  const os = useOS();
  const customApps = useCustomApps();
  const iframeRef = useRef<HTMLIFrameElement>(null);

  const previewStoreRef = useRef<Record<string, unknown>>({});
  const appRef = useRef(app);
  appRef.current = app;

  const initialDataRef = useRef<Record<string, unknown>>(app.data || {});
  const permsKey = app.permissions.slice().sort().join(',');

  // Reset initial snapshot only when loading a different app, code, permissions, or explicit reload
  const srcDoc = useMemo(() => {
    const hydratedData = previewMode ? {} : appRef.current.data || {};
    initialDataRef.current = hydratedData;
    previewStoreRef.current = {};
    return buildSandboxedSrcDoc(
      {
        id: appRef.current.id,
        nameAr: appRef.current.nameAr,
        nameEn: appRef.current.nameEn,
        permissions: appRef.current.permissions,
        html: appRef.current.html,
        data: hydratedData,
      },
      os.settings.theme === 'light' ? 'light' : 'dark',
      os.settings.language
    );
    // Intentionally exclude app.data and theme/language so saves & theme toggles never reload iframe state
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [app.id, app.html, permsKey, reloadKey, previewMode]);

  // Live sync theme & language without reloading iframe
  useEffect(() => {
    const win = iframeRef.current?.contentWindow;
    if (!win) return;
    try {
      win.postMessage(
        {
          type: 'myos:theme',
          theme: os.settings.theme === 'light' ? 'light' : 'dark',
          lang: os.settings.language,
        },
        '*'
      );
    } catch {
      // Ignore detached frame
    }
  }, [os.settings.theme, os.settings.language]);

  useEffect(() => {
    const handleMessage = (event: MessageEvent) => {
      const targetWin = iframeRef.current?.contentWindow;
      if (!targetWin || event.source !== targetWin) return;

      const msg = event.data;
      if (!msg || typeof msg !== 'object' || msg.__myosBridge !== true) return;
      const current = appRef.current;

      switch (msg.type) {
        case 'myos:runtime_error': {
          const text = typeof msg.message === 'string' ? msg.message.slice(0, 400) : 'Runtime error';
          const lineInfo = typeof msg.line === 'number' && msg.line > 0 ? ` (line ${msg.line})` : '';
          const full = `${text}${lineInfo}`;
          if (!previewMode) {
            customApps.recordRuntimeError(current.id, full);
          }
          onRuntimeError?.(full);
          break;
        }

        case 'myos:storage_get': {
          const reqId = typeof msg.reqId === 'string' ? msg.reqId.slice(0, 32) : '';
          const key = typeof msg.key === 'string' ? msg.key.trim().slice(0, 80) : '';
          if (!reqId || !key || !current.permissions.includes('storage')) {
            targetWin.postMessage({ type: 'myos:storage_reply', reqId, found: false }, '*');
            return;
          }
          const store = previewMode ? previewStoreRef.current : current.data || {};
          const found = Object.prototype.hasOwnProperty.call(store, key);
          targetWin.postMessage(
            {
              type: 'myos:storage_reply',
              reqId,
              found,
              value: found ? store[key] : undefined,
            },
            '*'
          );
          break;
        }

        case 'myos:storage_set': {
          const key = typeof msg.key === 'string' ? msg.key.trim().slice(0, 80) : '';
          if (!key || !current.permissions.includes('storage')) return;
          if (jsonByteSize(msg.value) > CUSTOM_APP_MAX_STORAGE_BYTES) return;
          if (previewMode) {
            const candidate = { ...previewStoreRef.current, [key]: msg.value };
            if (jsonByteSize(candidate) <= CUSTOM_APP_MAX_STORAGE_BYTES) {
              previewStoreRef.current = candidate;
            }
          } else {
            customApps.setAppDataKey(current.id, key, msg.value);
          }
          break;
        }

        case 'myos:notify': {
          if (!current.permissions.includes('notify')) return;
          const title = typeof msg.title === 'string' ? msg.title.trim().slice(0, 80) : '';
          const body = typeof msg.body === 'string' ? msg.body.trim().slice(0, 200) : '';
          if (title) {
            os.pushNotification(
              title,
              body || getCustomAppDisplayName(current, os.settings.language),
              'info'
            );
          }
          break;
        }

        case 'myos:add_task': {
          if (previewMode || !current.permissions.includes('tasks')) return;
          const title = typeof msg.title === 'string' ? msg.title.trim().slice(0, 120) : '';
          const priority =
            msg.priority === 'high' || msg.priority === 'low' ? msg.priority : 'medium';
          if (title) {
            os.addTask(title, priority, new Date().toISOString().slice(0, 10));
            os.pushNotification(
              os.settings.language === 'ar' ? 'تمت إضافة مهمة' : 'Task Added',
              title,
              'success'
            );
          }
          break;
        }

        case 'myos:create_note': {
          if (previewMode || !current.permissions.includes('notes')) return;
          const rawTitle = typeof msg.title === 'string' ? msg.title : 'Note';
          const content = typeof msg.content === 'string' ? msg.content.slice(0, 4000) : '';
          const fileName = sanitizeNoteFileName(rawTitle);
          const res = os.createFileNode(fileName, 'file', null, content);
          if (res.node) {
            os.pushNotification(
              os.settings.language === 'ar' ? 'تم حفظ الملاحظة' : 'Note Saved',
              fileName,
              'success'
            );
          }
          break;
        }

        default:
          break;
      }
    };

    window.addEventListener('message', handleMessage);
    return () => window.removeEventListener('message', handleMessage);
  }, [customApps, onRuntimeError, os, previewMode]);

  return (
    <iframe
      ref={iframeRef}
      title={getCustomAppDisplayName(app, os.settings.language)}
      sandbox="allow-scripts allow-forms allow-downloads"
      srcDoc={srcDoc}
      className={`w-full h-full border-0 bg-transparent ${className}`}
    />
  );
};
