export type AppId =
  | 'files'
  | 'notes'
  | 'tasks'
  | 'terminal'
  | 'calendar'
  | 'calculator'
  | 'paint'
  | 'clock'
  | 'taskmanager'
  | 'settings'
  | 'browser'
  | 'studio'
  | 'media'
  | 'vault'
  | 'focus'
  | 'store'
  | 'hub'
  | 'twin'
  | 'doctor'
  | 'factory'
  | 'codeide'
  | 'workflows'
  | 'workbench'
  | 'customapp';

export type Language = 'ar' | 'en' | 'fr';
export type ThemeMode = 'light' | 'dark';
export type AccentColor = 'blue' | 'emerald' | 'slate' | 'amber' | 'rose' | 'indigo';
export type TaskPriority = 'high' | 'medium' | 'low';
export type TaskbarAlign = 'center' | 'start';
export type AppCapability =
  | 'fs:read'
  | 'fs:write'
  | 'tasks'
  | 'calendar'
  | 'settings'
  | 'windows'
  | 'notifications'
  | 'audio';

export interface FileNode {
  id: string;
  name: string;
  type: 'folder' | 'file';
  parentId: string | null;
  content?: string;
  createdAt: string;
  updatedAt: string;
  trashedAt?: string | null;
  originalParentId?: string | null;
}

export interface TaskItem {
  id: string;
  title: string;
  completed: boolean;
  priority: TaskPriority;
  dueDate: string;
  createdAt: string;
}

export interface CalendarEvent {
  id: string;
  title: string;
  date: string; // YYYY-MM-DD
  time: string;
  notes: string;
}

export interface WorkspaceDefinition {
  id: string;
  nameAr: string;
  nameEn: string;
  nameFr?: string;
}

export interface ShortcutMap {
  launcher: string;
  tileWindows: string;
  closeWindow: string;
  undo: string;
  redo: string;
  runDialog: string;
  clipboardHistory: string;
  lockScreen: string;
  workspace1: string;
  workspace2: string;
  workspace3: string;
}

export interface OSPlugin {
  id: string;
  command: string;
  title: string;
  description: string;
  script: string;
  enabled: boolean;
}

export interface OSSettings {
  theme: ThemeMode;
  language: Language;
  accent: AccentColor;
  wallpaperId: string;
  showDesktopIcons: boolean;
  showWidgets: boolean;
  taskbarAlign: TaskbarAlign;
  brightness: number; // 45..110
  nightLight: boolean;
  volume: number; // 0..100
  muted: boolean;
  dnd: boolean; // Do Not Disturb
  fontScale: number; // 90 | 100 | 112
  highContrast: boolean;
  reducedMotion: boolean;
  quickNote: string;
  userName: string;
  shortcuts: ShortcutMap;
  workspaces: WorkspaceDefinition[];
  activeWorkspaceId: string;
}

export interface WindowPayload {
  fileId?: string;
  initialFolderId?: string | null;
  initialPrompt?: string;
  customAppId?: string;
}

export interface WindowState {
  id: string;
  appId: AppId;
  workspaceId: string;
  instanceNumber: number;
  x: number;
  y: number;
  width: number;
  height: number;
  zIndex: number;
  isMinimized: boolean;
  isMaximized: boolean;
  reloadKey?: number;
  payload?: WindowPayload;
}

export interface NotificationItem {
  id: string;
  title: string;
  body?: string;
  level: 'info' | 'success' | 'warning' | 'error';
  createdAt: string;
  read: boolean;
}

export interface KernelLogEntry {
  id: string;
  level: 'info' | 'warning' | 'error';
  source: string;
  message: string;
  createdAt: string;
}

export interface ClipboardItem {
  id: string;
  text: string;
  createdAt: string;
}

export interface WallpaperOption {
  id: string;
  nameAr: string;
  nameEn: string;
  nameFr: string;
  src: string;
  fallbackGradient: string;
  recommendedTheme: ThemeMode;
}

export interface StorageSnapshotMeta {
  id: string;
  createdAt: string;
  label: string;
  sizeBytes: number;
}

export interface PersistedWorkspaceV2 {
  schemaVersion: 2;
  savedAt: string;
  settings: OSSettings;
  files: FileNode[];
  tasks: TaskItem[];
  events: CalendarEvent[];
  windows: WindowState[];
  plugins: OSPlugin[];
  notifications: NotificationItem[];
  recentFileIds?: string[];
  clipboardHistory?: ClipboardItem[];
}

export type SnapZone =
  | null
  | 'left'
  | 'right'
  | 'top'
  | 'top-left'
  | 'top-right'
  | 'bottom-left'
  | 'bottom-right'
  | 'left-wide'
  | 'right-narrow'
  | 'col-1'
  | 'col-2'
  | 'col-3';
