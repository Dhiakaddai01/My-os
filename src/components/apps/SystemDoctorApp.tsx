import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Cpu,
  Download,
  Hammer,
  HardDrive,
  Info,
  LayoutGrid,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Stethoscope,
  Trash2,
  Wrench,
} from 'lucide-react';
import { useOS } from '../../context/OSContext';
import { useAI } from '../../context/AIContext';
import { useCustomApps } from '../../context/CustomAppsContext';
import { getCustomAppDisplayName, validateCustomAppCode } from '../../engine/customApps';
import { CustomAppIcon } from '../CustomAppIcon';
import {
  buildPersonaSystemInstruction,
  estimateTokens,
  transformWithAI,
} from '../../engine/aiKernel';
import { estimateStorageQuota } from '../../engine/storage';
import {
  buildRepairedState,
  RepairCategory,
  RepairIssue,
  runSystemDiagnostics,
  SystemDiagnosticsReport,
} from '../../engine/systemRepair';

const CATEGORY_META: Record<RepairCategory, { ar: string; en: string }> = {
  vfs: { ar: 'نظام الملفات', en: 'File System' },
  windows: { ar: 'مدير النوافذ', en: 'Windows' },
  data: { ar: 'المهام والتقويم', en: 'Tasks & Events' },
  settings: { ar: 'الإعدادات', en: 'Settings' },
  plugins: { ar: 'الإضافات', en: 'Plugins' },
  storage: { ar: 'التخزين و PWA', en: 'Storage & PWA' },
  runtime: { ar: 'سجل النواة', en: 'Kernel Logs' },
  ai: { ar: 'محرك الذكاء', en: 'AI Engine' },
};

function formatBytes(bytes: number | null): string {
  if (bytes === null || !Number.isFinite(bytes)) return '—';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export const SystemDoctorApp: React.FC<{ windowId: string }> = () => {
  const os = useOS();
  const ai = useAI();
  const customApps = useCustomApps();
  const isAr = os.settings.language === 'ar';

  const customAppDiagnostics = useMemo(() => {
    return customApps.apps.map((app) => {
      const check = validateCustomAppCode(app.html);
      const hasIssue = Boolean(app.lastError) || !check.ok || check.issues.length > 0;
      return { app, check, hasIssue };
    });
  }, [customApps.apps]);

  const [quota, setQuota] = useState<{ usage: number; quota: number } | null>(null);
  const [scanning, setScanning] = useState(false);
  const [repairing, setRepairing] = useState(false);
  const [aiBusy, setAiBusy] = useState(false);
  const [aiDiagnosis, setAiDiagnosis] = useState<string | null>(null);
  const [aiModelUsed, setAiModelUsed] = useState<string | null>(null);
  const [aiError, setAiError] = useState<string | null>(null);
  const [lastRepairLog, setLastRepairLog] = useState<string[]>([]);
  const [selectedCat, setSelectedCat] = useState<RepairCategory | 'all'>('all');

  const [report, setReport] = useState<SystemDiagnosticsReport>(() =>
    runSystemDiagnostics({
      settings: os.settings,
      files: os.files,
      tasks: os.tasks,
      events: os.events,
      windows: os.windows,
      plugins: os.plugins,
      kernelLogs: os.kernelLogs,
      aiConfigured: ai.status.configured,
      aiLocalOnly: ai.config.localOnly,
      storageEngine: os.storageEngine,
    }),
  );

  const performScan = useCallback(async () => {
    setScanning(true);
    const est = await estimateStorageQuota();
    setQuota(est);
    const next = runSystemDiagnostics({
      settings: os.settings,
      files: os.files,
      tasks: os.tasks,
      events: os.events,
      windows: os.windows,
      plugins: os.plugins,
      kernelLogs: os.kernelLogs,
      aiConfigured: ai.status.configured,
      aiLocalOnly: ai.config.localOnly,
      aiLastError: aiError,
      storageEngine: os.storageEngine,
      storageUsageBytes: est?.usage ?? null,
      storageQuotaBytes: est?.quota ?? null,
    });
    setReport(next);
    window.setTimeout(() => setScanning(false), 180);
  }, [
    os.settings,
    os.files,
    os.tasks,
    os.events,
    os.windows,
    os.plugins,
    os.kernelLogs,
    os.storageEngine,
    ai.status.configured,
    ai.config.localOnly,
    aiError,
  ]);

  useEffect(() => {
    void performScan();
    // Initial diagnostic run on open
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleAutoRepair = async () => {
    setRepairing(true);
    try {
      const patch = buildRepairedState({
        settings: os.settings,
        files: os.files,
        tasks: os.tasks,
        events: os.events,
        windows: os.windows,
        plugins: os.plugins,
        kernelLogs: os.kernelLogs,
      });
      if (patch.fixedCount === 0) {
        setLastRepairLog([
          isAr
            ? 'لا توجد أخطاء قابلة للإصلاح التلقائي حالياً — بنية النظام سليمة.'
            : 'No auto-fixable issues found — system structure is healthy.',
        ]);
      } else {
        await os.applySystemRepair(patch);
        setLastRepairLog(isAr ? patch.summaryAr : patch.summaryEn);
      }
      await performScan();
    } finally {
      setRepairing(false);
    }
  };

  const handleAIDiagnosis = async () => {
    setAiError(null);
    if (ai.config.localOnly) {
      setAiError(
        isAr
          ? 'وضع «محلي فقط» مفعّل لحماية الخصوصية. عطّله من مركز التحكم لاستخدام التشخيص بالذكاء المدمج.'
          : 'AI Local-Only mode is enabled. Disable it in Control Center to run cloud diagnosis.',
      );
      return;
    }
    if (!ai.status.configured) {
      setAiError(
        isAr
          ? 'خادم الذكاء الاصطناعي غير مهيّأ بعد: أضف GEMINI_API_KEY من إعدادات منصة الاستضافة AI Studio (خارج تطبيق My-os: Settings ثم Secrets) أو من ملف .env عند التشغيل المحلي. الفحص والإصلاح المحلي يعملان بكامل كفاءتهما الآن.'
          : 'AI server proxy is not configured yet: set GEMINI_API_KEY in AI Studio platform Settings > Secrets (outside My-os) or in your local .env file. Local scan & repair still work fully.',
      );
      return;
    }
    if (ai.isBudgetExceeded) {
      setAiError(
        isAr
          ? 'تم بلوغ الحد اليومي لاستهلاك الذكاء الاصطناعي.'
          : 'Daily AI token budget has been reached.',
      );
      return;
    }

    setAiBusy(true);
    try {
      // Strictly sanitized telemetry only — never sends Vault or private file contents
      const safePayload = {
        healthScore: report.score,
        stats: report.stats,
        issues: report.issues.map((i) => ({
          category: i.category,
          severity: i.severity,
          title: i.titleEn,
          detail: i.detailEn,
          fixable: i.fixable,
        })),
        recentKernelLogs: os.kernelLogs.slice(0, 15).map((l) => ({
          level: l.level,
          source: l.source,
          message: l.message.slice(0, 220),
          at: l.createdAt,
        })),
      };
      const serialized = JSON.stringify(safePayload, null, 2);
      const taskPrompt = isAr
        ? 'أنت مهندس صيانة أنظمة مدمج داخل My-os. حلّل تقرير التشخيص المرفق وقدّم: 1) ملخص الحالة بوضوح، 2) السبب الجذري لأهم مشكلة (إن وجدت)، 3) خطوات وقائية عملية لمنع الانهيارات مستقبلاً. اختصر بأسلوب واضح ومباشر.'
        : 'You are the embedded system repair engineer for My-os. Analyze this diagnostic report and provide: 1) Clear health summary, 2) Root cause of top issues (if any), 3) Actionable steps to prevent future crashes. Keep it concise and structured.';

      const result = await transformWithAI({
        text: serialized,
        task: taskPrompt,
        systemInstruction: buildPersonaSystemInstruction(ai.config, os.settings.language, 'transform'),
        model: ai.config.model,
      });

      setAiDiagnosis(result.output);
      setAiModelUsed(result.model);
      ai.recordAuditAndUsage({
        model: result.model,
        endpoint: 'transform',
        contextSummary: `System Doctor scan (${report.issues.length} issues, ${os.kernelLogs.length} logs)`,
        actionsProposed: 0,
        actionsApproved: 0,
        approxTokens: estimateTokens(serialized + result.output),
        status: 'ok',
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'AI diagnosis failed';
      setAiError(msg);
      ai.recordAuditAndUsage({
        model: ai.config.model,
        endpoint: 'transform',
        contextSummary: 'System Doctor diagnosis',
        actionsProposed: 0,
        actionsApproved: 0,
        approxTokens: 0,
        status: 'error',
        error: msg,
      });
    } finally {
      setAiBusy(false);
    }
  };

  const handleExportReport = () => {
    const content = JSON.stringify(
      {
        report,
        recentKernelLogs: os.kernelLogs.slice(0, 30),
        aiDiagnosis,
        exportedAt: new Date().toISOString(),
      },
      null,
      2,
    );
    const blob = new Blob([content], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `my-os-doctor-report-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const filteredIssues = useMemo(() => {
    if (selectedCat === 'all') return report.issues;
    return report.issues.filter((i) => i.category === selectedCat);
  }, [report.issues, selectedCat]);

  const scoreTone =
    report.score >= 90
      ? 'text-emerald-600 dark:text-emerald-400'
      : report.score >= 70
        ? 'text-amber-600 dark:text-amber-400'
        : 'text-rose-600 dark:text-rose-400';

  const scoreRingColor =
    report.score >= 90 ? '#10b981' : report.score >= 70 ? '#f59e0b' : '#f43f5e';

  const severityIcon = (severity: RepairIssue['severity']) => {
    if (severity === 'critical') return <AlertTriangle className="w-4 h-4 text-rose-500 shrink-0 mt-0.5" />;
    if (severity === 'warning') return <AlertTriangle className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />;
    return <Info className="w-4 h-4 text-sky-500 shrink-0 mt-0.5" />;
  };

  const circumference = 2 * Math.PI * 36;
  const dashOffset = circumference * (1 - report.score / 100);

  return (
    <div className="flex-1 flex flex-col min-h-0 bg-slate-50/75 dark:bg-slate-950/60 text-slate-900 dark:text-slate-100">
      {/* Header Action Bar */}
      <div className="px-5 py-3.5 border-b border-slate-900/8 dark:border-white/10 flex flex-wrap items-center justify-between gap-3 shrink-0 bg-white/75 dark:bg-slate-900/65 backdrop-blur-md">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-10 h-10 rounded-[12px] bg-gradient-to-br from-emerald-500 via-teal-500 to-cyan-600 text-white flex items-center justify-center shadow-sm shrink-0">
            <Stethoscope className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <h1 className="text-sm font-semibold truncate">
              {isAr ? 'طبيب النظام والإصلاح الذكي' : 'System Doctor & Deep Repair'}
            </h1>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
              {isAr
                ? 'فحص عميق لبنية الملفات، النوافذ، الإعدادات، التخزين وسجل النواة'
                : 'Deep diagnostics for VFS, windows, settings, storage & kernel logs'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <button
            type="button"
            onClick={() => void performScan()}
            disabled={scanning}
            className="h-8 px-3 rounded-full text-xs font-medium bg-slate-900/6 dark:bg-white/10 hover:bg-slate-900/12 dark:hover:bg-white/16 flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${scanning ? 'animate-spin' : ''}`} />
            <span>{isAr ? 'فحص عميق' : 'Deep Scan'}</span>
          </button>

          <button
            type="button"
            onClick={() => void handleAutoRepair()}
            disabled={repairing || report.fixableCount === 0}
            className="h-8 px-3.5 rounded-full text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-700 flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
          >
            <Wrench className="w-3.5 h-3.5" />
            <span>
              {isAr
                ? `إصلاح شامل (${report.fixableCount})`
                : `Auto-Repair (${report.fixableCount})`}
            </span>
          </button>

          <button
            type="button"
            onClick={() => void handleAIDiagnosis()}
            disabled={aiBusy}
            className="h-8 px-3.5 rounded-full text-xs font-semibold text-white flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60"
            style={{ backgroundColor: 'var(--os-accent)' }}
          >
            <Sparkles className={`w-3.5 h-3.5 ${aiBusy ? 'animate-pulse' : ''}`} />
            <span>{aiBusy ? (isAr ? 'جارٍ التحليل...' : 'Analyzing...') : isAr ? 'تشخيص بالذكاء' : 'AI Diagnosis'}</span>
          </button>
        </div>
      </div>

      {/* Scrollable Workspace */}
      <div className="flex-1 overflow-y-auto os-scroll p-4 sm:p-5 space-y-4">
        {/* Top Health Summary Row */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
          {/* Radial Health Gauge */}
          <div className="rounded-[20px] p-4 bg-white/85 dark:bg-slate-900/75 border border-slate-900/8 dark:border-white/10 flex items-center gap-4">
            <div className="relative w-20 h-20 shrink-0 flex items-center justify-center">
              <svg viewBox="0 0 88 88" className="w-full h-full -rotate-90">
                <circle
                  cx="44"
                  cy="44"
                  r="36"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="7"
                  className="text-slate-200 dark:text-slate-800"
                />
                <circle
                  cx="44"
                  cy="44"
                  r="36"
                  fill="none"
                  stroke={scoreRingColor}
                  strokeWidth="7"
                  strokeLinecap="round"
                  strokeDasharray={circumference}
                  strokeDashoffset={dashOffset}
                  className="transition-all duration-500"
                />
              </svg>
              <span className={`absolute text-xl font-bold tabular-nums ${scoreTone}`}>
                {report.score}
              </span>
            </div>
            <div className="min-w-0">
              <div className="text-xs font-semibold text-slate-800 dark:text-slate-100">
                {isAr ? 'مؤشر سلامة النظام' : 'System Health Score'}
              </div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 tabular-nums">
                {report.criticalCount > 0
                  ? isAr
                    ? `${report.criticalCount} حرج · ${report.warningCount} تحذير`
                    : `${report.criticalCount} critical · ${report.warningCount} warnings`
                  : report.warningCount > 0
                    ? isAr
                      ? `${report.warningCount} تحذيرات بسيطة`
                      : `${report.warningCount} minor warnings`
                    : isAr
                      ? 'النظام مستقر تماماً'
                      : 'System is completely healthy'}
              </div>
              <div className="text-[10px] text-slate-400 dark:text-slate-500 mt-1 font-mono-tabular">
                {new Date(report.checkedAt).toLocaleTimeString()}
              </div>
            </div>
          </div>

          {/* Core Counters */}
          <div className="rounded-[20px] p-4 bg-white/85 dark:bg-slate-900/75 border border-slate-900/8 dark:border-white/10 grid grid-cols-2 gap-3 text-xs">
            <div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400 flex items-center gap-1">
                <HardDrive className="w-3.5 h-3.5" />
                <span>{isAr ? 'التخزين' : 'Storage'}</span>
              </div>
              <div className="font-semibold tabular-nums mt-0.5">{formatBytes(quota?.usage ?? null)}</div>
              <div className="text-[10px] text-slate-400 uppercase">{os.storageEngine}</div>
            </div>
            <div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400 flex items-center gap-1">
                <Cpu className="w-3.5 h-3.5" />
                <span>{isAr ? 'سجل النواة' : 'Kernel Logs'}</span>
              </div>
              <div className="font-semibold tabular-nums mt-0.5">
                {report.stats.kernelErrors} {isAr ? 'أخطاء' : 'err'} · {report.stats.kernelWarnings}{' '}
                {isAr ? 'تحذير' : 'warn'}
              </div>
              <div className="text-[10px] text-slate-400">
                {report.stats.online ? (isAr ? 'متصل' : 'Online') : isAr ? 'دون إنترنت' : 'Offline'}
              </div>
            </div>
            <div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400">
                {isAr ? 'الملفات النشطة' : 'Active Files'}
              </div>
              <div className="font-semibold tabular-nums mt-0.5">{report.stats.totalFiles}</div>
            </div>
            <div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400">
                {isAr ? 'النوافذ المفتوحة' : 'Open Windows'}
              </div>
              <div className="font-semibold tabular-nums mt-0.5">{report.stats.totalWindows}</div>
            </div>
          </div>

          {/* Recovery Tools */}
          <div className="rounded-[20px] p-4 bg-white/85 dark:bg-slate-900/75 border border-slate-900/8 dark:border-white/10 flex flex-col justify-between gap-2">
            <div className="text-xs font-semibold flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-emerald-500" />
              <span>{isAr ? 'أدوات الاستعادة السريعة' : 'Quick Recovery Tools'}</span>
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                onClick={() => void os.saveSnapshotNow(isAr ? 'لقطة طبيب النظام' : 'System Doctor snapshot')}
                className="h-8 px-2.5 rounded-xl text-[11px] font-medium bg-slate-900/6 dark:bg-white/10 hover:bg-slate-900/12 dark:hover:bg-white/16 truncate cursor-pointer"
              >
                {isAr ? 'حفظ لقطة' : 'Save Snapshot'}
              </button>
              <button
                type="button"
                onClick={() => os.safeResetLayout()}
                className="h-8 px-2.5 rounded-xl text-[11px] font-medium bg-slate-900/6 dark:bg-white/10 hover:bg-slate-900/12 dark:hover:bg-white/16 flex items-center justify-center gap-1 truncate cursor-pointer"
              >
                <LayoutGrid className="w-3 h-3 shrink-0" />
                <span>{isAr ? 'ضبط النوافذ' : 'Reset Layout'}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  os.clearKernelLogs();
                  void performScan();
                }}
                className="h-8 px-2.5 rounded-xl text-[11px] font-medium bg-slate-900/6 dark:bg-white/10 hover:bg-slate-900/12 dark:hover:bg-white/16 flex items-center justify-center gap-1 truncate cursor-pointer"
              >
                <Trash2 className="w-3 h-3 shrink-0" />
                <span>{isAr ? 'مسح السجل' : 'Clear Logs'}</span>
              </button>
              <button
                type="button"
                onClick={handleExportReport}
                className="h-8 px-2.5 rounded-xl text-[11px] font-medium bg-slate-900/6 dark:bg-white/10 hover:bg-slate-900/12 dark:hover:bg-white/16 flex items-center justify-center gap-1 truncate cursor-pointer"
              >
                <Download className="w-3 h-3 shrink-0" />
                <span>{isAr ? 'تصدير التقرير' : 'Export JSON'}</span>
              </button>
            </div>
          </div>
        </div>

        {/* Last Repair Confirmation */}
        {lastRepairLog.length > 0 && (
          <div className="rounded-[18px] p-3.5 bg-emerald-500/10 border border-emerald-500/25 text-xs space-y-1">
            <div className="font-semibold text-emerald-700 dark:text-emerald-300 flex items-center gap-1.5">
              <CheckCircle2 className="w-4 h-4" />
              <span>{isAr ? 'نتيجة آخر عملية إصلاح' : 'Last Repair Result'}</span>
            </div>
            <ul className="list-disc list-inside text-emerald-800/90 dark:text-emerald-200/90 space-y-0.5">
              {lastRepairLog.map((line, idx) => (
                <li key={idx}>{line}</li>
              ))}
            </ul>
          </div>
        )}

        {/* AI Root-Cause Diagnosis Panel */}
        {(aiDiagnosis || aiError) && (
          <div className="rounded-[20px] p-4 bg-white/88 dark:bg-slate-900/80 border border-indigo-500/25 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <div className="text-xs font-semibold flex items-center gap-1.5 text-indigo-600 dark:text-indigo-400">
                <Sparkles className="w-4 h-4" />
                <span>{isAr ? 'تحليل الذكاء الاصطناعي المدمج' : 'Built-in AI Diagnosis'}</span>
              </div>
              {aiModelUsed && (
                <span className="text-[10px] font-mono-tabular text-slate-400">{aiModelUsed}</span>
              )}
            </div>
            {aiError ? (
              <p className="text-xs text-amber-700 dark:text-amber-300 leading-relaxed">{aiError}</p>
            ) : (
              <div className="text-xs text-slate-700 dark:text-slate-200 whitespace-pre-wrap leading-relaxed">
                {aiDiagnosis}
              </div>
            )}
          </div>
        )}

        {/* Category Filter Tabs */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
          <button
            type="button"
            onClick={() => setSelectedCat('all')}
            className={`h-7 px-3 rounded-full text-[11px] font-medium whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
              selectedCat === 'all'
                ? 'text-white'
                : 'bg-white/75 dark:bg-slate-900/70 text-slate-600 dark:text-slate-300 hover:bg-white dark:hover:bg-slate-800 border border-slate-900/8 dark:border-white/10'
            }`}
            style={selectedCat === 'all' ? { backgroundColor: 'var(--os-accent)' } : undefined}
          >
            {isAr ? `الكل (${report.issues.length})` : `All (${report.issues.length})`}
          </button>
          {(Object.keys(CATEGORY_META) as RepairCategory[]).map((cat) => {
            const count = report.issues.filter((i) => i.category === cat).length;
            if (count === 0) return null;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedCat(cat)}
                className={`h-7 px-3 rounded-full text-[11px] font-medium whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                  selectedCat === cat
                    ? 'text-white'
                    : 'bg-white/75 dark:bg-slate-900/70 text-slate-600 dark:text-slate-300 hover:bg-white dark:hover:bg-slate-800 border border-slate-900/8 dark:border-white/10'
                }`}
                style={selectedCat === cat ? { backgroundColor: 'var(--os-accent)' } : undefined}
              >
                {isAr ? CATEGORY_META[cat].ar : CATEGORY_META[cat].en} ({count})
              </button>
            );
          })}
        </div>

        {/* Issue List */}
        {filteredIssues.length === 0 ? (
          <div className="rounded-[20px] p-8 bg-white/80 dark:bg-slate-900/70 border border-slate-900/8 dark:border-white/10 text-center space-y-2">
            <CheckCircle2 className="w-9 h-9 text-emerald-500 mx-auto" />
            <div className="text-sm font-semibold">
              {isAr ? 'لا توجد مشاكل في هذا القسم' : 'No issues found in this category'}
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {isAr
                ? 'تم التحقق من سلامة البيانات وتناسق النوافذ والتخزين المحلي.'
                : 'All checked data schemas, window bounds, and storage caches look clean.'}
            </p>
          </div>
        ) : (
          <div className="space-y-2">
            {filteredIssues.map((issue) => (
              <div
                key={issue.id}
                className="rounded-[18px] p-3.5 bg-white/85 dark:bg-slate-900/75 border border-slate-900/8 dark:border-white/10 flex items-start gap-3"
              >
                {severityIcon(issue.severity)}
                <div className="flex-1 min-w-0">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="text-xs font-semibold">{isAr ? issue.titleAr : issue.titleEn}</div>
                    <span className="text-[10px] font-medium text-slate-500 dark:text-slate-400">
                      {isAr ? CATEGORY_META[issue.category].ar : CATEGORY_META[issue.category].en}
                      {issue.fixable ? (isAr ? ' · قابل للإصلاح' : ' · Auto-fixable') : ''}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-600 dark:text-slate-400 mt-1">
                    {isAr ? issue.detailAr : issue.detailEn}
                  </p>
                  <div className="text-[11px] text-emerald-700 dark:text-emerald-400 mt-1.5">
                    {isAr ? `الحل: ${issue.fixActionAr}` : `Fix: ${issue.fixActionEn}`}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Custom Apps Health (App Factory Integration) */}
        {customAppDiagnostics.length > 0 && (
          <div className="rounded-[20px] p-4 bg-white/85 dark:bg-slate-900/75 border border-slate-900/8 dark:border-white/10 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <div className="text-xs font-semibold flex items-center gap-1.5">
                <Hammer className="w-4 h-4 text-indigo-500" />
                <span>
                  {isAr
                    ? `سلامة التطبيقات المُنشأة (${customAppDiagnostics.length})`
                    : `Custom Apps Health (${customAppDiagnostics.length})`}
                </span>
              </div>
              <button
                type="button"
                onClick={() => os.openApp('factory')}
                className="text-[11px] font-medium text-indigo-600 dark:text-indigo-400 hover:underline cursor-pointer"
              >
                {isAr ? 'فتح المصنع' : 'Open Factory'}
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {customAppDiagnostics.map(({ app, check, hasIssue }) => (
                <div
                  key={app.id}
                  className="p-2.5 rounded-xl border border-slate-200/80 dark:border-white/10 bg-slate-50/70 dark:bg-slate-950/50 flex items-center justify-between gap-2.5"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <CustomAppIcon icon={app.icon} color={app.color} size="sm" />
                    <div className="min-w-0">
                      <div className="text-[11px] font-semibold truncate">
                        {getCustomAppDisplayName(app, os.settings.language)}
                      </div>
                      <div
                        className={`text-[10px] truncate ${
                          app.lastError || !check.ok
                            ? 'text-rose-600 dark:text-rose-400'
                            : check.issues.length > 0
                              ? 'text-amber-600 dark:text-amber-400'
                              : 'text-emerald-600 dark:text-emerald-400'
                        }`}
                      >
                        {app.lastError
                          ? isAr
                            ? 'خطأ تشغيل — يحتاج إصلاح'
                            : 'Runtime error — needs repair'
                          : !check.ok
                            ? isAr
                              ? `${check.issues.length} ملاحظات في الكود`
                              : `${check.issues.length} code issues`
                            : check.issues.length > 0
                              ? isAr
                                ? `${check.issues.length} تحذير بسيط`
                                : `${check.issues.length} minor warning(s)`
                              : isAr
                                ? 'سليم وآمن'
                                : 'Healthy'}
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => os.openApp('factory', { initialPrompt: `edit:${app.id}` })}
                    className={`h-6 px-2.5 rounded-full text-[10px] font-semibold shrink-0 cursor-pointer ${
                      hasIssue
                        ? 'bg-amber-500/15 hover:bg-amber-500/25 text-amber-800 dark:text-amber-300'
                        : 'bg-slate-200/70 dark:bg-white/10 hover:bg-slate-300/70 text-slate-700 dark:text-slate-200'
                    }`}
                  >
                    {hasIssue ? (isAr ? 'إصلاح' : 'Repair') : isAr ? 'فتح' : 'Open'}
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Recent Kernel Log Preview */}
        {os.kernelLogs.length > 0 && (
          <div className="rounded-[20px] p-4 bg-white/85 dark:bg-slate-900/75 border border-slate-900/8 dark:border-white/10 space-y-2">
            <div className="text-xs font-semibold">
              {isAr ? 'أحدث أحداث سجل النواة' : 'Recent Kernel Log Entries'}
            </div>
            <div className="space-y-1 max-h-40 overflow-y-auto os-scroll font-mono-tabular text-[11px]">
              {os.kernelLogs.slice(0, 12).map((entry) => (
                <div
                  key={entry.id}
                  className="flex items-start gap-2 py-1 border-b border-slate-900/5 dark:border-white/5 last:border-0"
                >
                  <span
                    className={`shrink-0 uppercase font-semibold ${
                      entry.level === 'error'
                        ? 'text-rose-500'
                        : entry.level === 'warning'
                          ? 'text-amber-500'
                          : 'text-sky-500'
                    }`}
                  >
                    {entry.level}
                  </span>
                  <span className="text-slate-400 shrink-0">[{entry.source}]</span>
                  <span className="text-slate-700 dark:text-slate-300 break-words min-w-0">
                    {entry.message}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
