import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import {
  AppId,
  CalendarEvent,
  FileNode,
  OSSettings,
  TaskItem,
  TaskPriority,
  WindowPayload,
  WindowState,
} from '../types';
import { APP_DEFINITIONS } from '../i18n';
import { DEFAULT_SETTINGS, INITIAL_EVENTS, INITIAL_FILES, INITIAL_TASKS } from '../data/seed';

const STORAGE_KEY = 'my_os_workspace_v1';

interface PersistedWorkspace {
  settings: OSSettings;
  files: FileNode[];
  tasks: TaskItem[];
  events: CalendarEvent[];
}

function loadWorkspace(): PersistedWorkspace {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return {
        settings: DEFAULT_SETTINGS,
        files: INITIAL_FILES,
        tasks: INITIAL_TASKS,
        events: INITIAL_EVENTS,
      };
    }
    const parsed = JSON.parse(raw) as Partial<PersistedWorkspace>;
    return {
      settings: { ...DEFAULT_SETTINGS, ...(parsed.settings ?? {}) },
      files: Array.isArray(parsed.files) ? parsed.files : INITIAL_FILES,
      tasks: Array.isArray(parsed.tasks) ? parsed.tasks : INITIAL_TASKS,
      events: Array.isArray(parsed.events) ? parsed.events : INITIAL_EVENTS,
    };
  } catch {
    return {
      settings: DEFAULT_SETTINGS,
      files: INITIAL_FILES,
      tasks: INITIAL_TASKS,
      events: INITIAL_EVENTS,
    };
  }
}

function uid(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

interface OSContextValue {
  settings: OSSettings;
  updateSettings: (patch: Partial<OSSettings>) => void;
  files: FileNode[];
  createFileNode: (name: string, type: 'folder' | 'file', parentId: string | null, content?: string) => FileNode;
  updateFileNode: (id: string, patch: Partial<Pick<FileNode, 'name' | 'content' | 'parentId'>>) => void;
  deleteFileNode: (id: string) => void;
  getFolderPath: (folderId: string | null) => FileNode[];
  tasks: TaskItem[];
  addTask: (title: string, priority: TaskPriority, dueDate: string) => void;
  toggleTask: (id: string) => void;
  deleteTask: (id: string) => void;
  clearCompletedTasks: () => void;
  events: CalendarEvent[];
  addEvent: (title: string, date: string, time: string, notes: string) => void;
  deleteEvent: (id: string) => void;
  windows: WindowState[];
  activeWindowId: string | null;
  openApp: (appId: AppId, payload?: WindowPayload) => void;
  focusWindow: (id: string) => void;
  closeWindow: (id: string) => void;
  minimizeWindow: (id: string) => void;
  toggleMaximizeWindow: (id: string) => void;
  moveWindow: (id: string, x: number, y: number) => void;
  resizeWindow: (id: string, width: number, height: number) => void;
  launcherOpen: boolean;
  setLauncherOpen: React.Dispatch<React.SetStateAction<boolean>>;
  resetWorkspace: () => void;
}

const OSContext = createContext<OSContextValue | null>(null);

export const OSProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const initial = useMemo(() => loadWorkspace(), []);
  const [settings, setSettings] = useState<OSSettings>(initial.settings);
  const [files, setFiles] = useState<FileNode[]>(initial.files);
  const [tasks, setTasks] = useState<TaskItem[]>(initial.tasks);
  const [events, setEvents] = useState<CalendarEvent[]>(initial.events);
  const [launcherOpen, setLauncherOpen] = useState(false);

  const zCounterRef = useRef(20);
  const [windows, setWindows] = useState<WindowState[]>(() => {
    const isNarrow = typeof window !== 'undefined' && window.innerWidth < 768;
    const def = APP_DEFINITIONS.notes;
    const vw = typeof window !== 'undefined' ? window.innerWidth : 1280;
    const vh = typeof window !== 'undefined' ? window.innerHeight : 800;
    const width = Math.min(def.defaultWidth, Math.max(320, vw - 80));
    const height = Math.min(def.defaultHeight, Math.max(360, vh - 150));
    return [
      {
        id: 'win-notes-initial',
        appId: 'notes',
        x: isNarrow ? 0 : Math.max(24, Math.round((vw - width) / 2)),
        y: isNarrow ? 0 : Math.max(52, Math.round((vh - height) / 2) - 18),
        width,
        height,
        zIndex: 10,
        isMinimized: false,
        isMaximized: isNarrow,
        payload: { fileId: 'file-welcome' },
      },
    ];
  });

  // Persist workspace to localStorage
  useEffect(() => {
    try {
      const data: PersistedWorkspace = { settings, files, tasks, events };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    } catch {
      // Ignore storage quota errors
    }
  }, [settings, files, tasks, events]);

  // Sync theme, language, dir, and accent color on <html>
  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle('dark', settings.theme === 'dark');
    root.lang = settings.language;
    root.dir = settings.language === 'ar' ? 'rtl' : 'ltr';
    root.setAttribute('data-accent', settings.accent);
  }, [settings.theme, settings.language, settings.accent]);

  // Global Cmd/Ctrl+K shortcut for quick launcher
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setLauncherOpen((prev) => !prev);
      }
      if (e.key === 'Escape') {
        setLauncherOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const updateSettings = useCallback((patch: Partial<OSSettings>) => {
    setSettings((prev) => ({ ...prev, ...patch }));
  }, []);

  const createFileNode = useCallback(
    (name: string, type: 'folder' | 'file', parentId: string | null, content = ''): FileNode => {
      const now = new Date().toISOString();
      const node: FileNode = {
        id: uid(type),
        name: name.trim() || (type === 'folder' ? 'New Folder' : 'untitled.txt'),
        type,
        parentId,
        content: type === 'file' ? content : undefined,
        createdAt: now,
        updatedAt: now,
      };
      setFiles((prev) => [...prev, node]);
      return node;
    },
    [],
  );

  const updateFileNode = useCallback(
    (id: string, patch: Partial<Pick<FileNode, 'name' | 'content' | 'parentId'>>) => {
      const now = new Date().toISOString();
      setFiles((prev) =>
        prev.map((node) => (node.id === id ? { ...node, ...patch, updatedAt: now } : node)),
      );
    },
    [],
  );

  const deleteFileNode = useCallback((id: string) => {
    setFiles((prev) => {
      const toRemove = new Set<string>([id]);
      let added = true;
      while (added) {
        added = false;
        for (const item of prev) {
          if (item.parentId && toRemove.has(item.parentId) && !toRemove.has(item.id)) {
            toRemove.add(item.id);
            added = true;
          }
        }
      }
      return prev.filter((item) => !toRemove.has(item.id));
    });
  }, []);

  const getFolderPath = useCallback(
    (folderId: string | null): FileNode[] => {
      const chain: FileNode[] = [];
      let current = folderId;
      const seen = new Set<string>();
      while (current && !seen.has(current)) {
        seen.add(current);
        const found = files.find((f) => f.id === current);
        if (!found) break;
        chain.unshift(found);
        current = found.parentId;
      }
      return chain;
    },
    [files],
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
      {
        id: uid('event'),
        title: clean,
        date,
        time: time || '09:00',
        notes: notes.trim(),
      },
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

  const openApp = useCallback((appId: AppId, payload?: WindowPayload) => {
    zCounterRef.current += 1;
    const z = zCounterRef.current;
    setWindows((prev) => {
      const existing = prev.find((w) => w.appId === appId);
      if (existing) {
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
      const def = APP_DEFINITIONS[appId];
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const isNarrow = vw < 768;
      const offset = (prev.length % 6) * 28;
      const width = Math.min(def.defaultWidth, Math.max(def.minWidth, vw - 48));
      const height = Math.min(def.defaultHeight, Math.max(def.minHeight, vh - 140));
      const x = isNarrow ? 0 : Math.max(16, Math.min(vw - width - 16, Math.round((vw - width) / 2) + offset - 40));
      const y = isNarrow ? 0 : Math.max(46, Math.min(vh - height - 92, Math.round((vh - height) / 2) + offset - 36));
      return [
        ...prev,
        {
          id: uid(`win-${appId}`),
          appId,
          x,
          y,
          width,
          height,
          zIndex: z,
          isMinimized: false,
          isMaximized: isNarrow,
          payload,
        },
      ];
    });
  }, []);

  const closeWindow = useCallback((id: string) => {
    setWindows((prev) => prev.filter((w) => w.id !== id));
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

  const activeWindowId = useMemo(() => {
    const visible = windows.filter((w) => !w.isMinimized);
    if (visible.length === 0) return null;
    return visible.reduce((top, cur) => (cur.zIndex > top.zIndex ? cur : top)).id;
  }, [windows]);

  const resetWorkspace = useCallback(() => {
    localStorage.removeItem(STORAGE_KEY);
    setSettings(DEFAULT_SETTINGS);
    setFiles(INITIAL_FILES);
    setTasks(INITIAL_TASKS);
    setEvents(INITIAL_EVENTS);
    setWindows([]);
  }, []);

  const value = useMemo<OSContextValue>(
    () => ({
      settings,
      updateSettings,
      files,
      createFileNode,
      updateFileNode,
      deleteFileNode,
      getFolderPath,
      tasks,
      addTask,
      toggleTask,
      deleteTask,
      clearCompletedTasks,
      events,
      addEvent,
      deleteEvent,
      windows,
      activeWindowId,
      openApp,
      focusWindow,
      closeWindow,
      minimizeWindow,
      toggleMaximizeWindow,
      moveWindow,
      resizeWindow,
      launcherOpen,
      setLauncherOpen,
      resetWorkspace,
    }),
    [
      settings,
      updateSettings,
      files,
      createFileNode,
      updateFileNode,
      deleteFileNode,
      getFolderPath,
      tasks,
      addTask,
      toggleTask,
      deleteTask,
      clearCompletedTasks,
      events,
      addEvent,
      deleteEvent,
      windows,
      activeWindowId,
      openApp,
      focusWindow,
      closeWindow,
      minimizeWindow,
      toggleMaximizeWindow,
      moveWindow,
      resizeWindow,
      launcherOpen,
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
