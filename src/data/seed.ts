import { CalendarEvent, FileNode, OSSettings, TaskItem } from '../types';

function todayIso(offsetDays = 0): string {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

const nowIso = new Date().toISOString();

export const DEFAULT_SETTINGS: OSSettings = {
  theme: 'dark',
  language: 'ar',
  accent: 'blue',
  wallpaperId: 'midnight-slate',
  showDesktopIcons: true,
  userName: 'ضياء',
};

export const INITIAL_FILES: FileNode[] = [
  {
    id: 'folder-docs',
    name: 'المستندات',
    type: 'folder',
    parentId: null,
    createdAt: nowIso,
    updatedAt: nowIso,
  },
  {
    id: 'folder-projects',
    name: 'المشاريع',
    type: 'folder',
    parentId: null,
    createdAt: nowIso,
    updatedAt: nowIso,
  },
  {
    id: 'folder-personal',
    name: 'شخصي',
    type: 'folder',
    parentId: null,
    createdAt: nowIso,
    updatedAt: nowIso,
  },
  {
    id: 'file-welcome',
    name: 'مرحباً بك.txt',
    type: 'file',
    parentId: null,
    content: `مرحباً بك في My-os

هذا هو نظام التشغيل الشخصي الخاص بك داخل المتصفح. يمكنك استخدامه لتنظيم ملفاتك وملاحظاتك ومهامك اليومية بسهولة وهدوء.

اختصارات سريعة:
• Ctrl + K أو Cmd + K لفتح البحث السريع وتشغيل التطبيقات
• انقر مرتين على شريط عنوان أي نافذة لتكبيرها أو استعادتها
• اسحب الزاوية السفلية لتغيير حجم أي نافذة
• انقر بزر الفأرة الأيمن على سطح المكتب لإنشاء ملف أو فتح الطرفية

كل التغييرات تُحفظ تلقائياً داخل متصفحك.`,
    createdAt: nowIso,
    updatedAt: nowIso,
  },
  {
    id: 'file-roadmap',
    name: 'خطة الأسبوع.txt',
    type: 'file',
    parentId: 'folder-docs',
    content: `أهداف الأسبوع الحالي:

1. مراجعة هيكل مشروع My-os وتنظيم المجلدات.
2. تدوين أهم الملاحظات والأفكار للمرحلة القادمة.
3. إكمال المهام ذات الأولوية العالية قبل نهاية الأسبوع.
4. تخصيص الخلفية والمظهر بما يناسب بيئة العمل.`,
    createdAt: nowIso,
    updatedAt: nowIso,
  },
  {
    id: 'file-terminal-guide',
    name: 'terminal-guide.txt',
    type: 'file',
    parentId: 'folder-projects',
    content: `Available commands inside My-os Terminal:

help              Show command list
ls                List files in current directory
cd <folder>       Enter a folder (use .. to go up)
pwd               Print current directory path
mkdir <name>      Create a new folder
touch <name>      Create an empty text file
cat <file>        Read file contents
echo text > file  Write text into a file
rm <name>         Delete a file or folder
open <app>        Launch an app (files, notes, tasks, calendar, calculator, settings)
theme dark|light  Switch system appearance
lang ar|en        Switch system language
date              Print current date and time
clear             Clear terminal output`,
    createdAt: nowIso,
    updatedAt: nowIso,
  },
  {
    id: 'file-reading',
    name: 'قائمة القراءة.txt',
    type: 'file',
    parentId: 'folder-personal',
    content: `كتب ومقالات مقترحة:

- تصميم الأنظمة البسيطة والعملية
- التفكير المنظم وإدارة الأولويات
- مبادئ واجهات الاستخدام الهادئة`,
    createdAt: nowIso,
    updatedAt: nowIso,
  },
];

export const INITIAL_TASKS: TaskItem[] = [
  {
    id: 'task-1',
    title: 'مراجعة ملاحظات خطة الأسبوع',
    completed: false,
    priority: 'high',
    dueDate: todayIso(0),
    createdAt: nowIso,
  },
  {
    id: 'task-2',
    title: 'تنظيم مجلد المشاريع داخل مدير الملفات',
    completed: false,
    priority: 'medium',
    dueDate: todayIso(1),
    createdAt: nowIso,
  },
  {
    id: 'task-3',
    title: 'تجربة أوامر الطرفية الأساسية مثل ls و mkdir',
    completed: true,
    priority: 'low',
    dueDate: todayIso(0),
    createdAt: nowIso,
  },
  {
    id: 'task-4',
    title: 'إضافة مواعيد الأسبوع إلى التقويم',
    completed: false,
    priority: 'medium',
    dueDate: todayIso(2),
    createdAt: nowIso,
  },
];

export const INITIAL_EVENTS: CalendarEvent[] = [
  {
    id: 'event-1',
    title: 'جلسة تخطيط أسبوعية',
    date: todayIso(0),
    time: '10:00',
    notes: 'تحديد أهم ثلاث أولويات لهذا الأسبوع.',
  },
  {
    id: 'event-2',
    title: 'مراجعة التقدم الشخصي',
    date: todayIso(2),
    time: '18:30',
    notes: 'فحص المهام المكتملة وتحديث الملاحظات.',
  },
  {
    id: 'event-3',
    title: 'قراءة وتعلم هادئ',
    date: todayIso(4),
    time: '20:00',
    notes: 'ساعة بدون مشتتات لمراجعة قائمة القراءة.',
  },
];
