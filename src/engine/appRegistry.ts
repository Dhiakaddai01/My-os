import { lazy, ComponentType } from 'react';
import { AppCapability, AppId, Language } from '../types';
import { getFileExtension } from './vfs';

export interface AppRegistryEntry {
  id: AppId;
  labelAr: string;
  labelEn: string;
  defaultWidth: number;
  defaultHeight: number;
  minWidth: number;
  minHeight: number;
  allowMultiInstance: boolean;
  capabilities: AppCapability[];
  associations: string[];
  showInDock: boolean;
  showOnDesktop: boolean;
  component: ComponentType<{ windowId: string; fileId?: string; initialFolderId?: string | null }>;
}

export const APP_REGISTRY: Record<AppId, AppRegistryEntry> = {
  files: {
    id: 'files',
    labelAr: 'الملفات',
    labelEn: 'Files',
    defaultWidth: 840,
    defaultHeight: 540,
    minWidth: 520,
    minHeight: 380,
    allowMultiInstance: true,
    capabilities: ['fs:read', 'fs:write', 'notifications'],
    associations: [],
    showInDock: true,
    showOnDesktop: true,
    component: lazy(() => import('../components/apps/FilesApp').then((m) => ({ default: m.FilesApp }))),
  },
  notes: {
    id: 'notes',
    labelAr: 'الملاحظات',
    labelEn: 'Notes',
    defaultWidth: 780,
    defaultHeight: 510,
    minWidth: 500,
    minHeight: 360,
    allowMultiInstance: true,
    capabilities: ['fs:read', 'fs:write'],
    associations: ['txt', 'md', 'json', 'csv', 'log', 'sh', 'js', 'ts', 'css', 'html'],
    showInDock: true,
    showOnDesktop: true,
    component: lazy(() => import('../components/apps/NotesApp').then((m) => ({ default: m.NotesApp }))),
  },
  tasks: {
    id: 'tasks',
    labelAr: 'المهام',
    labelEn: 'Tasks',
    defaultWidth: 680,
    defaultHeight: 500,
    minWidth: 440,
    minHeight: 360,
    allowMultiInstance: false,
    capabilities: ['tasks', 'notifications'],
    associations: [],
    showInDock: true,
    showOnDesktop: true,
    component: lazy(() => import('../components/apps/TasksApp').then((m) => ({ default: m.TasksApp }))),
  },
  calendar: {
    id: 'calendar',
    labelAr: 'التقويم',
    labelEn: 'Calendar',
    defaultWidth: 780,
    defaultHeight: 540,
    minWidth: 520,
    minHeight: 420,
    allowMultiInstance: false,
    capabilities: ['calendar', 'notifications'],
    associations: [],
    showInDock: true,
    showOnDesktop: true,
    component: lazy(() => import('../components/apps/CalendarApp').then((m) => ({ default: m.CalendarApp }))),
  },
  terminal: {
    id: 'terminal',
    labelAr: 'الطرفية',
    labelEn: 'Terminal',
    defaultWidth: 700,
    defaultHeight: 440,
    minWidth: 420,
    minHeight: 300,
    allowMultiInstance: true,
    capabilities: ['fs:read', 'fs:write', 'windows', 'settings', 'notifications'],
    associations: [],
    showInDock: true,
    showOnDesktop: true,
    component: lazy(() => import('../components/apps/TerminalApp').then((m) => ({ default: m.TerminalApp }))),
  },
  calculator: {
    id: 'calculator',
    labelAr: 'الحاسبة',
    labelEn: 'Calculator',
    defaultWidth: 340,
    defaultHeight: 480,
    minWidth: 300,
    minHeight: 430,
    allowMultiInstance: true,
    capabilities: [],
    associations: [],
    showInDock: true,
    showOnDesktop: false,
    component: lazy(() => import('../components/apps/CalculatorApp').then((m) => ({ default: m.CalculatorApp }))),
  },
  taskmanager: {
    id: 'taskmanager',
    labelAr: 'مدير النظام',
    labelEn: 'System Manager',
    defaultWidth: 740,
    defaultHeight: 500,
    minWidth: 500,
    minHeight: 360,
    allowMultiInstance: false,
    capabilities: ['windows', 'fs:read', 'settings'],
    associations: [],
    showInDock: true,
    showOnDesktop: false,
    component: lazy(() => import('../components/apps/TaskManagerApp').then((m) => ({ default: m.TaskManagerApp }))),
  },
  settings: {
    id: 'settings',
    labelAr: 'الإعدادات',
    labelEn: 'Settings',
    defaultWidth: 760,
    defaultHeight: 560,
    minWidth: 480,
    minHeight: 420,
    allowMultiInstance: false,
    capabilities: ['settings', 'fs:read', 'fs:write', 'windows'],
    associations: [],
    showInDock: true,
    showOnDesktop: true,
    component: lazy(() => import('../components/apps/SettingsApp').then((m) => ({ default: m.SettingsApp }))),
  },
};

export const ALL_APP_IDS: AppId[] = Object.keys(APP_REGISTRY) as AppId[];

export function getAppLabel(appId: AppId, lang: Language): string {
  const entry = APP_REGISTRY[appId];
  return lang === 'ar' ? entry.labelAr : entry.labelEn;
}

export function resolveAppForFile(fileName: string): AppId {
  const ext = getFileExtension(fileName);
  if (!ext) return 'notes';
  for (const entry of Object.values(APP_REGISTRY)) {
    if (entry.associations.includes(ext)) return entry.id;
  }
  return 'notes';
}
