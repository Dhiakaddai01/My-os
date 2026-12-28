import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import {
  AppId,
  CalendarEvent,
  FileNode,
  NotificationItem,
  OSPlugin,
  OSSettings,
  PersistedWorkspaceV2,
  TaskItem,
  TaskPriority,
  WindowPayload,
  WindowState,
} from '../types';
import { APP_REGISTRY, resolveAppForFile } from '../engine/appRegistry';
import { eventBus } from '../engine/eventBus';
import {
  collectSubtreeIds,
  getFolderChain,
  validateFileName,
} from '../engine/vfs';
import {
  clearAllStorage,
  createSnapshot,
  listSnapshots,
  loadWorkspaceFromStorage,
  saveWorkspaceAtomically,
  StoredSnapshot,
} from '../engine/storage';
import { clampWindowToViewport, computeTileLayout } from '../engine/snapping';
import { perfMonitor } from '../engine/performance';
import { DEFAULT_PLUGINS, matchShortcut } from '../engine/pluginSystem';
import { DEFAULT_SETTINGS, DEFAULT_SHORTCUTS, DEFAULT_WORKSPACES, INITIAL_EVENTS, INITIAL_FILES, INITIAL_TASKS } from '../data/seed';

function uid(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

function createInitialWindows(): WindowState[] {
  const isNarrow = typeof window !== 'undefined' && window.innerWidth < 768;
  const def = APP_REGISTRY.notes;
  const vw = typeof window !== 'undefined' ? window.innerWidth : 1280;
  const vh = typeof window !== 'undefined' ? window.innerHeight : 800;
  const width = Math.min(def.defaultWidth, Math.max(320, vw - 80));
  const height = Math.min(def.defaultHeight, Math.max(360, vh - 150));
  return [
    {
      id: 'win-notes-initial',
      appId: 'notes',
      workspaceId: 'ws-1',
      instanceNumber: 1,
      x: isNarrow ? 0 : Math.max(24, Math.round((vw - width) / 2)),
      y: isNarrow ? 0 : Math.max(52, Math.round((vh - height) / 2) - 18),
      width,
      height,
      zIndex: 10,
      isMinimized: false,
      isMaximized: isNarrow,
      reloadKey: 0,
      payload: { fileId: 'file-welcome' },
    },
  ];
}

interface OSContextValue {
  hydrated: boolean;
  storageEngine: 'indexeddb' | 'localstorage';
  settings: OSSettings;
  updateSettings: (patch: Partial<OSSettings>) => void;
  files: FileNode[];
  createFileNode: (
    name: string,
    type: 'folder' | 'file',
    parentId: string | null,
    content?: string,
  ) => { node?: FileNode; error?: string };
  updateFileNode: (
    id: string,
    patch: Partial<Pick<FileNode, 'name' | 'content' | 'parentId'>>,
  ) => { ok: boolean; error?: string };
  duplicateFileNode: (id: string) => FileNode | null;
  moveFileToTrash: (id: string) => void;
  restoreFromTrash: (id: string) => void;
  deletePermanently: (id: string) => void;
  emptyTrash: () => void;
  getFolderPath: (folderId: string | null) => FileNode[];
  openFileWithDefaultApp: (node: FileNode) => void;
  importExternalFiles: (list: FileList, parentId: string | null) => Promise<number>;
  undo: () => boolean;
  redo: () => boolean;
  canUndo: boolean;
  canRedo: boolean;
  tasks: TaskItem[];
  addTask: (title: string, priority: TaskPriority, dueDate: string) => void;
  toggleTask: (id: string) => void;
  deleteTask: (id: string) => void;
  clearCompletedTasks: () => void;
  events: CalendarEvent[];
  addEvent: (title: string, date: string, time: string, notes: string) => void;
  deleteEvent: (id: string) => void;
  windows: WindowState[];
  visibleWindows: WindowState[];
  activeWindowId: string | null;
  openApp: (appId: AppId, payload?: WindowPayload, forceNewInstance?: boolean) => void;
  focusWindow: (id: string) => void;
  closeWindow: (id: string) => void;
  reloadWindow: (id: string) => void;
  minimizeWindow: (id: string) => void;
  toggleMaximizeWindow: (id: string) => void;
  moveWindow: (id: string, x: number, y: number) => void;
  resizeWindow: (id: string, width: number, height: number) => void;
  applyWindowRect: (id: string, x: number, y: number, width: number, height: number, maximized?: boolean) => void;
  moveWindowToWorkspace: (id: string, workspaceId: string) => void;
  switchWorkspace: (workspaceId: string) => void;
  tileCurrentWorkspace: () => void;
  safeResetLayout: () => void;
  launcherOpen: boolean;
  setLauncherOpen: React.Dispatch<React.SetStateAction<boolean>>;
  notifications: NotificationItem[];
  toasts: NotificationItem[];
  notificationCenterOpen: boolean;
  setNotificationCenterOpen: React.Dispatch<React.SetStateAction<boolean>>;
  pushNotification: (title: string, body?: string, level?: NotificationItem['level']) => void;
  markAllNotificationsRead: () => void;
  clearNotifications: () => void;
  dismissToast: (id: string) => void;
  switcherOpen: boolean;
  setSwitcherOpen: React.Dispatch<React.SetStateAction<boolean>>;
  plugins: OSPlugin[];
  addPlugin: (plugin: Omit<OSPlugin, 'id'>) => void;
  togglePlugin: (id: string) => void;
  deletePlugin: (id: string) => void;
  snapshots: StoredSnapshot[];
  saveSnapshotNow: (label?: string) => Promise<void>;
  restoreSnapshotById: (id: string) => Promise<void>;
  exportWorkspaceJson: () => string;
  importWorkspaceJson: (jsonText: string) => Promise<boolean>;
  resetWorkspace: () => Promise<void>;
}

const OSContext = createContext<OSContextValue | null>(null);

export const OSProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [hydrated, setHydrated] = useState(false);
  const [storageEngine, setStorageEngine] = useState<'indexeddb' | 'localstorage'>('indexeddb');
  const [settings, setSettings] = useState<OSSettings>(DEFAULT_SETTINGS);
  const [files, setFiles] = useState<FileNode[]>(INITIAL_FILES);
  const [tasks, setTasks] = useState<TaskItem[]>(INITIAL_TASKS);
  const [events, setEvents] = useState<CalendarEvent[]>(INITIAL_EVENTS);
  const [windows, setWindows] = useState<WindowState[]>(() => createInitialWindows());
  const [plugins, setPlugins] = useState<OSPlugin[]>(DEFAULT_PLUGINS);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [toasts, setToasts] = useState<NotificationItem[]>([]);
  const [snapshots, setSnapshots] = useState<StoredSnapshot[]>([]);

  const [launcherOpen, setLauncherOpen] = useState(false);
  const [notificationCenterOpen, setNotificationCenterOpen] = useState(false);
  const [switcherOpen, setSwitcherOpen] = useState(false);

  // Undo / Redo stacks for virtual filesystem
  const undoStackRef = useRef<FileNode[][]>([]);
  const redoStackRef = useRef<FileNode[][]>([]);
  const [historyVersion, setHistoryVersion] = useState(0);

  const zCounterRef = useRef(30);
  const saveTimerRef = useRef<number | null>(null);

  const pushNotification = useCallback(
    (title: string, body?: string, level: NotificationItem['level'] = 'info') => {
      const item: NotificationItem = {
        id: uid('notif'),
        title,
        body,
        level,
        createdAt: new Date().toISOString(),
        read: false,
      };
      setNotifications((prev) => [item, ...prev].slice(0, 40));
      setToasts((prev) => [item, ...prev].slice(0, 3));
      window.setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== item.id));
      }, 4000);
    },
    [],
  );

  // Subscribe to EventBus notification channel
  useEffect(() => {
    return eventBus.on('notification:push', (p) => {
      pushNotification(p.title, p.body, p.level);
    });
  }, [pushNotification]);

  // Hydrate workspace from IndexedDB / localStorage v1 migration
  useEffect(() => {
    let active = true;
    (async () => {
      const result = await loadWorkspaceFromStorage();
      if (!active) return;

      if (result.engine !== 'none') {
        setStorageEngine(result.engine);
      }

      if (result.data) {
        const d = result.data;
        const mergedSettings: OSSettings = {
          ...DEFAULT_SETTINGS,
          ...(d.settings ?? {}),
          shortcuts: { ...DEFAULT_SHORTCUTS, ...(d.settings?.shortcuts ?? {}) },
          workspaces:
            Array.isArray(d.settings?.workspaces) && d.settings.workspaces.length > 0
              ? d.settings.workspaces
              : DEFAULT_WORKSPACES,
        };
        setSettings(mergedSettings);
        if (Array.isArray(d.files)) setFiles(d.files);
        if (Array.isArray(d.tasks)) setTasks(d.tasks);
        if (Array.isArray(d.events)) setEvents(d.events);
        if (Array.isArray(d.plugins)) setPlugins(d.plugins);
        if (Array.isArray(d.notifications)) setNotifications(d.notifications);

        if (Array.isArray(d.windows) && d.windows.length > 0) {
          const vw = window.innerWidth;
          const vh = window.innerHeight;
          const restored = d.windows
            .filter((w) => w && APP_REGISTRY[w.appId])
            .map((w) => {
              const def = APP_REGISTRY[w.appId];
              const clamped = clampWindowToViewport(w, vw, vh, def.minWidth, def.minHeight);
              if (clamped.zIndex > zCounterRef.current) zCounterRef.current = clamped.zIndex;
              return {
                ...clamped,
                workspaceId: w.workspaceId || mergedSettings.activeWorkspaceId || 'ws-1',
                instanceNumber: w.instanceNumber || 1,
                reloadKey: 0,
              };
            });
          setWindows(restored);
        }

        if (result.migratedFromV1) {
          pushNotification(
            mergedSettings.language === 'ar'
              ? 'تمت ترقية مساحة العمل إلى الإصدار الجديد'
              : 'Workspace migrated to v2 storage',
            mergedSettings.language === 'ar'
              ? 'تم نقل ملفاتك ومهامك تلقائياً إلى IndexedDB.'
              : 'Your files and tasks were migrated to IndexedDB.',
            'success',
          );
        }
        if (result.recoveredFromBackup) {
          pushNotification(
            mergedSettings.language === 'ar'
              ? 'تم استرداد البيانات من النسخة الاحتياطية'
              : 'Recovered from backup snapshot',
            undefined,
            'warning',
          );
        }
      }

      const snaps = await listSnapshots();
      if (active) setSnapshots(snaps);
      if (active) setHydrated(true);
    })();
    return () => {
      active = false;
    };
  }, [pushNotification]);

  // Debounced atomic persistence
  useEffect(() => {
    if (!hydrated) return;
    if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);
    saveTimerRef.current = window.setTimeout(async () => {
      const payload: PersistedWorkspaceV2 = {
        schemaVersion: 2,
        savedAt: new Date().toISOString(),
        settings,
        files,
        tasks,
        events,
        windows,
        plugins,
        notifications: notifications.slice(0, 25),
      };
      try {
        const res = await saveWorkspaceAtomically(payload);
        setStorageEngine(res.engine);
        perfMonitor.recordSave(res.bytes, res.engine);
        eventBus.emit('storage:saved', res);
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Storage write failed';
        eventBus.emit('storage:error', { message: msg });
        pushNotification(
          settings.language === 'ar' ? 'تعذر حفظ البيانات' : 'Failed to save workspace',
          msg,
          'error',
        );
      }
    }, 320);

    return () => {
      if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);
    };
  }, [hydrated, settings, files, tasks, events, windows, plugins, notifications, pushNotification]);

  // Sync HTML attributes for theme, language, RTL/LTR, and accent
  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle('dark', settings.theme === 'dark');
    root.lang = settings.language;
    root.dir = settings.language === 'ar' ? 'rtl' : 'ltr';
    root.setAttribute('data-accent', settings.accent);
  }, [settings.theme, settings.language, settings.accent]);

  // Viewport clamping on window resize
  useEffect(() => {
    const onResize = () => {
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      setWindows((prev) =>
        prev.map((w) => {
          const def = APP_REGISTRY[w.appId];
          return w.isMaximized ? w : clampWindowToViewport(w, vw, vh, def.minWidth, def.minHeight);
        }),
      );
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  const recordFsHistory = useCallback((prevSnapshot: FileNode[]) => {
    undoStackRef.current.push(prevSnapshot);
    if (undoStackRef.current.length > 30) undoStackRef.current.shift();
    redoStackRef.current = [];
    setHistoryVersion((v) => v + 1);
  }, []);

  const undo = useCallback((): boolean => {
    const prev = undoStackRef.current.pop();
    if (!prev) return false;
    setFiles((current) => {
      redoStackRef.current.push(current);
      return prev;
    });
    setHistoryVersion((v) => v + 1);
    eventBus.emit('fs:changed', { reason: 'undo' });
    return true;
  }, []);

  const redo = useCallback((): boolean => {
    const next = redoStackRef.current.pop();
    if (!next) return false;
    setFiles((current) => {
      undoStackRef.current.push(current);
      return next;
    });
    setHistoryVersion((v) => v + 1);
    eventBus.emit('fs:changed', { reason: 'redo' });
    return true;
  }, []);

  const updateSettings = useCallback((patch: Partial<OSSettings>) => {
    setSettings((prev) => ({ ...prev, ...patch }));
  }, []);

  const createFileNode = useCallback(
    (
      name: string,
      type: 'folder' | 'file',
      parentId: string | null,
      content = '',
    ): { node?: FileNode; error?: string } => {
      const siblings = files.filter((f) => f.parentId === parentId && !f.trashedAt);
      const validation = validateFileName(name, siblings);
      if (!validation.valid) {
        return {
          error: settings.language === 'ar' ? validation.errorAr : validation.errorEn,
        };
      }
      const now = new Date().toISOString();
      const node: FileNode = {
        id: uid(type),
        name: validation.sanitized,
        type,
        parentId,
        content: type === 'file' ? content : undefined,
        createdAt: now,
        updatedAt: now,
        trashedAt: null,
      };
      setFiles((prev) => {
        recordFsHistory(prev);
        return [...prev, node];
      });
      eventBus.emit('fs:changed', { reason: 'create', id: node.id });
      return { node };
    },
    [files, settings.language, recordFsHistory],
  );

  const updateFileNode = useCallback(
    (
      id: string,
      patch: Partial<Pick<FileNode, 'name' | 'content' | 'parentId'>>,
    ): { ok: boolean; error?: string } => {
      const target = files.find((f) => f.id === id);
      if (!target) return { ok: false, error: 'File not found' };

      if (patch.name !== undefined || patch.parentId !== undefined) {
        const nextParent = patch.parentId !== undefined ? patch.parentId : target.parentId;
        const nextName = patch.name !== undefined ? patch.name : target.name;
        // Prevent moving a folder into itself or its descendant
        if (target.type === 'folder' && nextParent) {
          const subtree = collectSubtreeIds(files, target.id);
          if (subtree.has(nextParent)) {
            return {
              ok: false,
              error:
                settings.language === 'ar'
                  ? 'لا يمكن نقل مجلد داخل نفسه.'
                  : 'Cannot move a folder into itself.',
            };
          }
        }
        const siblings = files.filter((f) => f.parentId === nextParent && !f.trashedAt);
        const validation = validateFileName(nextName, siblings, id);
        if (!validation.valid) {
          return {
            ok: false,
            error: settings.language === 'ar' ? validation.errorAr : validation.errorEn,
          };
        }
      }

      const now = new Date().toISOString();
      setFiles((prev) => {
        // Record undo only on structural changes (rename / move), not every keystroke
        if (patch.name !== undefined || patch.parentId !== undefined) {
          recordFsHistory(prev);
        }
        return prev.map((node) =>
          node.id === id ? { ...node, ...patch, updatedAt: now } : node,
        );
      });
      eventBus.emit('fs:changed', { reason: 'update', id });
      return { ok: true };
    },
    [files, settings.language, recordFsHistory],
  );

  const duplicateFileNode = useCallback(
    (id: string): FileNode | null => {
      const target = files.find((f) => f.id === id && !f.trashedAt);
      if (!target || target.type !== 'file') return null;
      const dot = target.name.lastIndexOf('.');
      const base = dot > 0 ? target.name.slice(0, dot) : target.name;
      const ext = dot > 0 ? target.name.slice(dot) : '';
      let copyName = `${base} (copy)${ext}`;
      let idx = 2;
      const siblings = files.filter((f) => f.parentId === target.parentId && !f.trashedAt);
      while (siblings.some((s) => s.name.toLowerCase() === copyName.toLowerCase())) {
        copyName = `${base} (${idx++})${ext}`;
      }
      const res = createFileNode(copyName, 'file', target.parentId, target.content ?? '');
      return res.node ?? null;
    },
    [files, createFileNode],
  );

  const moveFileToTrash = useCallback(
    (id: string) => {
      const now = new Date().toISOString();
      setFiles((prev) => {
        recordFsHistory(prev);
        const subtree = collectSubtreeIds(prev, id);
        return prev.map((item) =>
          subtree.has(item.id)
            ? {
                ...item,
                trashedAt: now,
                originalParentId: item.id === id ? item.parentId : item.originalParentId ?? item.parentId,
              }
            : item,
        );
      });
      eventBus.emit('fs:changed', { reason: 'trash', id });
    },
    [recordFsHistory],
  );

  const restoreFromTrash = useCallback(
    (id: string) => {
      setFiles((prev) => {
        recordFsHistory(prev);
        const subtree = collectSubtreeIds(prev, id);
        return prev.map((item) => {
          if (!subtree.has(item.id)) return item;
          const restoredParent =
            item.id === id
              ? item.originalParentId && prev.some((p) => p.id === item.originalParentId && !p.trashedAt)
                ? item.originalParentId
                : null
              : item.parentId;
          return { ...item, trashedAt: null, parentId: restoredParent };
        });
      });
      eventBus.emit('fs:changed', { reason: 'restore', id });
    },
    [recordFsHistory],
  );

  const deletePermanently = useCallback(
    (id: string) => {
      setFiles((prev) => {
        recordFsHistory(prev);
        const subtree = collectSubtreeIds(prev, id);
        return prev.filter((item) => !subtree.has(item.id));
      });
      eventBus.emit('fs:changed', { reason: 'delete', id });
    },
    [recordFsHistory],
  );

  const emptyTrash = useCallback(() => {
    setFiles((prev) => {
      recordFsHistory(prev);
      return prev.filter((item) => !item.trashedAt);
    });
    eventBus.emit('fs:changed', { reason: 'empty_trash' });
  }, [recordFsHistory]);

  const getFolderPath = useCallback(
    (folderId: string | null): FileNode[] => getFolderChain(files, folderId),
    [files],
  );

  const importExternalFiles = useCallback(
    async (list: FileList, parentId: string | null): Promise<number> => {
      let imported = 0;
      for (const file of Array.from(list)) {
        const text = await file.text().catch(() => '');
        const cleanName = file.name.trim() || `imported-${imported + 1}.txt`;
        let candidate = cleanName;
        const siblings = files.filter((f) => f.parentId === parentId && !f.trashedAt);
        let n = 1;
        while (siblings.some((s) => s.name.toLowerCase() === candidate.toLowerCase())) {
          const dot = cleanName.lastIndexOf('.');
          candidate =
            dot > 0
              ? `${cleanName.slice(0, dot)}-${n}${cleanName.slice(dot)}`
              : `${cleanName}-${n}`;
          n++;
        }
        const now = new Date().toISOString();
        setFiles((prev) => [
          ...prev,
          {
            id: uid('file'),
            name: candidate,
            type: 'file',
            parentId,
            content: text,
            createdAt: now,
            updatedAt: now,
            trashedAt: null,
          },
        ]);
        imported++;
      }
      if (imported > 0) {
        pushNotification(
          settings.language === 'ar'
            ? `تم استيراد ${imported} ملف`
            : `Imported ${imported} file(s)`,
          undefined,
          'success',
        );
      }
      return imported;
    },
    [files, settings.language, pushNotification],
  );

  const addTask = useCallback((title: string, priority: TaskPriority, dueDate: string) => {
    const clean = title.trim();
    if (!clean) return;
    setTasks((prev) => {
      const next = [
        {
          id: uid('task'),
          title: clean,
          completed: false,
          priority,
          dueDate,
          createdAt: new Date().toISOString(),
        },
        ...prev,
      ];
      eventBus.emit('tasks:changed', { count: next.length });
      return next;
    });
  }, []);

  const toggleTask = useCallback((id: string) => {
    setTasks((prev) => prev.map((t) => (t.id === id ? { ...t, completed: !t.completed } : t)));
  }, []);

  const deleteTask = useCallback((id: string) => {
    setTasks((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const clearCompletedTasks = useCallback(() => {
    setTasks((prev) => prev.filter((t) => !t.completed));
  }, []);

  const addEvent = useCallback((title: string, date: string, time: string, notes: string) => {
    const clean = title.trim();
    if (!clean || !date) return;
    setEvents((prev) => {
      const next = [
        ...prev,
        {
          id: uid('event'),
          title: clean,
          date,
          time: time || '09:00',
          notes: notes.trim(),
        },
      ];
      eventBus.emit('events:changed', { count: next.length });
      return next;
    });
  }, []);

  const deleteEvent = useCallback((id: string) => {
    setEvents((prev) => prev.filter((ev) => ev.id !== id));
  }, []);

  const focusWindow = useCallback((id: string) => {
    zCounterRef.current += 1;
    const z = zCounterRef.current;
    setWindows((prev) =>
      prev.map((w) => (w.id === id ? { ...w, zIndex: z, isMinimized: false } : w)),
    );
  }, []);

  const openApp = useCallback(
    (appId: AppId, payload?: WindowPayload, forceNewInstance = false) => {
      const started = performance.now();
      const def = APP_REGISTRY[appId];
      zCounterRef.current += 1;
      const z = zCounterRef.current;

      setWindows((prev) => {
        const wsId = settings.activeWorkspaceId;
        const canMulti = forceNewInstance && def.allowMultiInstance;
        const existing = canMulti
          ? undefined
          : prev.find((w) => w.appId === appId && w.workspaceId === wsId);

        if (existing) {
          const durationMs = performance.now() - started;
          perfMonitor.recordAppOpen(appId, durationMs);
          eventBus.emit('window:opened', { windowId: existing.id, appId, durationMs });
          return prev.map((w) =>
            w.id === existing.id
              ? {
                  ...w,
                  zIndex: z,
                  isMinimized: false,
                  payload: payload ? { ...w.payload, ...payload } : w.payload,
                }
              : w,
          );
        }

        const existingCount = prev.filter((w) => w.appId === appId).length;
        const vw = window.innerWidth;
        const vh = window.innerHeight;
        const isNarrow = vw < 768;
        const offset = (prev.filter((w) => w.workspaceId === wsId).length % 6) * 26;
        const width = Math.min(def.defaultWidth, Math.max(def.minWidth, vw - 48));
        const height = Math.min(def.defaultHeight, Math.max(def.minHeight, vh - 140));
        const x = isNarrow
          ? 0
          : Math.max(16, Math.min(vw - width - 16, Math.round((vw - width) / 2) + offset - 32));
        const y = isNarrow
          ? 0
          : Math.max(46, Math.min(vh - height - 92, Math.round((vh - height) / 2) + offset - 28));
        const newId = uid(`win-${appId}`);
        const durationMs = performance.now() - started;
        perfMonitor.recordAppOpen(appId, durationMs);
        eventBus.emit('window:opened', { windowId: newId, appId, durationMs });

        return [
          ...prev,
          {
            id: newId,
            appId,
            workspaceId: wsId,
            instanceNumber: existingCount + 1,
            x,
            y,
            width,
            height,
            zIndex: z,
            isMinimized: false,
            isMaximized: isNarrow,
            reloadKey: 0,
            payload,
          },
        ];
      });
    },
    [settings.activeWorkspaceId],
  );

  const openFileWithDefaultApp = useCallback(
    (node: FileNode) => {
      if (node.type === 'folder') {
        openApp('files', { initialFolderId: node.id });
      } else {
        const targetApp = resolveAppForFile(node.name);
        openApp(targetApp, { fileId: node.id });
      }
    },
    [openApp],
  );

  const closeWindow = useCallback((id: string) => {
    setWindows((prev) => {
      const target = prev.find((w) => w.id === id);
      if (target) {
        eventBus.emit('window:closed', { windowId: id, appId: target.appId });
      }
      return prev.filter((w) => w.id !== id);
    });
  }, []);

  const reloadWindow = useCallback((id: string) => {
    setWindows((prev) =>
      prev.map((w) => (w.id === id ? { ...w, reloadKey: (w.reloadKey ?? 0) + 1 } : w)),
    );
  }, []);

  const minimizeWindow = useCallback((id: string) => {
    setWindows((prev) => prev.map((w) => (w.id === id ? { ...w, isMinimized: true } : w)));
  }, []);

  const toggleMaximizeWindow = useCallback((id: string) => {
    setWindows((prev) =>
      prev.map((w) => (w.id === id ? { ...w, isMaximized: !w.isMaximized } : w)),
    );
  }, []);

  const moveWindow = useCallback((id: string, x: number, y: number) => {
    setWindows((prev) => prev.map((w) => (w.id === id ? { ...w, x, y } : w)));
  }, []);

  const resizeWindow = useCallback((id: string, width: number, height: number) => {
    setWindows((prev) => prev.map((w) => (w.id === id ? { ...w, width, height } : w)));
  }, []);

  const applyWindowRect = useCallback(
    (id: string, x: number, y: number, width: number, height: number, maximized = false) => {
      setWindows((prev) =>
        prev.map((w) => (w.id === id ? { ...w, x, y, width, height, isMaximized: maximized } : w)),
      );
    },
    [],
  );

  const moveWindowToWorkspace = useCallback((id: string, workspaceId: string) => {
    setWindows((prev) =>
      prev.map((w) => (w.id === id ? { ...w, workspaceId } : w)),
    );
  }, []);

  const switchWorkspace = useCallback((workspaceId: string) => {
    setSettings((prev) => ({ ...prev, activeWorkspaceId: workspaceId }));
    eventBus.emit('workspace:switched', { workspaceId });
  }, []);

  const tileCurrentWorkspace = useCallback(() => {
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    setWindows((prev) => {
      const wsId = settings.activeWorkspaceId;
      const targets = prev.filter((w) => w.workspaceId === wsId && !w.isMinimized);
      if (targets.length === 0) return prev;
      const rects = computeTileLayout(targets.length, vw, vh);
      const map = new Map(targets.map((t, idx) => [t.id, rects[idx]]));
      return prev.map((w) => {
        const r = map.get(w.id);
        return r ? { ...w, ...r, isMaximized: false } : w;
      });
    });
  }, [settings.activeWorkspaceId]);

  const safeResetLayout = useCallback(() => {
    setWindows(createInitialWindows());
    pushNotification(
      settings.language === 'ar'
        ? 'تمت إعادة ضبط تخطيط النوافذ'
        : 'Window layout restored',
      settings.language === 'ar'
        ? 'بقيت جميع ملفاتك ومهامك محفوظة.'
        : 'All your files and tasks remain safe.',
      'info',
    );
  }, [settings.language, pushNotification]);

  const visibleWindows = useMemo(
    () => windows.filter((w) => w.workspaceId === settings.activeWorkspaceId),
    [windows, settings.activeWorkspaceId],
  );

  const activeWindowId = useMemo(() => {
    const open = visibleWindows.filter((w) => !w.isMinimized);
    if (open.length === 0) return null;
    return open.reduce((top, cur) => (cur.zIndex > top.zIndex ? cur : top)).id;
  }, [visibleWindows]);

  // Global Shortcut Manager
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const sc = settings.shortcuts ?? DEFAULT_SHORTCUTS;
      const tag = (e.target as HTMLElement)?.tagName;
      const isEditingText = tag === 'INPUT' || tag === 'TEXTAREA' || (e.target as HTMLElement)?.isContentEditable;

      if (matchShortcut(e, sc.launcher)) {
        e.preventDefault();
        setLauncherOpen((p) => !p);
        return;
      }
      if (e.key === 'Escape') {
        setLauncherOpen(false);
        setNotificationCenterOpen(false);
        setSwitcherOpen(false);
        return;
      }
      if (matchShortcut(e, sc.tileWindows)) {
        e.preventDefault();
        tileCurrentWorkspace();
        return;
      }
      if (matchShortcut(e, sc.closeWindow) && activeWindowId) {
        e.preventDefault();
        closeWindow(activeWindowId);
        return;
      }
      if (e.altKey && e.key === 'Tab' && visibleWindows.length > 0) {
        e.preventDefault();
        setSwitcherOpen(true);
        return;
      }
      if (matchShortcut(e, sc.workspace1)) {
        e.preventDefault();
        switchWorkspace('ws-1');
        return;
      }
      if (matchShortcut(e, sc.workspace2)) {
        e.preventDefault();
        switchWorkspace('ws-2');
        return;
      }
      if (matchShortcut(e, sc.workspace3)) {
        e.preventDefault();
        switchWorkspace('ws-3');
        return;
      }
      if (!isEditingText && matchShortcut(e, sc.undo)) {
        if (undo()) {
          e.preventDefault();
          pushNotification(
            settings.language === 'ar' ? 'تم التراجع عن آخر عملية' : 'Undid last file operation',
            undefined,
            'info',
          );
        }
        return;
      }
      if (!isEditingText && matchShortcut(e, sc.redo)) {
        if (redo()) {
          e.preventDefault();
          pushNotification(
            settings.language === 'ar' ? 'تمت إعادة العملية' : 'Redid file operation',
            undefined,
            'info',
          );
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    settings.shortcuts,
    settings.language,
    activeWindowId,
    visibleWindows.length,
    tileCurrentWorkspace,
    closeWindow,
    switchWorkspace,
    undo,
    redo,
    pushNotification,
  ]);

  const markAllNotificationsRead = useCallback(() => {
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
  }, []);

  const clearNotifications = useCallback(() => {
    setNotifications([]);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const addPlugin = useCallback((plugin: Omit<OSPlugin, 'id'>) => {
    setPlugins((prev) => [...prev, { ...plugin, id: uid('plugin') }]);
  }, []);

  const togglePlugin = useCallback((id: string) => {
    setPlugins((prev) => prev.map((p) => (p.id === id ? { ...p, enabled: !p.enabled } : p)));
  }, []);

  const deletePlugin = useCallback((id: string) => {
    setPlugins((prev) => prev.filter((p) => p.id !== id));
  }, []);

  const saveSnapshotNow = useCallback(
    async (label?: string) => {
      const payload: PersistedWorkspaceV2 = {
        schemaVersion: 2,
        savedAt: new Date().toISOString(),
        settings,
        files,
        tasks,
        events,
        windows,
        plugins,
        notifications: notifications.slice(0, 20),
      };
      const snapLabel =
        label ||
        (settings.language === 'ar'
          ? `لقطة ${new Date().toLocaleTimeString('ar-SA-u-nu-latn', { hour: '2-digit', minute: '2-digit' })}`
          : `Snapshot ${new Date().toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' })}`);
      const next = await createSnapshot(payload, snapLabel);
      setSnapshots(next);
      pushNotification(
        settings.language === 'ar' ? 'تم حفظ لقطة الاستعادة' : 'Snapshot saved',
        snapLabel,
        'success',
      );
    },
    [settings, files, tasks, events, windows, plugins, notifications, pushNotification],
  );

  const restoreSnapshotById = useCallback(
    async (id: string) => {
      const found = snapshots.find((s) => s.id === id);
      if (!found) return;
      try {
        const d = JSON.parse(found.payload) as PersistedWorkspaceV2;
        if (d.settings) setSettings({ ...DEFAULT_SETTINGS, ...d.settings });
        if (Array.isArray(d.files)) setFiles(d.files);
        if (Array.isArray(d.tasks)) setTasks(d.tasks);
        if (Array.isArray(d.events)) setEvents(d.events);
        if (Array.isArray(d.plugins)) setPlugins(d.plugins);
        pushNotification(
          settings.language === 'ar' ? 'تم استرجاع اللقطة بنجاح' : 'Snapshot restored',
          found.label,
          'success',
        );
      } catch {
        pushNotification(
          settings.language === 'ar' ? 'فشل استرجاع اللقطة' : 'Failed to restore snapshot',
          undefined,
          'error',
        );
      }
    },
    [snapshots, settings.language, pushNotification],
  );

  const exportWorkspaceJson = useCallback((): string => {
    const payload: PersistedWorkspaceV2 = {
      schemaVersion: 2,
      savedAt: new Date().toISOString(),
      settings,
      files,
      tasks,
      events,
      windows,
      plugins,
      notifications: notifications.slice(0, 20),
    };
    return JSON.stringify(payload, null, 2);
  }, [settings, files, tasks, events, windows, plugins, notifications]);

  const importWorkspaceJson = useCallback(
    async (jsonText: string): Promise<boolean> => {
      try {
        const d = JSON.parse(jsonText) as Partial<PersistedWorkspaceV2>;
        if (!d || typeof d !== 'object') return false;
        if (d.settings) {
          setSettings({
            ...DEFAULT_SETTINGS,
            ...d.settings,
            shortcuts: { ...DEFAULT_SHORTCUTS, ...(d.settings.shortcuts ?? {}) },
          });
        }
        if (Array.isArray(d.files)) setFiles(d.files);
        if (Array.isArray(d.tasks)) setTasks(d.tasks);
        if (Array.isArray(d.events)) setEvents(d.events);
        if (Array.isArray(d.plugins)) setPlugins(d.plugins);
        pushNotification(
          settings.language === 'ar' ? 'تم استيراد النسخة الاحتياطية بنجاح' : 'Backup imported successfully',
          undefined,
          'success',
        );
        return true;
      } catch {
        pushNotification(
          settings.language === 'ar' ? 'ملف النسخة الاحتياطية غير صالح' : 'Invalid backup file',
          undefined,
          'error',
        );
        return false;
      }
    },
    [settings.language, pushNotification],
  );

  const resetWorkspace = useCallback(async () => {
    await clearAllStorage();
    undoStackRef.current = [];
    redoStackRef.current = [];
    setHistoryVersion((v) => v + 1);
    setSettings(DEFAULT_SETTINGS);
    setFiles(INITIAL_FILES);
    setTasks(INITIAL_TASKS);
    setEvents(INITIAL_EVENTS);
    setPlugins(DEFAULT_PLUGINS);
    setNotifications([]);
    setSnapshots([]);
    setWindows(createInitialWindows());
  }, []);

  const canUndo = historyVersion >= 0 && undoStackRef.current.length > 0;
  const canRedo = historyVersion >= 0 && redoStackRef.current.length > 0;

  const value = useMemo<OSContextValue>(
    () => ({
      hydrated,
      storageEngine,
      settings,
      updateSettings,
      files,
      createFileNode,
      updateFileNode,
      duplicateFileNode,
      moveFileToTrash,
      restoreFromTrash,
      deletePermanently,
      emptyTrash,
      getFolderPath,
      openFileWithDefaultApp,
      importExternalFiles,
      undo,
      redo,
      canUndo,
      canRedo,
      tasks,
      addTask,
      toggleTask,
      deleteTask,
      clearCompletedTasks,
      events,
      addEvent,
      deleteEvent,
      windows,
      visibleWindows,
      activeWindowId,
      openApp,
      focusWindow,
      closeWindow,
      reloadWindow,
      minimizeWindow,
      toggleMaximizeWindow,
      moveWindow,
      resizeWindow,
      applyWindowRect,
      moveWindowToWorkspace,
      switchWorkspace,
      tileCurrentWorkspace,
      safeResetLayout,
      launcherOpen,
      setLauncherOpen,
      notifications,
      toasts,
      notificationCenterOpen,
      setNotificationCenterOpen,
      pushNotification,
      markAllNotificationsRead,
      clearNotifications,
      dismissToast,
      switcherOpen,
      setSwitcherOpen,
      plugins,
      addPlugin,
      togglePlugin,
      deletePlugin,
      snapshots,
      saveSnapshotNow,
      restoreSnapshotById,
      exportWorkspaceJson,
      importWorkspaceJson,
      resetWorkspace,
    }),
    [
      hydrated,
      storageEngine,
      settings,
      updateSettings,
      files,
      createFileNode,
      updateFileNode,
      duplicateFileNode,
      moveFileToTrash,
      restoreFromTrash,
      deletePermanently,
      emptyTrash,
      getFolderPath,
      openFileWithDefaultApp,
      importExternalFiles,
      undo,
      redo,
      canUndo,
      canRedo,
      tasks,
      addTask,
      toggleTask,
      deleteTask,
      clearCompletedTasks,
      events,
      addEvent,
      deleteEvent,
      windows,
      visibleWindows,
      activeWindowId,
      openApp,
      focusWindow,
      closeWindow,
      reloadWindow,
      minimizeWindow,
      toggleMaximizeWindow,
      moveWindow,
      resizeWindow,
      applyWindowRect,
      moveWindowToWorkspace,
      switchWorkspace,
      tileCurrentWorkspace,
      safeResetLayout,
      launcherOpen,
      notifications,
      toasts,
      notificationCenterOpen,
      pushNotification,
      markAllNotificationsRead,
      clearNotifications,
      dismissToast,
      switcherOpen,
      plugins,
      addPlugin,
      togglePlugin,
      deletePlugin,
      snapshots,
      saveSnapshotNow,
      restoreSnapshotById,
      exportWorkspaceJson,
      importWorkspaceJson,
      resetWorkspace,
    ],
  );

  return <OSContext.Provider value={value}>{children}</OSContext.Provider>;
};

export function useOS(): OSContextValue {
  const ctx = useContext(OSContext);
  if (!ctx) throw new Error('useOS must be used inside OSProvider');
  return ctx;
}
