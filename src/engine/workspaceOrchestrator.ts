import { AccentColor, AppId, ThemeMode } from '../types';
import { getSnapRect } from './snapping';

export interface WorkspacePreset {
  id: string;
  nameAr: string;
  nameEn: string;
  descAr: string;
  descEn: string;
  keywords: string[];
  theme?: ThemeMode;
  accent?: AccentColor;
  apps: Array<{
    appId: AppId;
    zone: 'left' | 'right' | 'top-left' | 'top-right' | 'bottom-left' | 'bottom-right' | 'left-wide' | 'right-narrow';
  }>;
  noteTemplate?: { title: string; body: string };
}

export const WORKSPACE_PRESETS: WorkspacePreset[] = [
  {
    id: 'coding',
    nameAr: 'بيئة البرمجة والتطوير',
    nameEn: 'Coding & Dev Studio',
    descAr: 'يفتح محرر الأكواد Code IDE مع الطرفية ومدير المهام.',
    descEn: 'Opens Code IDE, Terminal, and Task Manager neatly snapped.',
    keywords: ['برمجة', 'كود', 'تطوير', 'code', 'coding', 'dev', 'terminal', 'git'],
    theme: 'dark',
    accent: 'indigo',
    apps: [
      { appId: 'codeide', zone: 'left-wide' },
      { appId: 'terminal', zone: 'top-right' },
      { appId: 'taskmanager', zone: 'bottom-right' },
    ],
  },
  {
    id: 'study',
    nameAr: 'بيئة الدراسة والتركيز',
    nameEn: 'Study & Deep Focus',
    descAr: 'يفتح المفكرة مع جلسات التركيز والمهام والتقويم.',
    descEn: 'Opens Notepad, Focus timer, Tasks, and Calendar.',
    keywords: ['دراسة', 'مذاكرة', 'تركيز', 'study', 'focus', 'learn', 'review'],
    theme: 'dark',
    accent: 'emerald',
    apps: [
      { appId: 'notes', zone: 'left' },
      { appId: 'focus', zone: 'top-right' },
      { appId: 'tasks', zone: 'bottom-right' },
    ],
  },
  {
    id: 'writing',
    nameAr: 'بيئة الكتابة والبحث',
    nameEn: 'Writing & Research',
    descAr: 'يفتح المفكرة مع أداة المستندات الشاملة Workbench.',
    descEn: 'Opens Notepad alongside Universal Workbench (Markdown/CSV/PDF).',
    keywords: ['كتابة', 'بحث', 'مقال', 'تقرير', 'write', 'writing', 'markdown', 'docs'],
    theme: 'light',
    accent: 'blue',
    apps: [
      { appId: 'notes', zone: 'left' },
      { appId: 'workbench', zone: 'right' },
    ],
  },
  {
    id: 'ops',
    nameAr: 'بيئة التشخيص والإدارة',
    nameEn: 'Admin & Diagnostics',
    descAr: 'يفتح طبيب النظام ومدير المهام والأتمتة.',
    descEn: 'Opens System Doctor, Task Manager, and Workflows.',
    keywords: ['ادارة', 'تشخيص', 'اصلاح', 'نظام', 'admin', 'ops', 'doctor', 'repair', 'debug'],
    theme: 'dark',
    accent: 'amber',
    apps: [
      { appId: 'doctor', zone: 'left' },
      { appId: 'taskmanager', zone: 'top-right' },
      { appId: 'workflows', zone: 'bottom-right' },
    ],
  },
  {
    id: 'creator',
    nameAr: 'بيئة صناعة التطبيقات',
    nameEn: 'App Builder Suite',
    descAr: 'يفتح مصنع التطبيقات (gemini-3.5-flash-lite) مع محرر الأكواد.',
    descEn: 'Opens App Factory alongside Code IDE.',
    keywords: ['مصنع', 'صناعة', 'تطبيق', 'factory', 'build', 'app', 'create'],
    theme: 'dark',
    accent: 'rose',
    apps: [
      { appId: 'factory', zone: 'left-wide' },
      { appId: 'codeide', zone: 'right-narrow' },
    ],
  },
];

export function matchPresetLocally(prompt: string): WorkspacePreset | null {
  const q = prompt.trim().toLowerCase();
  if (!q) return null;
  for (const p of WORKSPACE_PRESETS) {
    if (p.id === q || p.keywords.some((kw) => q.includes(kw))) {
      return p;
    }
  }
  return null;
}

export function getZoneRect(zone: WorkspacePreset['apps'][number]['zone']) {
  const vw = typeof window !== 'undefined' ? window.innerWidth : 1280;
  const vh = typeof window !== 'undefined' ? window.innerHeight : 800;
  return getSnapRect(zone, vw, vh);
}
