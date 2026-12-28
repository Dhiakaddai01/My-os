export type AppId =
  | 'files'
  | 'notes'
  | 'tasks'
  | 'terminal'
  | 'calendar'
  | 'calculator'
  | 'settings'
  | 'taskmanager';

export type Language = 'ar' | 'en';
export type ThemeMode = 'light' | 'dark';
export type AccentColor = 'blue' | 'emerald' | 'slate' | 'amber';
export type TaskPriority = 'high' | 'medium' | 'low';
export type AppCapability = 'fs:read' | 'fs:write' | 'tasks' | 'calendar' | 'settings' | 'windows' | 'notifications';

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
}

export interface ShortcutMap {
  launcher: string;
  tileWindows: string;
  closeWindow: string;
  undo: string;
  redo: string;
  workspace1: string;
  workspace2: string;
  workspace3: string;
}

export interface OSPlugin {
  id: string;
  command: string;
  title: string;
  description: string;
  script: string; // multi-line terminal commands
  enabled: boolean;
}

export interface OSSettings {
  theme: ThemeMode;
  language: Language;
  accent: AccentColor;
  wallpaperId: string;
  showDesktopIcons: boolean;
  showWidgets: boolean;
  userName: string;
  shortcuts: ShortcutMap;
  workspaces: WorkspaceDefinition[];
  activeWorkspaceId: string;
}

export interface WindowPayload {
  fileId?: string;
  initialFolderId?: string | null;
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

export interface WallpaperOption {
  id: string;
  nameAr: string;
  nameEn: string;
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
}

export type SnapZone =
  | null
  | 'left'
  | 'right'
  | 'top'
  | 'top-left'
  | 'top-right'
  | 'bottom-left'
  | 'bottom-right';
