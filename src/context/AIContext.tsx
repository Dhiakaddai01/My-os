import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { AppId, Language, TaskPriority, ThemeMode } from '../types';
import { ALL_APP_IDS } from '../engine/appRegistry';
import {
  AIAuditEntry,
  AIConfigState,
  AIMemoryItem,
  AIPersonaProfile,
  AIProposedAction,
  AIStatusResponse,
  fetchAIStatus,
  loadAIConfig,
  saveAIConfig,
  todayIso,
} from '../engine/aiKernel';
import { useOS } from './OSContext';

interface AIContextValue {
  config: AIConfigState;
  status: AIStatusResponse;
  refreshStatus: () => Promise<void>;
  updateConfig: (patch: Partial<AIConfigState>) => void;
  updatePersona: (patch: Partial<AIPersonaProfile>) => void;
  addMemory: (item: Omit<AIMemoryItem, 'id' | 'createdAt'>) => void;
  toggleMemory: (id: string) => void;
  deleteMemory: (id: string) => void;
  togglePrivateFile: (fileId: string) => void;
  recordAuditAndUsage: (entry: Omit<AIAuditEntry, 'id' | 'createdAt'>) => void;
  clearAuditLog: () => void;
  isBudgetExceeded: boolean;
  executeProposedAction: (action: AIProposedAction) => Promise<{ ok: boolean; message: string }>;
}

const AIContext = createContext<AIContextValue | null>(null);

export const AIProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const os = useOS();
  const [config, setConfig] = useState<AIConfigState>(() => loadAIConfig(os.settings.userName));
  const [status, setStatus] = useState<AIStatusResponse>({
    configured: false,
    mode: 'checking',
    models: [],
  });

  useEffect(() => {
    saveAIConfig(config);
  }, [config]);

  const refreshStatus = useCallback(async () => {
    const next = await fetchAIStatus();
    setStatus(next);
  }, []);

  useEffect(() => {
    void refreshStatus();
  }, [refreshStatus]);

  const updateConfig = useCallback((patch: Partial<AIConfigState>) => {
    setConfig((prev) => ({ ...prev, ...patch }));
  }, []);

  const updatePersona = useCallback((patch: Partial<AIPersonaProfile>) => {
    setConfig((prev) => ({ ...prev, persona: { ...prev.persona, ...patch } }));
  }, []);

  const addMemory = useCallback((item: Omit<AIMemoryItem, 'id' | 'createdAt'>) => {
    setConfig((prev) => ({
      ...prev,
      memories: [
        {
          ...item,
          id: `mem-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`,
          createdAt: new Date().toISOString(),
        },
        ...prev.memories,
      ],
    }));
  }, []);

  const toggleMemory = useCallback((id: string) => {
    setConfig((prev) => ({
      ...prev,
      memories: prev.memories.map((m) => (m.id === id ? { ...m, enabled: !m.enabled } : m)),
    }));
  }, []);

  const deleteMemory = useCallback((id: string) => {
    setConfig((prev) => ({
      ...prev,
      memories: prev.memories.filter((m) => m.id !== id),
    }));
  }, []);

  const togglePrivateFile = useCallback((fileId: string) => {
    setConfig((prev) => {
      const exists = prev.privateFileIds.includes(fileId);
      return {
        ...prev,
        privateFileIds: exists
          ? prev.privateFileIds.filter((x) => x !== fileId)
          : [...prev.privateFileIds, fileId],
      };
    });
  }, []);

  const recordAuditAndUsage = useCallback((entry: Omit<AIAuditEntry, 'id' | 'createdAt'>) => {
    const today = todayIso();
    setConfig((prev) => {
      const baseUsage =
        prev.usage.date === today ? prev.usage : { date: today, requests: 0, approxTokens: 0 };
      const usage =
        entry.status === 'ok'
          ? {
              date: today,
              requests: baseUsage.requests + 1,
              approxTokens: baseUsage.approxTokens + entry.approxTokens,
            }
          : baseUsage;
      return {
        ...prev,
        usage,
        auditLog: [
          {
            ...entry,
            id: `aud-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`,
            createdAt: new Date().toISOString(),
          },
          ...prev.auditLog.slice(0, 79),
        ],
      };
    });
  }, []);

  const clearAuditLog = useCallback(() => {
    setConfig((prev) => ({ ...prev, auditLog: [] }));
  }, []);

  const isBudgetExceeded =
    config.usage.date === todayIso() && config.usage.approxTokens >= config.dailyTokenLimit;

  const executeProposedAction = useCallback(
    async (action: AIProposedAction): Promise<{ ok: boolean; message: string }> => {
      let payload: Record<string, unknown> = {};
      try {
        const parsed = JSON.parse(action.payloadJson || '{}');
        if (parsed && typeof parsed === 'object') payload = parsed as Record<string, unknown>;
      } catch {
        return { ok: false, message: 'صيغة معاملات الإجراء غير صالحة.' };
      }

      switch (action.type) {
        case 'create_file': {
          const name = String(payload.name || `ai-note-${Date.now().toString(36)}.md`).trim();
          const content = String(payload.content || '');
          const res = os.createFileNode(name, 'file', null, content);
          if (res.error) return { ok: false, message: res.error };
          os.pushNotification('تم إنشاء ملف بواسطة التوأم الذكي', name, 'success');
          return { ok: true, message: `تم إنشاء الملف: ${name}` };
        }
        case 'update_file': {
          const id = String(payload.id || '');
          if (!id) return { ok: false, message: 'معرّف الملف مفقود.' };
          if (config.privateFileIds.includes(id)) {
            return { ok: false, message: 'هذا الملف معزول كملف خاص ولا يُسمح بتعديله.' };
          }
          await os.saveSnapshotNow('Before AI update_file');
          const res = os.updateFileNode(id, { content: String(payload.content || '') });
          return res.ok
            ? { ok: true, message: 'تم تحديث الملف (تم حفظ لقطة استعادة مسبقة).' }
            : { ok: false, message: res.error || 'تعذّر تحديث الملف.' };
        }
        case 'create_task': {
          const title = String(payload.title || '').trim();
          if (!title) return { ok: false, message: 'عنوان المهمة فارغ.' };
          const prioRaw = String(payload.priority || 'medium');
          const priority: TaskPriority =
            prioRaw === 'high' || prioRaw === 'low' ? prioRaw : 'medium';
          const dueDate = String(payload.dueDate || todayIso());
          os.addTask(title, priority, dueDate);
          return { ok: true, message: `تمت إضافة المهمة: ${title}` };
        }
        case 'toggle_task': {
          const id = String(payload.id || '');
          if (!id) return { ok: false, message: 'معرّف المهمة مفقود.' };
          os.toggleTask(id);
          return { ok: true, message: 'تم تبديل حالة المهمة.' };
        }
        case 'create_event': {
          const title = String(payload.title || '').trim();
          if (!title) return { ok: false, message: 'عنوان الموعد فارغ.' };
          const date = String(payload.date || todayIso());
          const time = String(payload.time || '10:00');
          const notes = String(payload.notes || '');
          os.addEvent(title, date, time, notes);
          return { ok: true, message: `تمت جدولة الموعد: ${title} (${date} ${time})` };
        }
        case 'open_app': {
          const appId = String(payload.appId || '') as AppId;
          if (!ALL_APP_IDS.includes(appId)) {
            return { ok: false, message: `تطبيق غير معروف: ${appId}` };
          }
          os.openApp(appId);
          return { ok: true, message: `تم فتح التطبيق: ${appId}` };
        }
        case 'tile_windows':
          os.tileCurrentWorkspace();
          return { ok: true, message: 'تم تبليط النوافذ الحالية.' };
        case 'switch_workspace': {
          const idx = Math.max(1, Number(payload.index || 1)) - 1;
          const ws = os.settings.workspaces[idx];
          if (!ws) return { ok: false, message: 'مساحة العمل المطلوبة غير موجودة.' };
          os.switchWorkspace(ws.id);
          return { ok: true, message: `تم الانتقال إلى مساحة العمل ${idx + 1}.` };
        }
        case 'notify':
          os.pushNotification(
            String(payload.title || 'My-os AI'),
            payload.body ? String(payload.body) : undefined,
            'info',
          );
          return { ok: true, message: 'تم إرسال الإشعار.' };
        case 'set_theme': {
          const theme = payload.theme === 'light' ? 'light' : 'dark';
          os.updateSettings({ theme: theme as ThemeMode });
          return { ok: true, message: `تم تغيير المظهر إلى ${theme}.` };
        }
        case 'set_language': {
          const lang =
            payload.language === 'en' || payload.language === 'fr' ? payload.language : 'ar';
          os.updateSettings({ language: lang as Language });
          return { ok: true, message: `تم تغيير اللغة إلى ${lang}.` };
        }
        default:
          return { ok: false, message: `نوع الإجراء غير مدعوم: ${action.type}` };
      }
    },
    [os, config.privateFileIds],
  );

  return (
    <AIContext.Provider
      value={{
        config,
        status,
        refreshStatus,
        updateConfig,
        updatePersona,
        addMemory,
        toggleMemory,
        deleteMemory,
        togglePrivateFile,
        recordAuditAndUsage,
        clearAuditLog,
        isBudgetExceeded,
        executeProposedAction,
      }}
    >
      {children}
    </AIContext.Provider>
  );
};

export function useAI() {
  const ctx = useContext(AIContext);
  if (!ctx) throw new Error('useAI must be used within AIProvider');
  return ctx;
}
