import { lazy, ComponentType } from 'react';
import { AppCapability, AppId, Language } from '../types';
import { getFileExtension } from './vfs';

export interface AppRegistryEntry {
  id: AppId;
  labelAr: string;
  labelEn: string;
  labelFr: string;
  defaultWidth: number;
  defaultHeight: number;
  minWidth: number;
  minHeight: number;
  allowMultiInstance: boolean;
  capabilities: AppCapability[];
  associations: string[];
  showInTaskbar: boolean;
  showOnDesktop: boolean;
  pinnedInStart: boolean;
  component: ComponentType<{ windowId: string; fileId?: string; initialFolderId?: string | null }>;
}

export const APP_REGISTRY: Record<AppId, AppRegistryEntry> = {
  files: {
    id: 'files',
    labelAr: 'مستكشف الملفات',
    labelEn: 'File Explorer',
    labelFr: 'Explorateur',
    defaultWidth: 880,
    defaultHeight: 550,
    minWidth: 520,
    minHeight: 380,
    allowMultiInstance: true,
    capabilities: ['fs:read', 'fs:write', 'notifications'],
    associations: [],
    showInTaskbar: true,
    showOnDesktop: true,
    pinnedInStart: true,
    component: lazy(() => import('../components/apps/FilesApp').then((m) => ({ default: m.FilesApp }))),
  },
  notes: {
    id: 'notes',
    labelAr: 'المفكرة',
    labelEn: 'Notepad',
    labelFr: 'Bloc-notes',
    defaultWidth: 800,
    defaultHeight: 520,
    minWidth: 500,
    minHeight: 360,
    allowMultiInstance: true,
    capabilities: ['fs:read', 'fs:write'],
    associations: ['txt', 'md', 'json', 'csv', 'log', 'sh', 'js', 'ts', 'css', 'html'],
    showInTaskbar: true,
    showOnDesktop: true,
    pinnedInStart: true,
    component: lazy(() => import('../components/apps/NotesApp').then((m) => ({ default: m.NotesApp }))),
  },
  paint: {
    id: 'paint',
    labelAr: 'الرسام',
    labelEn: 'Paint',
    labelFr: 'Dessin',
    defaultWidth: 820,
    defaultHeight: 560,
    minWidth: 480,
    minHeight: 380,
    allowMultiInstance: true,
    capabilities: ['notifications'],
    associations: [],
    showInTaskbar: true,
    showOnDesktop: true,
    pinnedInStart: true,
    component: lazy(() => import('../components/apps/PaintApp').then((m) => ({ default: m.PaintApp }))),
  },
  tasks: {
    id: 'tasks',
    labelAr: 'المهام',
    labelEn: 'To Do',
    labelFr: 'Tâches',
    defaultWidth: 680,
    defaultHeight: 500,
    minWidth: 440,
    minHeight: 360,
    allowMultiInstance: false,
    capabilities: ['tasks', 'notifications'],
    associations: [],
    showInTaskbar: true,
    showOnDesktop: true,
    pinnedInStart: true,
    component: lazy(() => import('../components/apps/TasksApp').then((m) => ({ default: m.TasksApp }))),
  },
  calendar: {
    id: 'calendar',
    labelAr: 'التقويم',
    labelEn: 'Calendar',
    labelFr: 'Calendrier',
    defaultWidth: 780,
    defaultHeight: 540,
    minWidth: 520,
    minHeight: 420,
    allowMultiInstance: false,
    capabilities: ['calendar', 'notifications'],
    associations: [],
    showInTaskbar: false,
    showOnDesktop: true,
    pinnedInStart: true,
    component: lazy(() => import('../components/apps/CalendarApp').then((m) => ({ default: m.CalendarApp }))),
  },
  clock: {
    id: 'clock',
    labelAr: 'الساعة',
    labelEn: 'Clock',
    labelFr: 'Horloge',
    defaultWidth: 640,
    defaultHeight: 490,
    minWidth: 420,
    minHeight: 380,
    allowMultiInstance: false,
    capabilities: ['audio', 'notifications'],
    associations: [],
    showInTaskbar: false,
    showOnDesktop: false,
    pinnedInStart: true,
    component: lazy(() => import('../components/apps/ClockApp').then((m) => ({ default: m.ClockApp }))),
  },
  terminal: {
    id: 'terminal',
    labelAr: 'الطرفية',
    labelEn: 'Terminal',
    labelFr: 'Terminal',
    defaultWidth: 720,
    defaultHeight: 450,
    minWidth: 420,
    minHeight: 300,
    allowMultiInstance: true,
    capabilities: ['fs:read', 'fs:write', 'windows', 'settings', 'notifications'],
    associations: [],
    showInTaskbar: true,
    showOnDesktop: true,
    pinnedInStart: true,
    component: lazy(() => import('../components/apps/TerminalApp').then((m) => ({ default: m.TerminalApp }))),
  },
  calculator: {
    id: 'calculator',
    labelAr: 'الحاسبة',
    labelEn: 'Calculator',
    labelFr: 'Calculatrice',
    defaultWidth: 340,
    defaultHeight: 480,
    minWidth: 300,
    minHeight: 430,
    allowMultiInstance: true,
    capabilities: [],
    associations: [],
    showInTaskbar: true,
    showOnDesktop: false,
    pinnedInStart: true,
    component: lazy(() => import('../components/apps/CalculatorApp').then((m) => ({ default: m.CalculatorApp }))),
  },
  taskmanager: {
    id: 'taskmanager',
    labelAr: 'مدير المهام',
    labelEn: 'Task Manager',
    labelFr: 'Gestionnaire',
    defaultWidth: 760,
    defaultHeight: 520,
    minWidth: 500,
    minHeight: 360,
    allowMultiInstance: false,
    capabilities: ['windows', 'fs:read', 'settings'],
    associations: [],
    showInTaskbar: false,
    showOnDesktop: false,
    pinnedInStart: true,
    component: lazy(() => import('../components/apps/TaskManagerApp').then((m) => ({ default: m.TaskManagerApp }))),
  },
  settings: {
    id: 'settings',
    labelAr: 'الإعدادات',
    labelEn: 'Settings',
    labelFr: 'Paramètres',
    defaultWidth: 840,
    defaultHeight: 580,
    minWidth: 500,
    minHeight: 420,
    allowMultiInstance: false,
    capabilities: ['settings', 'fs:read', 'fs:write', 'windows'],
    associations: [],
    showInTaskbar: true,
    showOnDesktop: true,
    pinnedInStart: true,
    component: lazy(() => import('../components/apps/SettingsApp').then((m) => ({ default: m.SettingsApp }))),
  },
};

export const ALL_APP_IDS: AppId[] = Object.keys(APP_REGISTRY) as AppId[];

export function getAppLabel(appId: AppId, lang: Language): string {
  const entry = APP_REGISTRY[appId];
  if (lang === 'ar') return entry.labelAr;
  if (lang === 'fr') return entry.labelFr;
  return entry.labelEn;
}

export function resolveAppForFile(fileName: string): AppId {
  const ext = getFileExtension(fileName);
  if (!ext) return 'notes';
  for (const entry of Object.values(APP_REGISTRY)) {
    if (entry.associations.includes(ext)) return entry.id;
  }
  return 'notes';
}
