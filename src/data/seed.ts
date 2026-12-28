import { CalendarEvent, FileNode, OSSettings, ShortcutMap, TaskItem, WorkspaceDefinition } from '../types';

function todayIso(offsetDays = 0): string {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

const nowIso = new Date().toISOString();

export const DEFAULT_SHORTCUTS: ShortcutMap = {
  launcher: 'Ctrl+k',
  tileWindows: 'Alt+t',
  closeWindow: 'Alt+w',
  undo: 'Ctrl+z',
  redo: 'Ctrl+y',
  runDialog: 'Alt+r',
  clipboardHistory: 'Ctrl+Shift+v',
  lockScreen: 'Alt+l',
  workspace1: 'Ctrl+1',
  workspace2: 'Ctrl+2',
  workspace3: 'Ctrl+3',
};

export const DEFAULT_WORKSPACES: WorkspaceDefinition[] = [
  { id: 'ws-1', nameAr: 'العمل', nameEn: 'Work', nameFr: 'Travail' },
  { id: 'ws-2', nameAr: 'الدراسة', nameEn: 'Study', nameFr: 'Études' },
  { id: 'ws-3', nameAr: 'شخصي', nameEn: 'Personal', nameFr: 'Personnel' },
];

export const DEFAULT_SETTINGS: OSSettings = {
  theme: 'dark',
  language: 'ar',
  accent: 'blue',
  wallpaperId: 'midnight-slate',
  showDesktopIcons: true,
  showWidgets: false,
  taskbarAlign: 'center',
  brightness: 100,
  nightLight: false,
  volume: 70,
  muted: false,
  dnd: false,
  fontScale: 100,
  highContrast: false,
  reducedMotion: false,
  quickNote: '',
  userName: 'ضياء',
  shortcuts: DEFAULT_SHORTCUTS,
  workspaces: DEFAULT_WORKSPACES,
  activeWorkspaceId: 'ws-1',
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

نظام تشغيل شخصي متكامل بواجهة مستوحاة من ويندوز 11 يعمل بالكامل داخل المتصفح.

أبرز الميزات والاختصارات:
• قائمة ابدأ (Start) للوصول السريع للتطبيقات والملفات الأخيرة وخيارات الطاقة
• شريط مهام متمركز مع زر البحث، عرض المهام، لوحة الأدوات، ومركز الإعدادات السريعة
• قف بمؤشر الفأرة فوق زر التكبير في أي نافذة لاختيار تخطيط المحاذاة (Snap Layouts)
• Ctrl+K للبحث العميق · Alt+T لتبليط النوافذ · Alt+Tab للتبديل · Alt+R للتشغيل · Alt+L لقفل الشاشة
• Ctrl+Shift+V لفتح سجل الحافظة · Ctrl+1/2/3 للتبديل بين أسطح المكتب
• تطبيقات مدمجة: مستكشف الملفات، المفكرة متعددة التبويبات، الرسام، الساعة والمؤقت، المهام، التقويم، الطرفية، الحاسبة، مدير النظام، والإعدادات

يدعم النظام اللغات العربية (RTL) والإنجليزية (LTR) والفرنسية (LTR) مع حفظ تلقائي في IndexedDB.`,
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
3. تجربة تطبيق الرسام والمؤقت في الساعة.
4. حفظ لقطة استعادة من الإعدادات بعد تنظيم الملفات.`,
    createdAt: nowIso,
    updatedAt: nowIso,
  },
  {
    id: 'file-startup',
    name: 'startup.sh',
    type: 'file',
    parentId: 'folder-projects',
    content: `# Sample My-os terminal script
open notes
open tasks
tile
notify Workspace initialized from startup.sh`,
    createdAt: nowIso,
    updatedAt: nowIso,
  },
  {
    id: 'file-terminal-guide',
    name: 'terminal-guide.txt',
    type: 'file',
    parentId: 'folder-projects',
    content: `Available commands inside My-os Terminal:

help                 Show command list
ls                   List files (supports pipes: ls | sort | wc)
cd <path|..|~>       Change folder using relative or absolute paths
pwd                  Print current directory path
mkdir <name>         Create a new folder
touch <name>         Create an empty text file
cat <file>           Read file contents (supports pipes: cat file | grep word)
grep <pattern>       Filter piped text
head [n] / tail [n]  First or last n lines
sort / wc            Sort lines or count lines/words/bytes
echo text > file     Write text into a file
cp <src> <dest>      Duplicate a file
mv <src> <dest>      Move or rename a file/folder
rm <name>            Move item to Recycle Bin
restore <name>       Restore item from Recycle Bin
trash                List items in Recycle Bin
undo / redo          Undo or redo last file operation
run <script.sh>      Execute a command script from VFS
workspace <1|2|3>    Switch virtual desktop
tile                 Tile all visible windows
notify <message>     Push a notification
open <app>           Launch any app (paint, clock, files, notes, tasks, calendar, calculator, taskmanager, settings)
theme dark|light     Switch appearance
lang ar|en|fr        Switch language
lock                 Lock screen
clear                Clear terminal output`,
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
    title: 'تنظيم مجلد المشاريع داخل مستكشف الملفات',
    completed: false,
    priority: 'medium',
    dueDate: todayIso(1),
    createdAt: nowIso,
  },
  {
    id: 'task-3',
    title: 'تجربة تخطيطات المحاذاة (Snap Layouts) في النوافذ',
    completed: false,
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
