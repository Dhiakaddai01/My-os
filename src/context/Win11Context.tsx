import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { AppId, ThemeMode } from '../types';

export type PowerProfile = 'max' | 'balanced' | 'saver';
export type FileTagColor = 'red' | 'orange' | 'green' | 'blue' | 'purple';

export interface SnapGroup {
  id: string;
  name: string;
  createdAt: string;
  windows: Array<{
    appId: AppId;
    x: number;
    y: number;
    width: number;
    height: number;
    isMaximized: boolean;
  }>;
}

export interface StartFolder {
  id: string;
  name: string;
  appIds: AppId[];
}

export interface StickyNoteItem {
  id: string;
  text: string;
  color: 'amber' | 'sky' | 'emerald' | 'rose' | 'violet';
  x: number;
  y: number;
  updatedAt: string;
}

export interface ThemePreset {
  id: string;
  nameAr: string;
  nameEn: string;
  theme: ThemeMode;
  accent: 'blue' | 'emerald' | 'slate' | 'amber' | 'rose' | 'indigo';
  wallpaperId: string;
  swatch: string;
}

export const THEME_PRESETS: ThemePreset[] = [
  {
    id: 'fluent-glass',
    nameAr: 'زجاج ويندوز 11',
    nameEn: 'Fluent Glass',
    theme: 'dark',
    accent: 'blue',
    wallpaperId: 'alpine-dawn',
    swatch: 'from-sky-500 to-indigo-600',
  },
  {
    id: 'arctic-light',
    nameAr: 'الضوء القطبي',
    nameEn: 'Arctic Light',
    theme: 'light',
    accent: 'blue',
    wallpaperId: 'dune-minimal',
    swatch: 'from-sky-200 to-blue-400',
  },
  {
    id: 'midnight-obsidian',
    nameAr: 'أوبسيديان الليلي',
    nameEn: 'Midnight Obsidian',
    theme: 'dark',
    accent: 'indigo',
    wallpaperId: 'midnight-slate',
    swatch: 'from-slate-800 to-indigo-900',
  },
  {
    id: 'emerald-forest',
    nameAr: 'الغابة الزمردية',
    nameEn: 'Emerald Forest',
    theme: 'dark',
    accent: 'emerald',
    wallpaperId: 'midnight-slate',
    swatch: 'from-emerald-500 to-teal-700',
  },
  {
    id: 'sunset-amber',
    nameAr: 'غروب العنبر',
    nameEn: 'Sunset Amber',
    theme: 'light',
    accent: 'amber',
    wallpaperId: 'dune-minimal',
    swatch: 'from-amber-400 to-orange-600',
  },
  {
    id: 'rose-quartz',
    nameAr: 'كوارتز وردي',
    nameEn: 'Rose Quartz',
    theme: 'dark',
    accent: 'rose',
    wallpaperId: 'alpine-dawn',
    swatch: 'from-rose-400 to-pink-600',
  },
];

export interface NightLightSchedule {
  enabled: boolean;
  startHour: number;
  endHour: number;
}

export interface AppPrivacyFlags {
  notify: boolean;
  storage: boolean;
  files: boolean;
  tasks: boolean;
}

interface Win11PersistedState {
  snapGroups: SnapGroup[];
  workspaceWallpapers: Record<string, string>;
  autoHideTaskbar: boolean;
  aeroShakeActive: boolean;
  favoriteFolderIds: string[];
  fileTags: Record<string, FileTagColor[]>;
  startFolders: StartFolder[];
  stickyNotes: StickyNoteItem[];
  pinnedClipboardIds: string[];
  activeThemePresetId: string;
  powerProfile: PowerProfile;
  appVolumes: Record<string, number>;
  appMuted: Record<string, boolean>;
  nightLightSchedule: NightLightSchedule;
  appPermissions: Record<string, AppPrivacyFlags>;
  startupAppIds: AppId[];
  lastUpdateCheck: string | null;
}

const STORAGE_KEY = 'myos_win11_features_v1';

const DEFAULT_STATE: Win11PersistedState = {
  snapGroups: [],
  workspaceWallpapers: {},
  autoHideTaskbar: false,
  aeroShakeActive: false,
  favoriteFolderIds: [],
  fileTags: {},
  startFolders: [
    {
      id: 'fld-prod',
      name: 'Productivity',
      appIds: ['notes', 'tasks', 'calendar', 'studio'],
    },
    {
      id: 'fld-sys',
      name: 'System & Dev',
      appIds: ['terminal', 'taskmanager', 'doctor', 'factory'],
    },
  ],
  stickyNotes: [],
  pinnedClipboardIds: [],
  activeThemePresetId: 'fluent-glass',
  powerProfile: 'balanced',
  appVolumes: {},
  appMuted: {},
  nightLightSchedule: { enabled: false, startHour: 20, endHour: 6 },
  appPermissions: {},
  startupAppIds: [],
  lastUpdateCheck: null,
};

function loadState(): Win11PersistedState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_STATE;
    const parsed = JSON.parse(raw) as Partial<Win11PersistedState>;
    return {
      ...DEFAULT_STATE,
      ...parsed,
      nightLightSchedule: {
        ...DEFAULT_STATE.nightLightSchedule,
        ...(parsed.nightLightSchedule || {}),
      },
      startFolders: Array.isArray(parsed.startFolders)
        ? parsed.startFolders
        : DEFAULT_STATE.startFolders,
      stickyNotes: Array.isArray(parsed.stickyNotes) ? parsed.stickyNotes : [],
      snapGroups: Array.isArray(parsed.snapGroups) ? parsed.snapGroups : [],
      favoriteFolderIds: Array.isArray(parsed.favoriteFolderIds) ? parsed.favoriteFolderIds : [],
      pinnedClipboardIds: Array.isArray(parsed.pinnedClipboardIds) ? parsed.pinnedClipboardIds : [],
      startupAppIds: Array.isArray(parsed.startupAppIds) ? parsed.startupAppIds : [],
    };
  } catch {
    return DEFAULT_STATE;
  }
}

interface Win11ContextValue extends Win11PersistedState {
  pinnedTopWindowIds: string[];
  togglePinTopWindow: (windowId: string) => void;
  emojiOpen: boolean;
  setEmojiOpen: React.Dispatch<React.SetStateAction<boolean>>;
  snippingOpen: boolean;
  setSnippingOpen: React.Dispatch<React.SetStateAction<boolean>>;
  showDesktopHiddenIds: string[];
  setShowDesktopHiddenIds: React.Dispatch<React.SetStateAction<string[]>>;
  updateWin11: (patch: Partial<Win11PersistedState>) => void;
  saveSnapGroup: (name: string, windows: SnapGroup['windows']) => void;
  deleteSnapGroup: (id: string) => void;
  setWorkspaceWallpaper: (workspaceId: string, wallpaperId: string) => void;
  toggleFavoriteFolder: (folderId: string) => void;
  toggleFileTag: (fileId: string, tag: FileTagColor) => void;
  addStartFolder: (name: string, appIds?: AppId[]) => void;
  deleteStartFolder: (id: string) => void;
  toggleAppInStartFolder: (folderId: string, appId: AppId) => void;
  addStickyNote: (color?: StickyNoteItem['color'], text?: string) => void;
  updateStickyNote: (id: string, patch: Partial<Pick<StickyNoteItem, 'text' | 'color' | 'x' | 'y'>>) => void;
  deleteStickyNote: (id: string) => void;
  togglePinClipboard: (id: string) => void;
  setAppVolume: (appId: string, volume: number) => void;
  toggleAppMute: (appId: string) => void;
  toggleAppPermission: (appId: string, perm: keyof AppPrivacyFlags) => void;
  getAppPermission: (appId: string) => AppPrivacyFlags;
  toggleStartupApp: (appId: AppId) => void;
  markUpdateChecked: () => void;
}

const Win11Context = createContext<Win11ContextValue | null>(null);

export const DEFAULT_APP_PERMS: AppPrivacyFlags = {
  notify: true,
  storage: true,
  files: true,
  tasks: true,
};

export function Win11Provider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<Win11PersistedState>(loadState);
  const [pinnedTopWindowIds, setPinnedTopWindowIds] = useState<string[]>([]);
  const [emojiOpen, setEmojiOpen] = useState(false);
  const [snippingOpen, setSnippingOpen] = useState(false);
  const [showDesktopHiddenIds, setShowDesktopHiddenIds] = useState<string[]>([]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore quota issues
    }
  }, [state]);

  const updateWin11 = useCallback((patch: Partial<Win11PersistedState>) => {
    setState((prev) => ({ ...prev, ...patch }));
  }, []);

  const togglePinTopWindow = useCallback((windowId: string) => {
    setPinnedTopWindowIds((prev) =>
      prev.includes(windowId) ? prev.filter((id) => id !== windowId) : [...prev, windowId]
    );
  }, []);

  const saveSnapGroup = useCallback((name: string, windows: SnapGroup['windows']) => {
    if (windows.length === 0) return;
    const item: SnapGroup = {
      id: `sg-${Date.now().toString(36)}`,
      name: name.trim().slice(0, 40) || `Group ${new Date().toLocaleTimeString()}`,
      createdAt: new Date().toISOString(),
      windows,
    };
    setState((prev) => ({
      ...prev,
      snapGroups: [item, ...prev.snapGroups].slice(0, 8),
    }));
  }, []);

  const deleteSnapGroup = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      snapGroups: prev.snapGroups.filter((g) => g.id !== id),
    }));
  }, []);

  const setWorkspaceWallpaper = useCallback((workspaceId: string, wallpaperId: string) => {
    setState((prev) => ({
      ...prev,
      workspaceWallpapers: { ...prev.workspaceWallpapers, [workspaceId]: wallpaperId },
    }));
  }, []);

  const toggleFavoriteFolder = useCallback((folderId: string) => {
    setState((prev) => ({
      ...prev,
      favoriteFolderIds: prev.favoriteFolderIds.includes(folderId)
        ? prev.favoriteFolderIds.filter((id) => id !== folderId)
        : [...prev.favoriteFolderIds, folderId],
    }));
  }, []);

  const toggleFileTag = useCallback((fileId: string, tag: FileTagColor) => {
    setState((prev) => {
      const current = prev.fileTags[fileId] || [];
      const next = current.includes(tag) ? current.filter((t) => t !== tag) : [...current, tag];
      return {
        ...prev,
        fileTags: { ...prev.fileTags, [fileId]: next },
      };
    });
  }, []);

  const addStartFolder = useCallback((name: string, appIds: AppId[] = []) => {
    const clean = name.trim().slice(0, 28);
    if (!clean) return;
    setState((prev) => ({
      ...prev,
      startFolders: [
        ...prev.startFolders,
        { id: `sf-${Date.now().toString(36)}`, name: clean, appIds },
      ].slice(0, 8),
    }));
  }, []);

  const deleteStartFolder = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      startFolders: prev.startFolders.filter((f) => f.id !== id),
    }));
  }, []);

  const toggleAppInStartFolder = useCallback((folderId: string, appId: AppId) => {
    setState((prev) => ({
      ...prev,
      startFolders: prev.startFolders.map((f) =>
        f.id !== folderId
          ? f
          : {
              ...f,
              appIds: f.appIds.includes(appId)
                ? f.appIds.filter((a) => a !== appId)
                : [...f.appIds, appId],
            }
      ),
    }));
  }, []);

  const addStickyNote = useCallback(
    (color: StickyNoteItem['color'] = 'amber', text = '') => {
      const note: StickyNoteItem = {
        id: `sn-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`,
        text,
        color,
        x: Math.max(40, Math.min(window.innerWidth - 260, 120 + Math.round(Math.random() * 140))),
        y: Math.max(60, Math.min(window.innerHeight - 240, 90 + Math.round(Math.random() * 90))),
        updatedAt: new Date().toISOString(),
      };
      setState((prev) => ({ ...prev, stickyNotes: [...prev.stickyNotes, note].slice(-12) }));
    },
    []
  );

  const updateStickyNote = useCallback(
    (id: string, patch: Partial<Pick<StickyNoteItem, 'text' | 'color' | 'x' | 'y'>>) => {
      setState((prev) => ({
        ...prev,
        stickyNotes: prev.stickyNotes.map((n) =>
          n.id === id ? { ...n, ...patch, updatedAt: new Date().toISOString() } : n
        ),
      }));
    },
    []
  );

  const deleteStickyNote = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      stickyNotes: prev.stickyNotes.filter((n) => n.id !== id),
    }));
  }, []);

  const togglePinClipboard = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      pinnedClipboardIds: prev.pinnedClipboardIds.includes(id)
        ? prev.pinnedClipboardIds.filter((x) => x !== id)
        : [...prev.pinnedClipboardIds, id],
    }));
  }, []);

  const setAppVolume = useCallback((appId: string, volume: number) => {
    const v = Math.max(0, Math.min(100, Math.round(volume)));
    setState((prev) => ({
      ...prev,
      appVolumes: { ...prev.appVolumes, [appId]: v },
      appMuted: { ...prev.appMuted, [appId]: v === 0 },
    }));
  }, []);

  const toggleAppMute = useCallback((appId: string) => {
    setState((prev) => ({
      ...prev,
      appMuted: { ...prev.appMuted, [appId]: !prev.appMuted[appId] },
    }));
  }, []);

  const getAppPermission = useCallback(
    (appId: string): AppPrivacyFlags => ({
      ...DEFAULT_APP_PERMS,
      ...(state.appPermissions[appId] || {}),
    }),
    [state.appPermissions]
  );

  const toggleAppPermission = useCallback((appId: string, perm: keyof AppPrivacyFlags) => {
    setState((prev) => {
      const current = { ...DEFAULT_APP_PERMS, ...(prev.appPermissions[appId] || {}) };
      return {
        ...prev,
        appPermissions: {
          ...prev.appPermissions,
          [appId]: { ...current, [perm]: !current[perm] },
        },
      };
    });
  }, []);

  const toggleStartupApp = useCallback((appId: AppId) => {
    setState((prev) => ({
      ...prev,
      startupAppIds: prev.startupAppIds.includes(appId)
        ? prev.startupAppIds.filter((id) => id !== appId)
        : [...prev.startupAppIds, appId],
    }));
  }, []);

  const markUpdateChecked = useCallback(() => {
    setState((prev) => ({ ...prev, lastUpdateCheck: new Date().toISOString() }));
  }, []);

  const value = useMemo<Win11ContextValue>(
    () => ({
      ...state,
      pinnedTopWindowIds,
      togglePinTopWindow,
      emojiOpen,
      setEmojiOpen,
      snippingOpen,
      setSnippingOpen,
      showDesktopHiddenIds,
      setShowDesktopHiddenIds,
      updateWin11,
      saveSnapGroup,
      deleteSnapGroup,
      setWorkspaceWallpaper,
      toggleFavoriteFolder,
      toggleFileTag,
      addStartFolder,
      deleteStartFolder,
      toggleAppInStartFolder,
      addStickyNote,
      updateStickyNote,
      deleteStickyNote,
      togglePinClipboard,
      setAppVolume,
      toggleAppMute,
      toggleAppPermission,
      getAppPermission,
      toggleStartupApp,
      markUpdateChecked,
    }),
    [
      state,
      pinnedTopWindowIds,
      togglePinTopWindow,
      emojiOpen,
      snippingOpen,
      showDesktopHiddenIds,
      updateWin11,
      saveSnapGroup,
      deleteSnapGroup,
      setWorkspaceWallpaper,
      toggleFavoriteFolder,
      toggleFileTag,
      addStartFolder,
      deleteStartFolder,
      toggleAppInStartFolder,
      addStickyNote,
      updateStickyNote,
      deleteStickyNote,
      togglePinClipboard,
      setAppVolume,
      toggleAppMute,
      toggleAppPermission,
      getAppPermission,
      toggleStartupApp,
      markUpdateChecked,
    ]
  );

  return <Win11Context.Provider value={value}>{children}</Win11Context.Provider>;
}

export function useWin11(): Win11ContextValue {
  const ctx = useContext(Win11Context);
  if (!ctx) throw new Error('useWin11 must be used within Win11Provider');
  return ctx;
}
