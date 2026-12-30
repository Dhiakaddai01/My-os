import {
  AccentColor,
  AppId,
  CalendarEvent,
  FileNode,
  KernelLogEntry,
  OSPlugin,
  OSSettings,
  TaskItem,
  TaskPriority,
  WindowState,
} from '../types';
import { APP_REGISTRY } from './appRegistry';
import { clampWindowToViewport } from './snapping';
import { DEFAULT_SETTINGS, DEFAULT_SHORTCUTS, DEFAULT_WORKSPACES } from '../data/seed';
import { WALLPAPERS } from '../data/wallpapers';

export type RepairSeverity = 'critical' | 'warning' | 'info';

export type RepairCategory =
  | 'vfs'
  | 'windows'
  | 'data'
  | 'settings'
  | 'plugins'
  | 'storage'
  | 'runtime'
  | 'ai';

export interface RepairIssue {
  id: string;
  category: RepairCategory;
  severity: RepairSeverity;
  titleAr: string;
  titleEn: string;
  detailAr: string;
  detailEn: string;
  fixable: boolean;
  fixActionAr: string;
  fixActionEn: string;
  targetId?: string;
}

export interface DiagnosticStats {
  totalFiles: number;
  trashedFiles: number;
  totalWindows: number;
  totalTasks: number;
  totalEvents: number;
  totalPlugins: number;
  kernelErrors: number;
  kernelWarnings: number;
  storageUsageBytes: number | null;
  storageQuotaBytes: number | null;
  indexedDbAvailable: boolean;
  serviceWorkerActive: boolean;
  online: boolean;
  corruptedLocalKeys: number;
}

export interface SystemDiagnosticsReport {
  score: number;
  checkedAt: string;
  issues: RepairIssue[];
  stats: DiagnosticStats;
  fixableCount: number;
  criticalCount: number;
  warningCount: number;
}

export interface RepairPatch {
  settings?: OSSettings;
  files?: FileNode[];
  tasks?: TaskItem[];
  events?: CalendarEvent[];
  windows?: WindowState[];
  plugins?: OSPlugin[];
  fixedCount: number;
  summaryAr: string[];
  summaryEn: string[];
}

export interface DiagnosticsInput {
  settings: OSSettings;
  files: FileNode[];
  tasks: TaskItem[];
  events: CalendarEvent[];
  windows: WindowState[];
  plugins: OSPlugin[];
  kernelLogs: KernelLogEntry[];
  aiConfigured?: boolean;
  aiLocalOnly?: boolean;
  aiLastError?: string | null;
  storageEngine?: 'indexeddb' | 'localstorage';
  storageUsageBytes?: number | null;
  storageQuotaBytes?: number | null;
}

const VALID_ACCENTS: AccentColor[] = ['blue', 'emerald', 'slate', 'amber', 'rose', 'indigo'];
const VALID_PRIORITIES: TaskPriority[] = ['high', 'medium', 'low'];

function isValidIsoDate(value: unknown): boolean {
  if (typeof value !== 'string' || !value.trim()) return false;
  const ts = Date.parse(value);
  return Number.isFinite(ts);
}

function isValidYmd(value: unknown): boolean {
  if (typeof value !== 'string') return false;
  return /^\d{4}-\d{2}-\d{2}$/.test(value) && Number.isFinite(Date.parse(value));
}

function detectCorruptedLocalKeys(): string[] {
  const keysToCheck = [
    'my_os_workspace_v2_fallback',
    'my_os_workspace_v1',
    'my_os_ai_state_v1',
  ];
  const bad: string[] = [];
  if (typeof localStorage === 'undefined') return bad;
  for (const key of keysToCheck) {
    try {
      const raw = localStorage.getItem(key);
      if (raw !== null && raw !== '') {
        JSON.parse(raw);
      }
    } catch {
      bad.push(key);
    }
  }
  return bad;
}

function hasCircularParent(nodeId: string, byId: Map<string, FileNode>): boolean {
  const visited = new Set<string>();
  let cur: FileNode | undefined = byId.get(nodeId);
  while (cur && cur.parentId) {
    if (visited.has(cur.id)) return true;
    visited.add(cur.id);
    if (cur.parentId === nodeId) return true;
    cur = byId.get(cur.parentId);
  }
  return false;
}

function checkServiceWorker(): boolean {
  if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return false;
  return Boolean(navigator.serviceWorker.controller);
}

export function runSystemDiagnostics(input: DiagnosticsInput): SystemDiagnosticsReport {
  const issues: RepairIssue[] = [];
  const vw = typeof window !== 'undefined' ? window.innerWidth : 1280;
  const vh = typeof window !== 'undefined' ? window.innerHeight : 800;

  // 1. VFS Integrity
  const seenFileIds = new Set<string>();
  const duplicateFileIds: string[] = [];
  const byId = new Map<string, FileNode>();
  let orphanCount = 0;
  let circularCount = 0;
  let badNameCount = 0;
  let badDateCount = 0;

  for (const f of input.files) {
    if (!f || typeof f !== 'object') continue;
    if (!f.id || seenFileIds.has(f.id)) {
      duplicateFileIds.push(f.id || 'missing-id');
      continue;
    }
    seenFileIds.add(f.id);
    byId.set(f.id, f);
  }

  for (const f of byId.values()) {
    if (!f.name || !f.name.trim()) badNameCount++;
    if (!isValidIsoDate(f.createdAt) || !isValidIsoDate(f.updatedAt)) badDateCount++;
    if (f.parentId !== null) {
      const parent = byId.get(f.parentId);
      if (!parent || parent.type !== 'folder') {
        orphanCount++;
      } else if (f.type === 'folder' && hasCircularParent(f.id, byId)) {
        circularCount++;
      }
    }
  }

  if (duplicateFileIds.length > 0) {
    issues.push({
      id: 'vfs-dup-ids',
      category: 'vfs',
      severity: 'critical',
      titleAr: `معرّفات ملفات مكررة أو تالفة (${duplicateFileIds.length})`,
      titleEn: `Duplicate or missing file IDs (${duplicateFileIds.length})`,
      detailAr: 'قد تسبب المعرّفات المكررة تعارضاً عند الحفظ أو فتح الملفات.',
      detailEn: 'Duplicate IDs can cause collisions during editing or persistence.',
      fixable: true,
      fixActionAr: 'إعادة توليد معرّفات فريدة مع الحفاظ على المحتوى.',
      fixActionEn: 'Regenerate unique IDs while preserving file contents.',
    });
  }
  if (orphanCount > 0) {
    issues.push({
      id: 'vfs-orphans',
      category: 'vfs',
      severity: 'warning',
      titleAr: `ملفات أو مجلدات يتيمة (${orphanCount})`,
      titleEn: `Orphaned files or folders (${orphanCount})`,
      detailAr: 'عناصر تشير إلى مجلد أب غير موجود ولن تظهر في المستكشف.',
      detailEn: 'Items reference a missing parent folder and may be hidden.',
      fixable: true,
      fixActionAr: 'نقل العناصر اليتيمة بأمان إلى الجذر الرئيسي.',
      fixActionEn: 'Safely re-attach orphaned items to the root folder.',
    });
  }
  if (circularCount > 0) {
    issues.push({
      id: 'vfs-cycles',
      category: 'vfs',
      severity: 'critical',
      titleAr: `حلقات مجلدات دائرية (${circularCount})`,
      titleEn: `Circular folder chains (${circularCount})`,
      detailAr: 'قد تسبب السلاسل الدائرية تجمداً أثناء تصفح المجلدات.',
      detailEn: 'Circular parent links can cause infinite loops during traversal.',
      fixable: true,
      fixActionAr: 'فك السلسلة الدائرية وإرجاع المجلد إلى الجذر.',
      fixActionEn: 'Break the cycle by resetting affected parent links to root.',
    });
  }
  if (badNameCount > 0 || badDateCount > 0) {
    issues.push({
      id: 'vfs-meta',
      category: 'vfs',
      severity: 'warning',
      titleAr: `بيانات ملفات ناقصة (${badNameCount + badDateCount})`,
      titleEn: `Incomplete file metadata (${badNameCount + badDateCount})`,
      detailAr: 'توجد أسماء فارغة أو تواريخ غير صالحة في نظام الملفات.',
      detailEn: 'Some file nodes have empty names or invalid timestamps.',
      fixable: true,
      fixActionAr: 'توليد أسماء افتراضية وإصلاح التواريخ تلقائياً.',
      fixActionEn: 'Assign safe fallback names and valid ISO timestamps.',
    });
  }

  // 2. Windows Integrity
  const workspaceIds = new Set(input.settings.workspaces.map((w) => w.id));
  const invalidAppWins = input.windows.filter((w) => !w || !APP_REGISTRY[w.appId as AppId]);
  const orphanWsWins = input.windows.filter(
    (w) => w && APP_REGISTRY[w.appId as AppId] && !workspaceIds.has(w.workspaceId),
  );
  const offscreenWins = input.windows.filter((w) => {
    if (!w || !APP_REGISTRY[w.appId as AppId] || w.isMaximized) return false;
    const def = APP_REGISTRY[w.appId as AppId];
    return (
      !Number.isFinite(w.x) ||
      !Number.isFinite(w.y) ||
      !Number.isFinite(w.width) ||
      !Number.isFinite(w.height) ||
      w.width < Math.min(def.minWidth, vw - 12) ||
      w.height < Math.min(def.minHeight, vh - 120) ||
      w.x > vw - 80 ||
      w.x + w.width < 80 ||
      w.y < 0 ||
      w.y > vh - 80
    );
  });
  const zSet = new Set<number>();
  let dupZ = 0;
  for (const w of input.windows) {
    if (!w) continue;
    if (zSet.has(w.zIndex)) dupZ++;
    zSet.add(w.zIndex);
  }

  if (invalidAppWins.length > 0) {
    issues.push({
      id: 'win-invalid-app',
      category: 'windows',
      severity: 'critical',
      titleAr: `نوافذ لتطبيقات غير صالحة (${invalidAppWins.length})`,
      titleEn: `Windows referencing unknown apps (${invalidAppWins.length})`,
      detailAr: 'قد تؤدي النوافذ غير المعرّفة إلى تعطل مدير النوافذ عند الرسم.',
      detailEn: 'Unknown app references can crash the window compositor.',
      fixable: true,
      fixActionAr: 'إزالة مراجع النوافذ التالفة مع إبقاء النوافذ السليمة.',
      fixActionEn: 'Remove broken window entries while keeping valid windows.',
    });
  }
  if (orphanWsWins.length > 0) {
    issues.push({
      id: 'win-orphan-ws',
      category: 'windows',
      severity: 'warning',
      titleAr: `نوافذ مخفية في سطح مكتب محذوف (${orphanWsWins.length})`,
      titleEn: `Windows in missing workspace (${orphanWsWins.length})`,
      detailAr: 'نوافذ مرتبطة بمساحة عمل لم تعد موجودة.',
      detailEn: 'Windows point to a workspace ID that no longer exists.',
      fixable: true,
      fixActionAr: 'نقلها إلى مساحة العمل النشطة.',
      fixActionEn: 'Re-assign them to the active workspace.',
    });
  }
  if (offscreenWins.length > 0 || dupZ > 0) {
    issues.push({
      id: 'win-geometry',
      category: 'windows',
      severity: 'warning',
      titleAr: `اختلال أبعاد أو ترتيب النوافذ (${offscreenWins.length + dupZ})`,
      titleEn: `Off-screen or overlapping window state (${offscreenWins.length + dupZ})`,
      detailAr: 'بعض النوافذ خارج حدود الشاشة أو تشترك في نفس طبقة العرض.',
      detailEn: 'Some windows fall outside safe bounds or collide in z-order.',
      fixable: true,
      fixActionAr: 'إعادة ضبط النوافذ داخل الإطار الآمن وإعادة ترتيب الطبقات.',
      fixActionEn: 'Clamp geometry inside safe viewport insets and re-index layers.',
    });
  }

  // 3. Tasks & Events
  const badTasks = input.tasks.filter(
    (t) =>
      !t ||
      !t.id ||
      !t.title?.trim() ||
      !VALID_PRIORITIES.includes(t.priority) ||
      !isValidIsoDate(t.createdAt),
  );
  const badEvents = input.events.filter(
    (ev) => !ev || !ev.id || !ev.title?.trim() || !isValidYmd(ev.date),
  );
  if (badTasks.length > 0 || badEvents.length > 0) {
    issues.push({
      id: 'data-malformed',
      category: 'data',
      severity: 'warning',
      titleAr: `سجلات مهام أو تقويم تحتاج إصلاحاً (${badTasks.length + badEvents.length})`,
      titleEn: `Malformed tasks or events (${badTasks.length + badEvents.length})`,
      detailAr: 'توجد حقول ناقصة أو تواريخ غير منضبطة في المهام أو التقويم.',
      detailEn: 'Missing IDs, empty titles, or invalid date strings detected.',
      fixable: true,
      fixActionAr: 'تنظيف السجلات التالفة واستعادة القيم الافتراضية الآمنة.',
      fixActionEn: 'Sanitize corrupted records and fill safe defaults.',
    });
  }

  // 4. Settings Sanity
  const settingProblems: string[] = [];
  if (!Number.isFinite(input.settings.brightness) || input.settings.brightness < 50 || input.settings.brightness > 110) {
    settingProblems.push('brightness');
  }
  if (!Number.isFinite(input.settings.volume) || input.settings.volume < 0 || input.settings.volume > 100) {
    settingProblems.push('volume');
  }
  if (!VALID_ACCENTS.includes(input.settings.accent)) {
    settingProblems.push('accent');
  }
  if (!WALLPAPERS.some((w) => w.id === input.settings.wallpaperId)) {
    settingProblems.push('wallpaperId');
  }
  if (!Array.isArray(input.settings.workspaces) || input.settings.workspaces.length === 0) {
    settingProblems.push('workspaces');
  } else if (!input.settings.workspaces.some((w) => w.id === input.settings.activeWorkspaceId)) {
    settingProblems.push('activeWorkspaceId');
  }
  if (!input.settings.shortcuts || typeof input.settings.shortcuts !== 'object') {
    settingProblems.push('shortcuts');
  }
  if (settingProblems.length > 0) {
    issues.push({
      id: 'settings-invalid',
      category: 'settings',
      severity: 'warning',
      titleAr: `قيم إعدادات خارج النطاق الآمن (${settingProblems.length})`,
      titleEn: `Out-of-range settings (${settingProblems.length})`,
      detailAr: `الحقول المتأثرة: ${settingProblems.join(', ')}`,
      detailEn: `Affected fields: ${settingProblems.join(', ')}`,
      fixable: true,
      fixActionAr: 'تصحيح القيم إلى الحدود الافتراضية المعتمدة.',
      fixActionEn: 'Clamp values back to validated system defaults.',
    });
  }

  // 5. Plugins Integrity
  const cmdSet = new Set<string>();
  let badPlugins = 0;
  for (const p of input.plugins) {
    const cmd = (p?.command || '').trim().toLowerCase();
    if (!p?.id || !cmd || !p?.title?.trim() || typeof p.script !== 'string' || cmdSet.has(cmd)) {
      badPlugins++;
    } else {
      cmdSet.add(cmd);
    }
  }
  if (badPlugins > 0) {
    issues.push({
      id: 'plugins-invalid',
      category: 'plugins',
      severity: 'warning',
      titleAr: `إضافات مكررة أو ناقصة (${badPlugins})`,
      titleEn: `Duplicate or invalid plugins (${badPlugins})`,
      detailAr: 'قد تمنع الإضافات المكررة تنفيذ أوامر الطرفية بدقة.',
      detailEn: 'Duplicate command names or broken scripts affect Terminal execution.',
      fixable: true,
      fixActionAr: 'إزالة التكرارات وتعطيل السكربتات التالفة.',
      fixActionEn: 'Deduplicate commands and remove malformed plugin entries.',
    });
  }

  // 6. Storage & PWA
  const corruptedKeys = detectCorruptedLocalKeys();
  const indexedDbAvailable = typeof indexedDB !== 'undefined';
  const serviceWorkerActive = checkServiceWorker();
  const online = typeof navigator !== 'undefined' ? navigator.onLine : true;

  if (corruptedKeys.length > 0) {
    issues.push({
      id: 'storage-corrupt-json',
      category: 'storage',
      severity: 'critical',
      titleAr: `بيانات محلية تالفة (${corruptedKeys.length})`,
      titleEn: `Corrupted local cache keys (${corruptedKeys.length})`,
      detailAr: `مفاتيح غير قابلة للقراءة: ${corruptedKeys.join(', ')}`,
      detailEn: `Unparseable keys: ${corruptedKeys.join(', ')}`,
      fixable: true,
      fixActionAr: 'حذف النسخ الاحتياطية التالفة دون المساس بالبيانات النشطة.',
      fixActionEn: 'Purge corrupted fallback JSON keys without touching live state.',
    });
  }
  if (!indexedDbAvailable || input.storageEngine === 'localstorage') {
    issues.push({
      id: 'storage-fallback',
      category: 'storage',
      severity: 'info',
      titleAr: 'النظام يعمل على التخزين الاحتياطي المحلي',
      titleEn: 'Running on fallback localStorage',
      detailAr: 'IndexedDB غير نشط؛ قد تنخفض سعة حفظ اللقطات والملفات.',
      detailEn: 'IndexedDB is unavailable or bypassed; snapshot capacity is limited.',
      fixable: false,
      fixActionAr: 'تأكد من عدم فتح النظام في وضع تصفح خاص صارم.',
      fixActionEn: 'Disable strict private browsing restrictions to enable IndexedDB.',
    });
  }
  if (!serviceWorkerActive) {
    issues.push({
      id: 'storage-sw-inactive',
      category: 'storage',
      severity: 'info',
      titleAr: 'العمل دون إنترنت (Service Worker) غير مفعّل في هذه الجلسة',
      titleEn: 'Offline Service Worker inactive in this session',
      detailAr: 'تعمل الميزة تلقائياً بعد بناء الإنتاج وفتح الرابط مباشرة.',
      detailEn: 'PWA offline caching activates automatically in production builds.',
      fixable: false,
      fixActionAr: 'لا يتطلب تدخلاً في بيئة التطوير.',
      fixActionEn: 'No action needed during local development.',
    });
  }

  // 7. Kernel Runtime Errors
  const kernelErrors = input.kernelLogs.filter((l) => l.level === 'error').length;
  const kernelWarnings = input.kernelLogs.filter((l) => l.level === 'warning').length;
  if (kernelErrors > 0) {
    issues.push({
      id: 'runtime-errors',
      category: 'runtime',
      severity: 'critical',
      titleAr: `أخطاء تشغيل مسجّلة في النواة (${kernelErrors})`,
      titleEn: `Kernel runtime errors logged (${kernelErrors})`,
      detailAr: 'يمكنك استخدام التشخيص بالذكاء الاصطناعي لتحليل السبب الجذري.',
      detailEn: 'Use AI Root-Cause Diagnosis to analyze recent stack messages.',
      fixable: false,
      fixActionAr: 'راجع السجل أو شغّل التشخيص الذكي ثم امسح السجلات القديمة.',
      fixActionEn: 'Inspect logs or run AI diagnosis, then clear resolved entries.',
    });
  } else if (kernelWarnings >= 3) {
    issues.push({
      id: 'runtime-warnings',
      category: 'runtime',
      severity: 'warning',
      titleAr: `تحذيرات متكررة في النواة (${kernelWarnings})`,
      titleEn: `Repeated kernel warnings (${kernelWarnings})`,
      detailAr: 'رُصدت عدة تحذيرات غير قاتلة أثناء الجلسة الحالية.',
      detailEn: 'Multiple non-fatal warnings occurred during the current session.',
      fixable: false,
      fixActionAr: 'يفضّل فحص التحذيرات باستخدام الذكاء المدمج.',
      fixActionEn: 'Review warnings with built-in AI diagnosis.',
    });
  }

  // 8. AI Kernel Readiness
  if (input.aiLocalOnly) {
    issues.push({
      id: 'ai-local-only',
      category: 'ai',
      severity: 'info',
      titleAr: 'وضع الخصوصية المحلي للذكاء الاصطناعي مفعّل',
      titleEn: 'AI local-only privacy mode enabled',
      detailAr: 'الفحص والإصلاح المحلي يعملان بكامل الكفاءة بدون إرسال بيانات.',
      detailEn: 'Local scan & repair work normally; cloud AI diagnosis is paused.',
      fixable: false,
      fixActionAr: 'عطّل وضع «محلي فقط» من مركز التحكم لتفعيل التشخيص الذكي.',
      fixActionEn: 'Toggle Local-Only off in Control Center to enable AI diagnosis.',
    });
  } else if (input.aiConfigured === false) {
    issues.push({
      id: 'ai-not-configured',
      category: 'ai',
      severity: 'info',
      titleAr: 'خادم الذكاء الاصطناعي بانتظار مفتاح GEMINI_API_KEY',
      titleEn: 'AI server proxy awaits GEMINI_API_KEY',
      detailAr: 'إصلاح النظام المحلي يعمل الآن؛ لتفعيل التشخيص السحابي يُضبط المفتاح في إعدادات منصة AI Studio الخارجية (وليس داخل تطبيق My-os).',
      detailEn: 'Local repair works immediately; configure the key in AI Studio platform Settings > Secrets (outside My-os).',
      fixable: false,
      fixActionAr: 'افتح إعدادات منصة AI Studio الخارجية ثم Secrets وأضف GEMINI_API_KEY.',
      fixActionEn: 'Open AI Studio platform Settings > Secrets and set GEMINI_API_KEY.',
    });
  } else if (input.aiLastError) {
    issues.push({
      id: 'ai-last-error',
      category: 'ai',
      severity: 'warning',
      titleAr: 'آخر استدعاء للذكاء الاصطناعي واجه خطأ',
      titleEn: 'Last AI engine call returned an error',
      detailAr: input.aiLastError,
      detailEn: input.aiLastError,
      fixable: false,
      fixActionAr: 'تحقق من الاتصال وحالة الخادم أو جرّب نموذجاً آخر.',
      fixActionEn: 'Verify network/proxy status or switch to another model.',
    });
  }

  // Score calculation (deterministic, capped 0..100)
  let penalty = 0;
  for (const issue of issues) {
    if (issue.severity === 'critical') penalty += 18;
    else if (issue.severity === 'warning') penalty += 8;
    else penalty += 2;
  }
  const score = Math.max(0, Math.min(100, 100 - penalty));

  return {
    score,
    checkedAt: new Date().toISOString(),
    issues,
    stats: {
      totalFiles: input.files.filter((f) => !f.trashedAt).length,
      trashedFiles: input.files.filter((f) => Boolean(f.trashedAt)).length,
      totalWindows: input.windows.length,
      totalTasks: input.tasks.length,
      totalEvents: input.events.length,
      totalPlugins: input.plugins.length,
      kernelErrors,
      kernelWarnings,
      storageUsageBytes: input.storageUsageBytes ?? null,
      storageQuotaBytes: input.storageQuotaBytes ?? null,
      indexedDbAvailable,
      serviceWorkerActive,
      online,
      corruptedLocalKeys: corruptedKeys.length,
    },
    fixableCount: issues.filter((i) => i.fixable).length,
    criticalCount: issues.filter((i) => i.severity === 'critical').length,
    warningCount: issues.filter((i) => i.severity === 'warning').length,
  };
}

export function buildRepairedState(input: DiagnosticsInput): RepairPatch {
  const vw = typeof window !== 'undefined' ? window.innerWidth : 1280;
  const vh = typeof window !== 'undefined' ? window.innerHeight : 800;
  const nowIso = new Date().toISOString();
  const summaryAr: string[] = [];
  const summaryEn: string[] = [];
  let fixedCount = 0;

  // 1. Purge corrupted fallback localStorage keys
  const badKeys = detectCorruptedLocalKeys();
  for (const k of badKeys) {
    try {
      localStorage.removeItem(k);
      fixedCount++;
    } catch {
      // Ignore storage access errors
    }
  }
  if (badKeys.length > 0) {
    summaryAr.push(`تم تنظيف ${badKeys.length} مفتاح ذاكرة مؤقتة تالف.`);
    summaryEn.push(`Purged ${badKeys.length} corrupted local cache key(s).`);
  }

  // 2. Repair settings
  const rawSettings = input.settings;
  const safeWorkspaces =
    Array.isArray(rawSettings.workspaces) && rawSettings.workspaces.length > 0
      ? rawSettings.workspaces
      : DEFAULT_WORKSPACES;
  const safeActiveWs = safeWorkspaces.some((w) => w.id === rawSettings.activeWorkspaceId)
    ? rawSettings.activeWorkspaceId
    : safeWorkspaces[0].id;
  const safeBrightness = Number.isFinite(rawSettings.brightness)
    ? Math.max(50, Math.min(110, rawSettings.brightness))
    : DEFAULT_SETTINGS.brightness;
  const safeVolume = Number.isFinite(rawSettings.volume)
    ? Math.max(0, Math.min(100, rawSettings.volume))
    : DEFAULT_SETTINGS.volume;
  const safeAccent = VALID_ACCENTS.includes(rawSettings.accent)
    ? rawSettings.accent
    : DEFAULT_SETTINGS.accent;
  const safeWallpaper = WALLPAPERS.some((w) => w.id === rawSettings.wallpaperId)
    ? rawSettings.wallpaperId
    : DEFAULT_SETTINGS.wallpaperId;

  const settingsChanged =
    safeBrightness !== rawSettings.brightness ||
    safeVolume !== rawSettings.volume ||
    safeAccent !== rawSettings.accent ||
    safeWallpaper !== rawSettings.wallpaperId ||
    safeActiveWs !== rawSettings.activeWorkspaceId ||
    safeWorkspaces !== rawSettings.workspaces ||
    !rawSettings.shortcuts;

  const repairedSettings: OSSettings | undefined = settingsChanged
    ? {
        ...DEFAULT_SETTINGS,
        ...rawSettings,
        brightness: safeBrightness,
        volume: safeVolume,
        accent: safeAccent,
        wallpaperId: safeWallpaper,
        workspaces: safeWorkspaces,
        activeWorkspaceId: safeActiveWs,
        shortcuts: { ...DEFAULT_SHORTCUTS, ...(rawSettings.shortcuts ?? {}) },
      }
    : undefined;

  if (settingsChanged) {
    fixedCount++;
    summaryAr.push('تم تصحيح قيم الإعدادات ومساحة العمل النشطة.');
    summaryEn.push('Normalized out-of-range settings and active workspace.');
  }

  // 3. Repair VFS
  let vfsFixed = 0;
  const usedIds = new Set<string>();
  const normalizedFiles: FileNode[] = [];

  for (let i = 0; i < input.files.length; i++) {
    const raw = input.files[i];
    if (!raw || typeof raw !== 'object') {
      vfsFixed++;
      continue;
    }
    let id = typeof raw.id === 'string' && raw.id.trim() ? raw.id : `file-repaired-${Date.now().toString(36)}-${i}`;
    if (usedIds.has(id)) {
      id = `${id}-fix-${i}`;
      vfsFixed++;
    }
    usedIds.add(id);

    const safeName =
      typeof raw.name === 'string' && raw.name.trim()
        ? raw.name
        : raw.type === 'folder'
          ? `Recovered-Folder-${i + 1}`
          : `recovered-${i + 1}.txt`;
    if (safeName !== raw.name) vfsFixed++;

    const safeCreated = isValidIsoDate(raw.createdAt) ? raw.createdAt : nowIso;
    const safeUpdated = isValidIsoDate(raw.updatedAt) ? raw.updatedAt : nowIso;
    if (safeCreated !== raw.createdAt || safeUpdated !== raw.updatedAt) vfsFixed++;

    normalizedFiles.push({
      ...raw,
      id,
      name: safeName,
      type: raw.type === 'folder' ? 'folder' : 'file',
      createdAt: safeCreated,
      updatedAt: safeUpdated,
      parentId: typeof raw.parentId === 'string' ? raw.parentId : null,
      content: raw.type === 'file' ? (typeof raw.content === 'string' ? raw.content : '') : undefined,
    });
  }

  const fileMap = new Map(normalizedFiles.map((f) => [f.id, f]));
  const healedFiles = normalizedFiles.map((f) => {
    if (f.parentId === null) return f;
    const parent = fileMap.get(f.parentId);
    if (!parent || parent.type !== 'folder' || (f.type === 'folder' && hasCircularParent(f.id, fileMap))) {
      vfsFixed++;
      return { ...f, parentId: null, updatedAt: nowIso };
    }
    return f;
  });

  if (vfsFixed > 0) {
    fixedCount += vfsFixed;
    summaryAr.push(`تم إصلاح ${vfsFixed} خلل في نظام الملفات دون حذف أي محتوى.`);
    summaryEn.push(`Healed ${vfsFixed} file-system issue(s) without deleting user content.`);
  }

  // 4. Repair Windows
  let winFixed = 0;
  const wsSet = new Set(safeWorkspaces.map((w) => w.id));
  const healedWindows: WindowState[] = [];
  let nextZ = 10;
  const sortedWins = [...input.windows].sort((a, b) => (a?.zIndex || 0) - (b?.zIndex || 0));

  for (const w of sortedWins) {
    if (!w || !APP_REGISTRY[w.appId as AppId]) {
      winFixed++;
      continue;
    }
    const def = APP_REGISTRY[w.appId as AppId];
    let updated = { ...w };

    if (!wsSet.has(updated.workspaceId)) {
      updated.workspaceId = safeActiveWs;
      winFixed++;
    }
    if (!Number.isFinite(updated.x) || !Number.isFinite(updated.y) || !Number.isFinite(updated.width) || !Number.isFinite(updated.height)) {
      updated = {
        ...updated,
        x: 40,
        y: 52,
        width: Math.min(def.defaultWidth, Math.max(320, vw - 48)),
        height: Math.min(def.defaultHeight, Math.max(320, vh - 140)),
      };
      winFixed++;
    }
    if (!updated.isMaximized) {
      const clamped = clampWindowToViewport(updated, vw, vh, def.minWidth, def.minHeight);
      if (
        clamped.x !== updated.x ||
        clamped.y !== updated.y ||
        clamped.width !== updated.width ||
        clamped.height !== updated.height
      ) {
        updated = clamped;
        winFixed++;
      }
    }
    if (updated.zIndex !== nextZ) {
      updated.zIndex = nextZ;
    }
    nextZ += 2;
    healedWindows.push(updated);
  }

  if (winFixed > 0) {
    fixedCount += winFixed;
    summaryAr.push(`تمت معالجة ${winFixed} مشكلة في تخطيط أو مراجع النوافذ.`);
    summaryEn.push(`Fixed ${winFixed} window layout/reference issue(s).`);
  }

  // 5. Repair Tasks & Events
  let dataFixed = 0;
  const healedTasks: TaskItem[] = input.tasks
    .filter((t) => t && typeof t === 'object' && t.title?.trim())
    .map((t, i) => {
      const fixedId = t.id && typeof t.id === 'string' ? t.id : `task-fix-${Date.now().toString(36)}-${i}`;
      const fixedPrio: TaskPriority = VALID_PRIORITIES.includes(t.priority) ? t.priority : 'medium';
      const fixedDate = isValidIsoDate(t.createdAt) ? t.createdAt : nowIso;
      if (fixedId !== t.id || fixedPrio !== t.priority || fixedDate !== t.createdAt) dataFixed++;
      return { ...t, id: fixedId, priority: fixedPrio, createdAt: fixedDate, completed: Boolean(t.completed) };
    });
  if (healedTasks.length !== input.tasks.length) {
    dataFixed += input.tasks.length - healedTasks.length;
  }

  const todayYmd = nowIso.slice(0, 10);
  const healedEvents: CalendarEvent[] = input.events
    .filter((ev) => ev && typeof ev === 'object' && ev.title?.trim())
    .map((ev, i) => {
      const fixedId = ev.id && typeof ev.id === 'string' ? ev.id : `ev-fix-${Date.now().toString(36)}-${i}`;
      const fixedDate = isValidYmd(ev.date) ? ev.date : todayYmd;
      const fixedTime = typeof ev.time === 'string' && ev.time.trim() ? ev.time : '09:00';
      if (fixedId !== ev.id || fixedDate !== ev.date || fixedTime !== ev.time) dataFixed++;
      return { ...ev, id: fixedId, date: fixedDate, time: fixedTime, notes: typeof ev.notes === 'string' ? ev.notes : '' };
    });
  if (healedEvents.length !== input.events.length) {
    dataFixed += input.events.length - healedEvents.length;
  }

  if (dataFixed > 0) {
    fixedCount += dataFixed;
    summaryAr.push(`تم تنظيف وإصلاح ${dataFixed} سجل في المهام والتقويم.`);
    summaryEn.push(`Sanitized ${dataFixed} task/calendar record(s).`);
  }

  // 6. Repair Plugins
  let pluginFixed = 0;
  const seenCmds = new Set<string>();
  const healedPlugins: OSPlugin[] = [];
  for (const p of input.plugins) {
    const cmd = (p?.command || '').trim().toLowerCase();
    if (!p?.id || !cmd || !p?.title?.trim() || typeof p.script !== 'string' || seenCmds.has(cmd)) {
      pluginFixed++;
      continue;
    }
    seenCmds.add(cmd);
    healedPlugins.push({ ...p, command: cmd, enabled: Boolean(p.enabled) });
  }

  if (pluginFixed > 0) {
    fixedCount += pluginFixed;
    summaryAr.push(`تم إصلاح ${pluginFixed} إضافة مكررة أو غير صالحة.`);
    summaryEn.push(`Removed/fixed ${pluginFixed} duplicate or invalid plugin(s).`);
  }

  return {
    settings: repairedSettings,
    files: vfsFixed > 0 ? healedFiles : undefined,
    tasks: dataFixed > 0 ? healedTasks : undefined,
    events: dataFixed > 0 ? healedEvents : undefined,
    windows: winFixed > 0 ? healedWindows : undefined,
    plugins: pluginFixed > 0 ? healedPlugins : undefined,
    fixedCount,
    summaryAr,
    summaryEn,
  };
}
