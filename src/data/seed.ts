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

export const DEFAULT_SHORTCUTS = {
  launcher: 'Ctrl+k',
  tileWindows: 'Alt+t',
  closeWindow: 'Alt+w',
  undo: 'Ctrl+z',
  redo: 'Ctrl+y',
  workspace1: 'Ctrl+1',
  workspace2: 'Ctrl+2',
  workspace3: 'Ctrl+3',
};

export const DEFAULT_WORKSPACES = [
  { id: 'ws-1', nameAr: 'العمل', nameEn: 'Work' },
  { id: 'ws-2', nameAr: 'الدراسة', nameEn: 'Study' },
  { id: 'ws-3', nameAr: 'شخصي', nameEn: 'Personal' },
];

export const DEFAULT_SETTINGS: OSSettings = {
  theme: 'dark',
  language: 'ar',
  accent: 'blue',
  wallpaperId: 'midnight-slate',
  showDesktopIcons: true,
  showWidgets: true,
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

تمت ترقية المحرك لدعم جميع الميزات المتقدمة:
• تخزين IndexedDB مع نسخ احتياطية ذرّية ولقطات استعادة (Snapshots)
• مساحات عمل متعددة (العمل / الدراسة / شخصي) عبر الشريط العلوي أو Ctrl+1/2/3
• التصاق وتبليط النوافذ (اسحب النافذة للحافة أو اضغط Alt+T)
• سلة مهملات مع استعادة وتراجع/إعادة (Ctrl+Z / Ctrl+Y)
• سحب وإفلات ملفات من جهازك مباشرة إلى سطح المكتب أو مدير الملفات
• تعدد نسخ التطبيقات (يمكن فتح أكثر من نافذة للملاحظات أو الملفات أو الطرفية)
• طرفية متقدمة تدعم الأنابيب (|) والسكريبتات (run startup.sh) والأوامر المخصصة
• مدير النظام لمتابعة النوافذ النشطة واستهلاك التخزين الحقيقي وزمن الفتح`,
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
4. حفظ لقطة استعادة بعد تنظيم الملفات.`,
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
grep <pattern>       Filter piped text or file content
head [n] / tail [n]  First or last n lines
sort / wc            Sort lines or count lines/words/bytes
echo text > file     Write text into a file
cp <src> <dest>      Duplicate a file
mv <src> <dest>      Move or rename a file/folder
rm <name>            Move item to Trash
restore <name>       Restore item from Trash
trash                List items in Trash
undo / redo          Undo or redo last file operation
run <script.sh>      Execute a command script from VFS
workspace <1|2|3>    Switch virtual workspace
tile                 Tile all visible windows
notify <message>     Push a system notification
open <app>           Launch an app (or plugin command)
theme dark|light     Switch system appearance
lang ar|en           Switch system language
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
    title: 'تنظيم مجلد المشاريع داخل مدير الملفات',
    completed: false,
    priority: 'medium',
    dueDate: todayIso(1),
    createdAt: nowIso,
  },
  {
    id: 'task-3',
    title: 'تجربة سكريبت startup.sh داخل الطرفية',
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
