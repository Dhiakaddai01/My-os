export type AppId =
  | 'files'
  | 'notes'
  | 'tasks'
  | 'terminal'
  | 'calendar'
  | 'calculator'
  | 'settings';

export type Language = 'ar' | 'en';
export type ThemeMode = 'light' | 'dark';
export type AccentColor = 'blue' | 'emerald' | 'slate' | 'amber';
export type TaskPriority = 'high' | 'medium' | 'low';

export interface FileNode {
  id: string;
  name: string;
  type: 'folder' | 'file';
  parentId: string | null;
  content?: string;
  createdAt: string;
  updatedAt: string;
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

export interface OSSettings {
  theme: ThemeMode;
  language: Language;
  accent: AccentColor;
  wallpaperId: string;
  showDesktopIcons: boolean;
  userName: string;
}

export interface WindowPayload {
  fileId?: string;
}

export interface WindowState {
  id: string;
  appId: AppId;
  x: number;
  y: number;
  width: number;
  height: number;
  zIndex: number;
  isMinimized: boolean;
  isMaximized: boolean;
  payload?: WindowPayload;
}

export interface WallpaperOption {
  id: string;
  nameAr: string;
  nameEn: string;
  src: string;
  fallbackGradient: string;
  recommendedTheme: ThemeMode;
}
