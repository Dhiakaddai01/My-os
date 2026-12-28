import React, { useEffect, useMemo, useRef, useState } from 'react';
import { FileText, Globe, Moon, Search, Sun } from 'lucide-react';
import { AppId } from '../types';
import { useOS } from '../context/OSContext';
import { getAppLabel, useStrings } from '../i18n';
import { AppIcon } from './AppIcon';

const ALL_APPS: AppId[] = [
  'files',
  'notes',
  'tasks',
  'calendar',
  'terminal',
  'calculator',
  'settings',
];

export const CommandLauncher: React.FC = () => {
  const { settings, updateSettings, files, openApp, launcherOpen, setLauncherOpen } = useOS();
  const s = useStrings(settings.language);
  const [query, setQuery] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (launcherOpen) {
      setQuery('');
      window.setTimeout(() => inputRef.current?.focus(), 20);
    }
  }, [launcherOpen]);

  const q = query.trim().toLowerCase();

  const matchedApps = useMemo(() => {
    if (!q) return ALL_APPS;
    return ALL_APPS.filter((id) => {
      const ar = getAppLabel(id, 'ar').toLowerCase();
      const en = getAppLabel(id, 'en').toLowerCase();
      return ar.includes(q) || en.includes(q) || id.includes(q);
    });
  }, [q]);

  const matchedFiles = useMemo(() => {
    const textFiles = files.filter((f) => f.type === 'file');
    if (!q) return textFiles.slice(0, 4);
    return textFiles
      .filter(
        (f) =>
          f.name.toLowerCase().includes(q) ||
          (f.content ?? '').toLowerCase().includes(q),
      )
      .slice(0, 6);
  }, [files, q]);

  if (!launcherOpen) return null;

  return (
    <div
      className="fixed inset-0 z-[100] flex items-start justify-center pt-[14vh] px-4 bg-slate-950/45 backdrop-blur-xs"
      onClick={() => setLauncherOpen(false)}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-xl rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 shadow-2xl overflow-hidden text-slate-900 dark:text-slate-100"
      >
        <div className="flex items-center gap-3 px-4 py-3.5 border-b border-slate-200 dark:border-slate-800">
          <Search className="w-4 h-4 text-slate-400 shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={s.searchPlaceholder}
            className="w-full bg-transparent text-sm outline-none placeholder:text-slate-400 dark:placeholder:text-slate-500"
          />
          <button
            type="button"
            onClick={() => setLauncherOpen(false)}
            className="text-xs text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white px-2 py-1 rounded-md hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer shrink-0"
          >
            Esc
          </button>
        </div>

        <div className="max-h-[58vh] overflow-y-auto os-scroll p-2 space-y-3">
          {matchedApps.length > 0 && (
            <div>
              <div className="px-2.5 py-1 text-xs font-medium text-slate-500 dark:text-slate-400">
                {s.appsLabel}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-1">
                {matchedApps.map((appId) => (
                  <button
                    key={appId}
                    type="button"
                    onClick={() => {
                      openApp(appId);
                      setLauncherOpen(false);
                    }}
                    className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-start hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                  >
                    <AppIcon appId={appId} size="sm" />
                    <span className="text-sm font-medium truncate">
                      {getAppLabel(appId, settings.language)}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {matchedFiles.length > 0 && (
            <div>
              <div className="px-2.5 py-1 text-xs font-medium text-slate-500 dark:text-slate-400">
                {s.filesLabel}
              </div>
              <div className="space-y-0.5">
                {matchedFiles.map((file) => (
                  <button
                    key={file.id}
                    type="button"
                    onClick={() => {
                      openApp('notes', { fileId: file.id });
                      setLauncherOpen(false);
                    }}
                    className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-start hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                  >
                    <FileText className="w-4 h-4 text-slate-400 shrink-0" />
                    <span className="text-sm truncate">{file.name}</span>
                  </button>
                ))}
              </div>
            </div>
          )}

          <div>
            <div className="px-2.5 py-1 text-xs font-medium text-slate-500 dark:text-slate-400">
              {s.quickActions}
            </div>
            <div className="space-y-0.5">
              <button
                type="button"
                onClick={() => {
                  updateSettings({ theme: settings.theme === 'dark' ? 'light' : 'dark' });
                  setLauncherOpen(false);
                }}
                className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-start hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
              >
                {settings.theme === 'dark' ? (
                  <Sun className="w-4 h-4 text-slate-400 shrink-0" />
                ) : (
                  <Moon className="w-4 h-4 text-slate-400 shrink-0" />
                )}
                <span className="text-sm">{s.toggleTheme}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  updateSettings({ language: settings.language === 'ar' ? 'en' : 'ar' });
                  setLauncherOpen(false);
                }}
                className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-start hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
              >
                <Globe className="w-4 h-4 text-slate-400 shrink-0" />
                <span className="text-sm">{s.toggleLang}</span>
              </button>
            </div>
          </div>

          {matchedApps.length === 0 && matchedFiles.length === 0 && (
            <div className="py-8 text-center text-sm text-slate-500 dark:text-slate-400">
              {s.noResults}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
