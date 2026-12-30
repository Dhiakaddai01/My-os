import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import {
  AppId,
  CalendarEvent,
  ClipboardItem,
  FileNode,
  KernelLogEntry,
  NotificationItem,
  OSPlugin,
  OSSettings,
  PersistedWorkspaceV2,
  TaskItem,
  TaskPriority,
  WindowPayload,
  WindowState,
  WorkspaceDefinition,
} from '../types';
import { APP_REGISTRY, resolveAppForFile } from '../engine/appRegistry';
import { eventBus } from '../engine/eventBus';
import { playSystemChime } from '../engine/audio';
import { collectSubtreeIds, getFolderChain, validateFileName } from '../engine/vfs';
import {
  clearAllStorage,
  createSnapshot,
  listSnapshots,
  loadWorkspaceFromStorage,
  saveWorkspaceAtomically,
  StoredSnapshot,
} from '../engine/storage';
import { clampWindowToViewport, computeTileLayout, TASKBAR_SAFE_H, TOP_SAFE_H } from '../engine/snapping';
import { RepairPatch } from '../engine/systemRepair';
import { perfMonitor } from '../engine/performance';
import { DEFAULT_PLUGINS, matchShortcut } from '../engine/pluginSystem';
import {
  DEFAULT_SETTINGS,
  DEFAULT_SHORTCUTS,
  DEFAULT_WORKSPACES,
  INITIAL_EVENTS,
  INITIAL_FILES,
  INITIAL_TASKS,
} from '../data/seed';

function uid(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

function createInitialWindows(): WindowState[] {
  const isNarrow = typeof window !== 'undefined' && window.innerWidth < 768;
  const def = APP_REGISTRY.notes;
  const vw = typeof window !== 'undefined' ? window.innerWidth : 1280;
  const vh = typeof window !== 'undefined' ? window.innerHeight : 800;
  const width = Math.min(def.defaultWidth, Math.max(320, vw - 90));
  const height = Math.min(def.defaultHeight, Math.max(360, vh - TOP_SAFE_H - TASKBAR_SAFE_H - 32));
  return [
    {
      id: 'win-notes-initial',
      appId: 'notes',
      workspaceId: 'ws-1',
      instanceNumber: 1,
      x: isNarrow ? 0 : Math.max(24, Math.round((vw - width) / 2)),
      y: isNarrow ? TOP_SAFE_H : Math.max(TOP_SAFE_H + 12, Math.round((vh - height + TOP_SAFE_H - TASKBAR_SAFE_H) / 2)),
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
  locked: boolean;
  lockSystem: () => void;
  unlockSystem: () => void;
  files: FileNode[];
  recentFileIds: string[];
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
  addWorkspace: () => void;
  removeWorkspace: (workspaceId: string) => void;
  tileCurrentWorkspace: () => void;
  safeResetLayout: () => void;
  closeAllFlyouts: () => void;
  startOpen: boolean;
  setStartOpen: React.Dispatch<React.SetStateAction<boolean>>;
  quickSettingsOpen: boolean;
  setQuickSettingsOpen: React.Dispatch<React.SetStateAction<boolean>>;
  calendarFlyoutOpen: boolean;
  setCalendarFlyoutOpen: React.Dispatch<React.SetStateAction<boolean>>;
  taskViewOpen: boolean;
  setTaskViewOpen: React.Dispatch<React.SetStateAction<boolean>>;
  widgetsOpen: boolean;
  setWidgetsOpen: React.Dispatch<React.SetStateAction<boolean>>;
  launcherOpen: boolean;
  setLauncherOpen: React.Dispatch<React.SetStateAction<boolean>>;
  runDialogOpen: boolean;
  setRunDialogOpen: React.Dispatch<React.SetStateAction<boolean>>;
  clipboardOpen: boolean;
  setClipboardOpen: React.Dispatch<React.SetStateAction<boolean>>;
  clipboardHistory: ClipboardItem[];
  copyTextToClipboard: (text: string) => void;
  clearClipboardHistory: () => void;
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
  kernelLogs: KernelLogEntry[];
  clearKernelLogs: () => void;
  plugins: OSPlugin[];
  addPlugin: (plugin: Omit<OSPlugin, 'id'>) => void;
  togglePlugin: (id: string) => void;
  deletePlugin: (id: string) => void;
  snapshots: StoredSnapshot[];
  saveSnapshotNow: (label?: string) => Promise<void>;
  restoreSnapshotById: (id: string) => Promise<void>;
  exportWorkspaceJson: () => string;
  importWorkspaceJson: (jsonText: string) => Promise<boolean>;
  applySystemRepair: (patch: RepairPatch) => Promise<void>;
  resetWorkspace: () => Promise<void>;
}

const OSContext = createContext<OSContextValue | null>(null);

export const OSProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [hydrated, setHydrated] = useState(false);
  const [storageEngine, setStorageEngine] = useState<'indexeddb' | 'localstorage'>('indexeddb');
  const [settings, setSettings] = useState<OSSettings>(DEFAULT_SETTINGS);
  const [locked, setLocked] = useState(false);
  const [files, setFiles] = useState<FileNode[]>(INITIAL_FILES);
  const [recentFileIds, setRecentFileIds] = useState<string[]>(['file-welcome', 'file-roadmap']);
  const [tasks, setTasks] = useState<TaskItem[]>(INITIAL_TASKS);
  const [events, setEvents] = useState<CalendarEvent[]>(INITIAL_EVENTS);
  const [windows, setWindows] = useState<WindowState[]>(() => createInitialWindows());
  const [plugins, setPlugins] = useState<OSPlugin[]>(DEFAULT_PLUGINS);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [toasts, setToasts] = useState<NotificationItem[]>([]);
  const [snapshots, setSnapshots] = useState<StoredSnapshot[]>([]);
  const [clipboardHistory, setClipboardHistory] = useState<ClipboardItem[]>([]);
  const [kernelLogs, setKernelLogs] = useState<KernelLogEntry[]>([]);

  // Windows 11 Flyouts
  const [startOpen, setStartOpen] = useState(false);
  const [quickSettingsOpen, setQuickSettingsOpen] = useState(false);
  const [calendarFlyoutOpen, setCalendarFlyoutOpen] = useState(false);
  const [taskViewOpen, setTaskViewOpen] = useState(false);
  const [widgetsOpen, setWidgetsOpen] = useState(false);
  const [launcherOpen, setLauncherOpen] = useState(false);
  const [runDialogOpen, setRunDialogOpen] = useState(false);
  const [clipboardOpen, setClipboardOpen] = useState(false);
  const [notificationCenterOpen, setNotificationCenterOpen] = useState(false);
  const [switcherOpen, setSwitcherOpen] = useState(false);

  const undoStackRef = useRef<FileNode[][]>([]);
  const redoStackRef = useRef<FileNode[][]>([]);
  const [historyVersion, setHistoryVersion] = useState(0);
  const zCounterRef = useRef(40);
  const saveTimerRef = useRef<number | null>(null);

  const logKernel = useCallback((level: KernelLogEntry['level'], source: string, message: string) => {
    setKernelLogs((prev) =>
      [
        {
          id: uid('klog'),
          level,
          source,
          message,
          createdAt: new Date().toISOString(),
        },
        ...prev,
      ].slice(0, 60),
    );
  }, []);

  // Global runtime error capture into Kernel Diagnostics Log
  useEffect(() => {
    const onError = (e: ErrorEvent) => {
      logKernel('error', 'runtime', e.message || 'Unhandled error');
    };
    const onRejection = (e: PromiseRejectionEvent) => {
      const msg = e.reason instanceof Error ? e.reason.message : String(e.reason ?? 'Promise rejected');
      logKernel('warning', 'promise', msg);
    };
    window.addEventListener('error', onError);
    window.addEventListener('unhandledrejection', onRejection);
    return () => {
      window.removeEventListener('error', onError);
      window.removeEventListener('unhandledrejection', onRejection);
    };
  }, [logKernel]);

  const closeAllFlyouts = useCallback(() => {
    setStartOpen(false);
    setQuickSettingsOpen(false);
    setCalendarFlyoutOpen(false);
    setTaskViewOpen(false);
    setWidgetsOpen(false);
    setLauncherOpen(false);
    setRunDialogOpen(false);
    setClipboardOpen(false);
    setNotificationCenterOpen(false);
    setSwitcherOpen(false);
  }, []);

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
      setNotifications((prev) => [item, ...prev].slice(0, 50));
      if (!settings.dnd) {
        setToasts((prev) => [item, ...prev].slice(0, 3));
        playSystemChime('notify', settings.volume, settings.muted);
        window.setTimeout(() => {
          setToasts((prev) => prev.filter((t) => t.id !== item.id));
        }, 3800);
      }
    },
    [settings.dnd, settings.volume, settings.muted],
  );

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

      if (result.engine !== 'none') setStorageEngine(result.engine);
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
        if (Array.isArray(d.files)) setFiles(d.files.filter((f) => f && typeof f === 'object' && typeof f.id === 'string'));
        if (Array.isArray(d.tasks)) setTasks(d.tasks.filter((t) => t && typeof t === 'object' && typeof t.id === 'string'));
        if (Array.isArray(d.events)) setEvents(d.events.filter((ev) => ev && typeof ev === 'object' && typeof ev.id === 'string'));
        if (Array.isArray(d.plugins)) setPlugins(d.plugins.filter((p) => p && typeof p === 'object' && typeof p.id === 'string'));
        if (Array.isArray(d.notifications)) setNotifications(d.notifications.filter((n) => n && typeof n === 'object'));
        if (Array.isArray(d.recentFileIds)) setRecentFileIds(d.recentFileIds.filter((id) => typeof id === 'string'));
        if (Array.isArray(d.clipboardHistory)) setClipboardHistory(d.clipboardHistory.filter((c) => c && typeof c === 'object'));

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

        logKernel('info', 'kernel', `Booted successfully (${result.engine})`);
      }

      const snaps = await listSnapshots();
      if (active) setSnapshots(snaps);
      if (active) setHydrated(true);
    })();
    return () => {
      active = false;
    };
  }, [logKernel]);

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
        notifications: notifications.slice(0, 30),
        recentFileIds: recentFileIds.slice(0, 12),
        clipboardHistory: clipboardHistory.slice(0, 20),
      };
      try {
        const res = await saveWorkspaceAtomically(payload);
        setStorageEngine(res.engine);
        perfMonitor.recordSave(res.bytes, res.engine);
        eventBus.emit('storage:saved', res);
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Storage write failed';
        logKernel('error', 'storage', msg);
        eventBus.emit('storage:error', { message: msg });
      }
    }, 300);

    return () => {
      if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);
    };
  }, [hydrated, settings, files, tasks, events, windows, plugins, notifications, recentFileIds, clipboardHistory, logKernel]);

  // Sync HTML attributes for theme, language, RTL/LTR, accent, font scale, accessibility
  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle('dark', settings.theme === 'dark');
    root.classList.toggle('high-contrast', Boolean(settings.highContrast));
    root.classList.toggle('reduced-motion', Boolean(settings.reducedMotion));
    root.lang = settings.language;
    root.dir = settings.language === 'ar' ? 'rtl' : 'ltr';
    root.setAttribute('data-accent', settings.accent);
    root.style.setProperty('--os-font-scale', String((settings.fontScale || 100) / 100));
  }, [settings.theme, settings.language, settings.accent, settings.fontScale, settings.highContrast, settings.reducedMotion]);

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
    if (undoStackRef.current.length > 35) undoStackRef.current.shift();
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

  const lockSystem = useCallback(() => {
    closeAllFlyouts();
    setLocked(true);
  }, [closeAllFlyouts]);

  const unlockSystem = useCallback(() => {
    setLocked(false);
    playSystemChime('click', settings.volume, settings.muted);
  }, [settings.volume, settings.muted]);

  const copyTextToClipboard = useCallback((text: string) => {
    const clean = text.trim();
    if (!clean) return;
    navigator.clipboard?.writeText(text).catch(() => {});
    setClipboardHistory((prev) => {
      const filtered = prev.filter((item) => item.text !== text);
      return [{ id: uid('clip'), text, createdAt: new Date().toISOString() }, ...filtered].slice(0, 20);
    });
  }, []);

  const clearClipboardHistory = useCallback(() => setClipboardHistory([]), []);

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
          settings.language === 'ar' ? `تم استيراد ${imported} ملف` : `Imported ${imported} file(s)`,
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
    setTasks((prev) => [
      {
        id: uid('task'),
        title: clean,
        completed: false,
        priority,
        dueDate,
        createdAt: new Date().toISOString(),
      },
      ...prev,
    ]);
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
    setEvents((prev) => [
      ...prev,
      { id: uid('event'), title: clean, date, time: time || '09:00', notes: notes.trim() },
    ]);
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

      if (payload?.fileId) {
        setRecentFileIds((prev) => [payload.fileId!, ...prev.filter((id) => id !== payload.fileId)].slice(0, 10));
      }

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
        const height = Math.min(def.defaultHeight, Math.max(def.minHeight, vh - TOP_SAFE_H - TASKBAR_SAFE_H - 24));
        const x = isNarrow
          ? 0
          : Math.max(12, Math.min(vw - width - 12, Math.round((vw - width) / 2) + offset - 32));
        const y = isNarrow
          ? TOP_SAFE_H
          : Math.max(
              TOP_SAFE_H + 8,
              Math.min(vh - height - TASKBAR_SAFE_H - 6, Math.round((vh - height + TOP_SAFE_H - TASKBAR_SAFE_H) / 2) + offset - 20),
            );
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
        setRecentFileIds((prev) => [node.id, ...prev.filter((id) => id !== node.id)].slice(0, 10));
        openApp(resolveAppForFile(node.name), { fileId: node.id });
      }
    },
    [openApp],
  );

  const closeWindow = useCallback((id: string) => {
    setWindows((prev) => {
      const target = prev.find((w) => w.id === id);
      if (target) eventBus.emit('window:closed', { windowId: id, appId: target.appId });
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
    setWindows((prev) => prev.map((w) => (w.id === id ? { ...w, workspaceId } : w)));
  }, []);

  const switchWorkspace = useCallback((workspaceId: string) => {
    setSettings((prev) => ({ ...prev, activeWorkspaceId: workspaceId }));
    eventBus.emit('workspace:switched', { workspaceId });
  }, []);

  const addWorkspace = useCallback(() => {
    setSettings((prev) => {
      if (prev.workspaces.length >= 6) return prev;
      const num = prev.workspaces.length + 1;
      const ws: WorkspaceDefinition = {
        id: `ws-${Date.now().toString(36)}`,
        nameAr: `سطح مكتب ${num}`,
        nameEn: `Desktop ${num}`,
        nameFr: `Bureau ${num}`,
      };
      return { ...prev, workspaces: [...prev.workspaces, ws], activeWorkspaceId: ws.id };
    });
  }, []);

  const removeWorkspace = useCallback((workspaceId: string) => {
    setSettings((prev) => {
      if (prev.workspaces.length <= 1) return prev;
      const remaining = prev.workspaces.filter((w) => w.id !== workspaceId);
      const nextActive = prev.activeWorkspaceId === workspaceId ? remaining[0].id : prev.activeWorkspaceId;
      setWindows((wins) =>
        wins.map((w) => (w.workspaceId === workspaceId ? { ...w, workspaceId: nextActive } : w)),
      );
      return { ...prev, workspaces: remaining, activeWorkspaceId: nextActive };
    });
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
      if (locked) {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          unlockSystem();
        }
        return;
      }

      const sc = settings.shortcuts ?? DEFAULT_SHORTCUTS;
      const tag = (e.target as HTMLElement)?.tagName;
      const isEditingText =
        tag === 'INPUT' || tag === 'TEXTAREA' || (e.target as HTMLElement)?.isContentEditable;

      if (matchShortcut(e, sc.launcher)) {
        e.preventDefault();
        closeAllFlyouts();
        setLauncherOpen(true);
        return;
      }
      if (matchShortcut(e, sc.runDialog)) {
        e.preventDefault();
        closeAllFlyouts();
        setRunDialogOpen(true);
        return;
      }
      if (matchShortcut(e, sc.clipboardHistory)) {
        e.preventDefault();
        closeAllFlyouts();
        setClipboardOpen(true);
        return;
      }
      if (matchShortcut(e, sc.lockScreen)) {
        e.preventDefault();
        lockSystem();
        return;
      }
      if (e.key === 'Escape') {
        closeAllFlyouts();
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
        closeAllFlyouts();
        setSwitcherOpen(true);
        return;
      }
      if (matchShortcut(e, sc.workspace1) && settings.workspaces[0]) {
        e.preventDefault();
        switchWorkspace(settings.workspaces[0].id);
        return;
      }
      if (matchShortcut(e, sc.workspace2) && settings.workspaces[1]) {
        e.preventDefault();
        switchWorkspace(settings.workspaces[1].id);
        return;
      }
      if (matchShortcut(e, sc.workspace3) && settings.workspaces[2]) {
        e.preventDefault();
        switchWorkspace(settings.workspaces[2].id);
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
    locked,
    unlockSystem,
    lockSystem,
    closeAllFlyouts,
    settings.shortcuts,
    settings.language,
    settings.workspaces,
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

  const clearNotifications = useCallback(() => setNotifications([]), []);
  const clearKernelLogs = useCallback(() => setKernelLogs([]), []);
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
        recentFileIds,
        clipboardHistory,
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
    [settings, files, tasks, events, windows, plugins, notifications, recentFileIds, clipboardHistory, pushNotification],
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
      recentFileIds,
      clipboardHistory,
    };
    return JSON.stringify(payload, null, 2);
  }, [settings, files, tasks, events, windows, plugins, notifications, recentFileIds, clipboardHistory]);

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
        if (Array.isArray(d.recentFileIds)) setRecentFileIds(d.recentFileIds);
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

  const applySystemRepair = useCallback(
    async (patch: RepairPatch) => {
      await saveSnapshotNow(
        settings.language === 'ar'
          ? 'لقطة أمان قبل إصلاح النظام'
          : 'Safety snapshot before System Doctor repair',
      );
      if (patch.settings) setSettings(patch.settings);
      if (patch.files) setFiles(patch.files);
      if (patch.tasks) setTasks(patch.tasks);
      if (patch.events) setEvents(patch.events);
      if (patch.windows) setWindows(patch.windows);
      if (patch.plugins) setPlugins(patch.plugins);
      logKernel(
        'info',
        'doctor',
        `System repair applied (${patch.fixedCount} item(s) fixed)`,
      );
      pushNotification(
        settings.language === 'ar' ? 'اكتمل إصلاح النظام بنجاح' : 'System repair completed',
        settings.language === 'ar'
          ? `تمت معالجة ${patch.fixedCount} عنصر مع حفظ لقطة استعادة تلقائية.`
          : `Fixed ${patch.fixedCount} item(s) after saving a recovery snapshot.`,
        'success',
      );
    },
    [saveSnapshotNow, settings.language, logKernel, pushNotification],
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
    setClipboardHistory([]);
    setKernelLogs([]);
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
      locked,
      lockSystem,
      unlockSystem,
      files,
      recentFileIds,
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
      addWorkspace,
      removeWorkspace,
      tileCurrentWorkspace,
      safeResetLayout,
      closeAllFlyouts,
      startOpen,
      setStartOpen,
      quickSettingsOpen,
      setQuickSettingsOpen,
      calendarFlyoutOpen,
      setCalendarFlyoutOpen,
      taskViewOpen,
      setTaskViewOpen,
      widgetsOpen,
      setWidgetsOpen,
      launcherOpen,
      setLauncherOpen,
      runDialogOpen,
      setRunDialogOpen,
      clipboardOpen,
      setClipboardOpen,
      clipboardHistory,
      copyTextToClipboard,
      clearClipboardHistory,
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
      kernelLogs,
      clearKernelLogs,
      plugins,
      addPlugin,
      togglePlugin,
      deletePlugin,
      snapshots,
      saveSnapshotNow,
      restoreSnapshotById,
      exportWorkspaceJson,
      importWorkspaceJson,
      applySystemRepair,
      resetWorkspace,
    }),
    [
      hydrated,
      storageEngine,
      settings,
      updateSettings,
      locked,
      lockSystem,
      unlockSystem,
      files,
      recentFileIds,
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
      addWorkspace,
      removeWorkspace,
      tileCurrentWorkspace,
      safeResetLayout,
      closeAllFlyouts,
      startOpen,
      quickSettingsOpen,
      calendarFlyoutOpen,
      taskViewOpen,
      widgetsOpen,
      launcherOpen,
      runDialogOpen,
      clipboardOpen,
      clipboardHistory,
      copyTextToClipboard,
      clearClipboardHistory,
      notifications,
      toasts,
      notificationCenterOpen,
      pushNotification,
      markAllNotificationsRead,
      clearNotifications,
      dismissToast,
      switcherOpen,
      kernelLogs,
      clearKernelLogs,
      plugins,
      addPlugin,
      togglePlugin,
      deletePlugin,
      snapshots,
      saveSnapshotNow,
      restoreSnapshotById,
      exportWorkspaceJson,
      importWorkspaceJson,
      applySystemRepair,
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
