import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Code2,
  Download,
  ExternalLink,
  Eye,
  Hammer,
  History,
  Loader2,
  Pin,
  PinOff,
  Plus,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Trash2,
  Upload,
  Wrench,
} from 'lucide-react';
import { useOS } from '../../context/OSContext';
import { useAI } from '../../context/AIContext';
import { useCustomApps } from '../../context/CustomAppsContext';
import {
  ALL_CUSTOM_APP_PERMISSIONS,
  CustomAppPermission,
  CustomAppRecord,
  getCustomAppDisplayDescription,
  getCustomAppDisplayName,
  normalizeColor,
  normalizeIcon,
  normalizePermissions,
  validateCustomAppCode,
} from '../../engine/customApps';
import { buildOrRepairAppWithAI, estimateTokens, GeneratedAppDraft } from '../../engine/aiKernel';
import { CustomAppIcon } from '../CustomAppIcon';
import { CustomAppRunner } from '../CustomAppRunner';

type StudioTab = 'preview' | 'health' | 'code' | 'versions' | 'permissions';

const STARTER_PROMPTS = [
  {
    ar: 'متتبع ميزانية ومصاريف شهرية',
    en: 'Monthly Budget & Expense Tracker',
    promptAr:
      'أنشئ تطبيق ميزانية ومصاريف شهرية باللغة العربية مع إضافة دخل ومصروف حسب الفئة، رسم بياني بسيط SVG للنسب، وتنبيه عند تجاوز الميزانية مع حفظ البيانات عبر window.myos.storage.',
    promptEn:
      'Create a monthly budget and expense tracker with income/expense categories, simple SVG chart breakdown, budget alert, and persistence via window.myos.storage.',
  },
  {
    ar: 'متتبع العادات وسلسلة الإنجاز',
    en: 'Habit & Streak Tracker',
    promptAr:
      'أنشئ تطبيق متتبع عادات يومية مع عداد سلسلة الإنجاز، شبكة أسبوعية للتحديد، زر لإضافة مهمة سريعة إلى النظام عبر window.myos.addTask، وحفظ تلقائي للبيانات.',
    promptEn:
      'Build a daily habit tracker with streaks, weekly toggle grid, quick button to send a task via window.myos.addTask, and persistent storage.',
  },
  {
    ar: 'بطاقات حفظ ومراجعة تفاعلية',
    en: 'Interactive Flashcard Quiz',
    promptAr:
      'أنشئ تطبيق بطاقات حفظ تعليمية (Flashcards) مع إضافة بطاقات جديدة، تقليب البطاقة بإظهار الإجابة، وضع اختبار وحساب النتيجة النهائية مع حفظ البطاقات.',
    promptEn:
      'Build a flashcard quiz app allowing users to create cards, flip between question and answer, run a scored quiz, and save cards.',
  },
  {
    ar: 'مؤقت بومودورو وتتبع الماء',
    en: 'Pomodoro & Hydration Timer',
    promptAr:
      'أنشئ تطبيق مؤقت بومودورو أنيق (25/5 دقائق) مدمج معه عداد أكواب الماء اليومي، إشعار عند انتهاء الجلسة عبر window.myos.notify، وحفظ السجل اليومي.',
    promptEn:
      'Build a sleek Pomodoro timer (25/5 min) combined with a daily water intake tracker, notification on completion via window.myos.notify, and daily persistence.',
  },
];

const PERM_LABELS: Record<CustomAppPermission, { ar: string; en: string; descAr: string; descEn: string }> = {
  storage: {
    ar: 'التخزين المعزول',
    en: 'Isolated Storage',
    descAr: 'حفظ بيانات التطبيق الخاصة فقط داخل My-os (حتى 128 كيلوبايت).',
    descEn: 'Save this app’s own data inside My-os (up to 128 KB).',
  },
  notify: {
    ar: 'الإشعارات',
    en: 'Notifications',
    descAr: 'إرسال تنبيهات لطيفة داخل شريط إشعارات النظام.',
    descEn: 'Send notifications to the OS banner center.',
  },
  tasks: {
    ar: 'إضافة مهام',
    en: 'Add Tasks',
    descAr: 'إضافة مهام جديدة إلى تطبيق المهام الرئيسي.',
    descEn: 'Create tasks inside the system To Do app.',
  },
  notes: {
    ar: 'إنشاء ملاحظات',
    en: 'Create Notes',
    descAr: 'إنشاء ملفات ملاحظات نصية جديدة في مستكشف الملفات.',
    descEn: 'Create new text notes in File Explorer.',
  },
};

export const AppFactoryApp: React.FC<{
  windowId: string;
  initialPrompt?: string;
}> = ({ initialPrompt }) => {
  const os = useOS();
  const ai = useAI();
  const customApps = useCustomApps();
  const isAr = os.settings.language === 'ar';

  const fileInputRef = useRef<HTMLInputElement>(null);

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [draft, setDraft] = useState<GeneratedAppDraft | null>(null);
  const [prompt, setPrompt] = useState('');
  const [activeTab, setActiveTab] = useState<StudioTab>('preview');
  const [busyMode, setBusyMode] = useState<'create' | 'update' | 'repair' | null>(null);
  const [statusMessage, setStatusMessage] = useState<{ type: 'ok' | 'error'; text: string } | null>(null);
  const [previewError, setPreviewError] = useState<string | null>(null);
  const [previewReloadKey, setPreviewReloadKey] = useState(0);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  // Respect initialPrompt (`edit:<id>` or raw idea text)
  useEffect(() => {
    if (!initialPrompt) return;
    if (initialPrompt.startsWith('edit:')) {
      const targetId = initialPrompt.slice(5).trim();
      if (targetId) {
        setSelectedId(targetId);
        setDraft(null);
      }
    } else {
      setPrompt(initialPrompt);
    }
  }, [initialPrompt]);

  const selectedApp: CustomAppRecord | undefined = useMemo(
    () => (selectedId ? customApps.getAppById(selectedId) : undefined),
    [customApps, selectedId]
  );

  // Unified object displayed in preview/health/code
  const workingApp = useMemo(() => {
    if (draft) {
      return {
        id: selectedApp?.id || 'draft_preview',
        nameAr: draft.nameAr,
        nameEn: draft.nameEn,
        descriptionAr: draft.descriptionAr,
        descriptionEn: draft.descriptionEn,
        icon: normalizeIcon(draft.icon),
        color: normalizeColor(draft.color),
        permissions: normalizePermissions(draft.permissions),
        html: draft.html,
        data: selectedApp?.data || {},
        isDraft: true,
      };
    }
    if (selectedApp) {
      return {
        ...selectedApp,
        isDraft: false,
      };
    }
    return null;
  }, [draft, selectedApp]);

  const health = useMemo(
    () => (workingApp ? validateCustomAppCode(workingApp.html) : null),
    [workingApp]
  );

  const effectiveError = previewError || (!draft ? selectedApp?.lastError || null : null);

  const runGeneration = async (mode: 'create' | 'update' | 'repair', customPrompt?: string) => {
    setStatusMessage(null);
    if (ai.config.localOnly) {
      setStatusMessage({
        type: 'error',
        text: isAr
          ? 'وضع «محلي فقط» مفعّل لحماية الخصوصية. عطّله من مركز التحكم لتوليد أو إصلاح التطبيقات.'
          : 'Local-Only mode is enabled. Disable it in Control Center to build or repair apps.',
      });
      return;
    }
    if (!ai.status.configured) {
      setStatusMessage({
        type: 'error',
        text: isAr
          ? 'مفتاح GEMINI_API_KEY غير مهيّأ على الخادم بعد. أضفه من إعدادات منصة الاستضافة (Settings ثم Secrets).'
          : 'GEMINI_API_KEY is not configured on the server yet. Add it in platform Settings > Secrets.',
      });
      return;
    }
    if (ai.isBudgetExceeded) {
      setStatusMessage({
        type: 'error',
        text: isAr ? 'تم بلوغ الحد اليومي لاستهلاك الذكاء الاصطناعي.' : 'Daily AI budget exceeded.',
      });
      return;
    }

    const finalPrompt = (
      customPrompt ??
      prompt.trim() ??
      (mode === 'repair'
        ? isAr
          ? 'أصلح الخطأ الموجود في الكود مع الحفاظ على التصميم والبيانات.'
          : 'Fix the issue while keeping design and saved data intact.'
        : '')
    ).trim();

    if (mode !== 'repair' && finalPrompt.length < 4) {
      setStatusMessage({
        type: 'error',
        text: isAr
          ? 'اكتب وصفاً واضحاً للتطبيق أو التعديل المطلوب.'
          : 'Please describe the app or change you want.',
      });
      return;
    }

    const currentHtml = mode === 'create' ? undefined : workingApp?.html;
    const errorLog =
      mode === 'repair'
        ? [
            effectiveError || '',
            ...(health?.issues.map((i) => `[${i.level}] ${i.messageEn}`) || []),
          ]
            .filter(Boolean)
            .join('\n') || 'User requested deep stability & code repair.'
        : undefined;

    setBusyMode(mode);
    setPreviewError(null);
    try {
      const result = await buildOrRepairAppWithAI({
        mode,
        prompt: finalPrompt || (isAr ? 'أصلح التطبيق ليعمل دون أخطاء.' : 'Repair the app to run without errors.'),
        currentHtml,
        errorLog,
        language: os.settings.language,
      });

      ai.recordAuditAndUsage({
        model: result.model,
        endpoint: 'transform',
        contextSummary: `App Factory (${mode}): ${result.app.nameEn}`,
        actionsProposed: 0,
        actionsApproved: 0,
        approxTokens: estimateTokens(finalPrompt + (currentHtml || '') + result.app.html),
        status: 'ok',
      });

      setDraft(result.app);
      setActiveTab('preview');
      setPreviewReloadKey((k) => k + 1);
      setStatusMessage({
        type: 'ok',
        text:
          mode === 'create'
            ? isAr
              ? `تم إنشاء معاينة «${result.app.nameAr}» عبر gemini-3.5-flash-lite — اضغط «حفظ وتثبيت» لإضافته للنظام.`
              : `Created preview "${result.app.nameEn}" with gemini-3.5-flash-lite — click "Install & Save" to add it to My-os.`
            : mode === 'repair'
              ? isAr
                ? 'تم توليد نسخة مُصلحة — راجعها ثم اضغط «حفظ الإصدار الجديد».'
                : 'Repaired version ready — review it and click "Save New Version".'
              : isAr
                ? 'تم تحديث المعاينة مع الحفاظ على البيانات المحفوظة — اضغط «حفظ الإصدار الجديد».'
                : 'Updated preview while keeping saved data — click "Save New Version".',
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'App generation failed';
      setStatusMessage({ type: 'error', text: msg });
      ai.recordAuditAndUsage({
        model: 'gemini-3.5-flash-lite',
        endpoint: 'transform',
        contextSummary: `App Factory (${mode}) error`,
        actionsProposed: 0,
        actionsApproved: 0,
        approxTokens: 0,
        status: 'error',
        error: msg,
      });
    } finally {
      setBusyMode(null);
    }
  };

  const handleInstallOrSave = () => {
    if (!draft) return;
    const isUpdate = Boolean(selectedApp);
    const saved = customApps.installOrUpdateApp(
      {
        ...draft,
        model: 'gemini-3.5-flash-lite',
      },
      {
        targetId: isUpdate ? selectedApp?.id : undefined,
        changelog: draft.changelog || (isUpdate ? 'Updated in App Factory' : 'Initial release'),
      }
    );
    setSelectedId(saved.id);
    setDraft(null);
    setPreviewError(null);
    setPreviewReloadKey((k) => k + 1);
    os.pushNotification(
      isAr ? 'تم حفظ التطبيق' : 'App Saved',
      getCustomAppDisplayName(saved, os.settings.language),
      'success'
    );
    setStatusMessage({
      type: 'ok',
      text: isUpdate
        ? isAr
          ? 'تم حفظ الإصدار الجديد مع الاحتفاظ ببياناتك وسجل الإصدارات.'
          : 'New version saved with your data and version history preserved.'
        : isAr
          ? 'تم تثبيت التطبيق على الشاشة الرئيسية ومكتبة التطبيقات!'
          : 'App installed to your Home Screen and App Library!',
    });
  };

  const handleExport = (appId: string) => {
    const json = customApps.exportCustomApp(appId);
    if (!json) return;
    const app = customApps.getAppById(appId);
    const slug = (app?.nameEn || 'myos-app').toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 32);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${slug || 'app'}.myosapp.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const text = await file.text();
      const res = customApps.importCustomApp(text);
      if (res.app) {
        setSelectedId(res.app.id);
        setDraft(null);
        setActiveTab('preview');
        setStatusMessage({
          type: 'ok',
          text: isAr
            ? `تم استيراد «${res.app.nameAr}» بنجاح.`
            : `Imported "${res.app.nameEn}" successfully.`,
        });
      } else {
        setStatusMessage({
          type: 'error',
          text: (isAr ? res.errorAr : res.errorEn) || 'Import failed',
        });
      }
    } catch {
      setStatusMessage({
        type: 'error',
        text: isAr ? 'تعذّرت قراءة الملف المستورد.' : 'Could not read imported file.',
      });
    }
  };

  const togglePermission = (perm: CustomAppPermission) => {
    if (draft) {
      const exists = draft.permissions.includes(perm);
      const next = exists
        ? draft.permissions.filter((p) => p !== perm)
        : [...draft.permissions, perm];
      setDraft({ ...draft, permissions: next });
      return;
    }
    if (selectedApp) {
      const exists = selectedApp.permissions.includes(perm);
      const next = exists
        ? selectedApp.permissions.filter((p) => p !== perm)
        : [...selectedApp.permissions, perm];
      customApps.updateAppPermissions(selectedApp.id, next);
      setPreviewReloadKey((k) => k + 1);
    }
  };

  return (
    <div className="flex-1 min-h-0 flex flex-col md:flex-row bg-slate-50/90 dark:bg-slate-950 text-slate-900 dark:text-slate-100">
      {/* Hidden import file picker */}
      <input
        ref={fileInputRef}
        type="file"
        accept=".json,.myosapp.json,application/json"
        className="hidden"
        onChange={handleImportFile}
      />

      {/* Sidebar: Installed Apps */}
      <aside className="w-full md:w-64 shrink-0 border-b md:border-b-0 md:border-e border-slate-200 dark:border-white/10 bg-white/75 dark:bg-slate-900/60 flex flex-col max-h-48 md:max-h-none">
        <div className="p-3 border-b border-slate-200/80 dark:border-white/10 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <div className="w-7 h-7 rounded-[9px] bg-gradient-to-br from-indigo-500 to-violet-600 text-white flex items-center justify-center shrink-0">
              <Hammer className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <div className="text-xs font-bold truncate">
                {isAr ? 'مصنع التطبيقات' : 'App Factory'}
              </div>
              <div className="text-[10px] font-mono text-indigo-600 dark:text-indigo-400 truncate">
                gemini-3.5-flash-lite
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              title={isAr ? 'استيراد .myosapp.json' : 'Import .myosapp.json'}
              className="w-7 h-7 rounded-full flex items-center justify-center hover:bg-slate-200/80 dark:hover:bg-white/10 text-slate-600 dark:text-slate-300 cursor-pointer"
            >
              <Upload className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => {
                setSelectedId(null);
                setDraft(null);
                setPreviewError(null);
                setStatusMessage(null);
                setActiveTab('preview');
              }}
              title={isAr ? 'تطبيق جديد' : 'New App'}
              className="w-7 h-7 rounded-full flex items-center justify-center bg-indigo-600 hover:bg-indigo-500 text-white cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-2 space-y-1">
          {customApps.apps.length === 0 ? (
            <div className="p-3 text-center text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
              {isAr
                ? 'لا توجد تطبيقات مثبتة بعد. صف فكرتك لإنشاء أول تطبيق!'
                : 'No installed apps yet. Describe an idea to build your first app!'}
            </div>
          ) : (
            customApps.apps.map((app) => {
              const active = selectedId === app.id;
              return (
                <button
                  key={app.id}
                  type="button"
                  onClick={() => {
                    setSelectedId(app.id);
                    setDraft(null);
                    setPreviewError(null);
                    setStatusMessage(null);
                    setConfirmDeleteId(null);
                  }}
                  className={`w-full px-2.5 py-2 rounded-xl flex items-center gap-2.5 text-start transition-colors cursor-pointer ${
                    active
                      ? 'bg-indigo-500/14 text-indigo-900 dark:text-indigo-100 ring-1 ring-indigo-500/30'
                      : 'hover:bg-slate-200/60 dark:hover:bg-white/8 text-slate-800 dark:text-slate-200'
                  }`}
                >
                  <CustomAppIcon icon={app.icon} color={app.color} size="sm" />
                  <div className="min-w-0 flex-1">
                    <div className="text-[11px] font-semibold truncate flex items-center gap-1.5">
                      <span className="truncate">{getCustomAppDisplayName(app, os.settings.language)}</span>
                      {app.lastError && (
                        <span
                          title={app.lastError}
                          className="w-2 h-2 rounded-full bg-rose-500 shrink-0"
                        />
                      )}
                    </div>
                    <div className="text-[10px] text-slate-500 dark:text-slate-400 truncate">
                      v{app.versions[app.versions.length - 1]?.version ?? 1}
                      {' · '}
                      {app.pinnedOnDesktop
                        ? isAr
                          ? 'على الرئيسية'
                          : 'Pinned'
                        : isAr
                          ? 'في المكتبة'
                          : 'Library'}
                    </div>
                  </div>
                </button>
              );
            })
          )}
        </div>
      </aside>

      {/* Main Studio Area */}
      <div className="flex-1 min-w-0 min-h-0 flex flex-col">
        {/* Prompt Composer */}
        <div className="p-3 border-b border-slate-200 dark:border-white/10 bg-white/80 dark:bg-slate-900/50 space-y-2.5 shrink-0">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="text-xs font-semibold flex items-center gap-1.5 text-slate-800 dark:text-slate-100">
              <Sparkles className="w-3.5 h-3.5 text-indigo-500" />
              {selectedApp
                ? isAr
                  ? `تعديل أو إصلاح: ${getCustomAppDisplayName(selectedApp, os.settings.language)}`
                  : `Update or Repair: ${getCustomAppDisplayName(selectedApp, os.settings.language)}`
                : isAr
                  ? 'إنشاء تطبيق جديد كامل'
                  : 'Build a Complete New App'}
            </div>
            <div className="flex items-center gap-1.5 text-[10px] text-slate-500 dark:text-slate-400">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-500" />
              <span>{isAr ? 'بيئة تشغيل معزولة · النموذج الوحيد: gemini-3.5-flash-lite' : 'Isolated sandbox · Model: gemini-3.5-flash-lite'}</span>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row gap-2">
            <textarea
              rows={2}
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              placeholder={
                selectedApp
                  ? isAr
                    ? 'مثال: أضف رسم بياني دائري وزر تصدير CSV مع الحفاظ على البيانات المحفوظة...'
                    : 'e.g., Add a pie chart and CSV export button while keeping saved data...'
                  : isAr
                    ? 'صف التطبيق الذي تريد إنشاءه بالكامل...'
                    : 'Describe the full app you want to create...'
              }
              className="flex-1 resize-none rounded-xl px-3 py-2 text-xs bg-slate-100/90 dark:bg-slate-800/80 border border-slate-200 dark:border-white/12 outline-none focus:ring-2 focus:ring-indigo-500/40"
            />
            <div className="flex sm:flex-col gap-1.5 shrink-0">
              <button
                type="button"
                disabled={busyMode !== null}
                onClick={() => runGeneration(selectedApp ? 'update' : 'create')}
                className="flex-1 sm:flex-none h-9 px-4 rounded-xl text-xs font-semibold bg-indigo-600 hover:bg-indigo-500 disabled:opacity-60 text-white flex items-center justify-center gap-1.5 cursor-pointer"
              >
                {busyMode === 'create' || busyMode === 'update' ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Sparkles className="w-3.5 h-3.5" />
                )}
                <span>
                  {selectedApp
                    ? isAr
                      ? 'تحديث التطبيق'
                      : 'Update App'
                    : isAr
                      ? 'إنشاء التطبيق'
                      : 'Build App'}
                </span>
              </button>

              {(selectedApp || workingApp) && (
                <button
                  type="button"
                  disabled={busyMode !== null}
                  onClick={() => runGeneration('repair')}
                  className="flex-1 sm:flex-none h-8 px-3 rounded-xl text-[11px] font-semibold bg-amber-500/15 hover:bg-amber-500/25 disabled:opacity-60 text-amber-800 dark:text-amber-300 flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  {busyMode === 'repair' ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Wrench className="w-3.5 h-3.5" />
                  )}
                  <span>{isAr ? 'إصلاح ذكي' : 'AI Repair'}</span>
                </button>
              )}
            </div>
          </div>

          {/* Starter Chips when creating */}
          {!selectedApp && (
            <div className="flex flex-wrap gap-1.5">
              {STARTER_PROMPTS.map((item) => (
                <button
                  key={item.en}
                  type="button"
                  onClick={() => {
                    const text = isAr ? item.promptAr : item.promptEn;
                    setPrompt(text);
                  }}
                  className="px-2.5 py-1 rounded-full text-[10px] font-medium bg-slate-200/70 dark:bg-white/8 hover:bg-indigo-500/15 hover:text-indigo-700 dark:hover:text-indigo-300 text-slate-700 dark:text-slate-300 transition-colors cursor-pointer"
                >
                  {isAr ? item.ar : item.en}
                </button>
              ))}
            </div>
          )}

          {statusMessage && (
            <div
              className={`px-3 py-1.5 rounded-lg text-[11px] flex items-center gap-2 ${
                statusMessage.type === 'ok'
                  ? 'bg-emerald-500/12 text-emerald-800 dark:text-emerald-200'
                  : 'bg-rose-500/12 text-rose-800 dark:text-rose-200'
              }`}
            >
              {statusMessage.type === 'ok' ? (
                <CheckCircle2 className="w-3.5 h-3.5 shrink-0 text-emerald-500" />
              ) : (
                <AlertTriangle className="w-3.5 h-3.5 shrink-0 text-rose-500" />
              )}
              <span className="truncate">{statusMessage.text}</span>
            </div>
          )}
        </div>

        {/* Workspace Body */}
        {!workingApp ? (
          <div className="flex-1 flex flex-col items-center justify-center p-8 text-center gap-3">
            <div className="w-16 h-16 rounded-[22px] bg-gradient-to-br from-indigo-500/20 via-sky-500/15 to-violet-500/20 border border-indigo-500/25 flex items-center justify-center text-indigo-600 dark:text-indigo-300">
              <Hammer className="w-8 h-8" />
            </div>
            <h3 className="text-sm font-bold">
              {isAr ? 'اصنع تطبيقات My-os خاصة بك في ثوانٍ' : 'Build Custom My-os Apps in Seconds'}
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md leading-relaxed">
              {isAr
                ? 'اختر فكرة جاهزة من الأعلى أو اكتب وصفك، ثم عاين التطبيق، افحص سلامته، ثبّته على الشاشة الرئيسية، وحدّثه أو أصلحه في أي وقت مع حفظ بياناتك.'
                : 'Pick a starter idea or write a prompt, preview the app safely, validate it, install it to your Home Screen, and update or repair it anytime without losing data.'}
            </p>
          </div>
        ) : (
          <div className="flex-1 min-h-0 flex flex-col">
            {/* App Toolbar + Tabs */}
            <div className="px-3 py-2 border-b border-slate-200 dark:border-white/10 bg-white/60 dark:bg-slate-900/40 flex flex-wrap items-center justify-between gap-2 shrink-0">
              <div className="flex items-center gap-2 min-w-0">
                <CustomAppIcon icon={workingApp.icon} color={workingApp.color} size="sm" />
                <div className="min-w-0">
                  <div className="text-xs font-bold truncate flex items-center gap-1.5">
                    <span className="truncate">
                      {getCustomAppDisplayName(workingApp, os.settings.language)}
                    </span>
                    {draft && (
                      <span className="px-1.5 py-0.5 rounded-full text-[9px] font-semibold bg-amber-500/15 text-amber-700 dark:text-amber-300">
                        {isAr ? 'مسودة غير محفوظة' : 'Unsaved draft'}
                      </span>
                    )}
                  </div>
                  <div className="text-[10px] text-slate-500 dark:text-slate-400 truncate max-w-[260px]">
                    {getCustomAppDisplayDescription(workingApp, os.settings.language)}
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                {draft && (
                  <button
                    type="button"
                    onClick={handleInstallOrSave}
                    className="h-7 px-3 rounded-full text-[11px] font-semibold bg-emerald-600 hover:bg-emerald-500 text-white flex items-center gap-1 cursor-pointer"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>
                      {selectedApp
                        ? isAr
                          ? 'حفظ الإصدار الجديد'
                          : 'Save New Version'
                        : isAr
                          ? 'حفظ وتثبيت'
                          : 'Install & Save'}
                    </span>
                  </button>
                )}

                {selectedApp && !draft && (
                  <>
                    <button
                      type="button"
                      onClick={() => os.openApp('customapp', { customAppId: selectedApp.id }, true)}
                      className="h-7 px-2.5 rounded-full text-[11px] font-medium bg-indigo-500/15 hover:bg-indigo-500/25 text-indigo-700 dark:text-indigo-300 flex items-center gap-1 cursor-pointer"
                    >
                      <ExternalLink className="w-3 h-3" />
                      <span>{isAr ? 'فتح كنافذة' : 'Launch'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => customApps.togglePinOnDesktop(selectedApp.id)}
                      title={isAr ? 'تثبيت على الرئيسية' : 'Pin to Home Screen'}
                      className="h-7 w-7 rounded-full flex items-center justify-center hover:bg-slate-200 dark:hover:bg-white/10 text-slate-600 dark:text-slate-300 cursor-pointer"
                    >
                      {selectedApp.pinnedOnDesktop ? (
                        <PinOff className="w-3.5 h-3.5" />
                      ) : (
                        <Pin className="w-3.5 h-3.5" />
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleExport(selectedApp.id)}
                      title={isAr ? 'تصدير .myosapp.json' : 'Export .myosapp.json'}
                      className="h-7 w-7 rounded-full flex items-center justify-center hover:bg-slate-200 dark:hover:bg-white/10 text-slate-600 dark:text-slate-300 cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5" />
                    </button>
                    {confirmDeleteId === selectedApp.id ? (
                      <button
                        type="button"
                        onClick={() => {
                          customApps.deleteApp(selectedApp.id);
                          setSelectedId(null);
                          setConfirmDeleteId(null);
                        }}
                        className="h-7 px-2.5 rounded-full text-[10px] font-semibold bg-rose-600 text-white cursor-pointer"
                      >
                        {isAr ? 'تأكيد الحذف' : 'Confirm'}
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(selectedApp.id)}
                        title={isAr ? 'حذف التطبيق' : 'Delete App'}
                        className="h-7 w-7 rounded-full flex items-center justify-center hover:bg-rose-500/15 text-rose-500 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </>
                )}
              </div>
            </div>

            {/* Sub-tabs */}
            <div className="px-3 border-b border-slate-200 dark:border-white/10 bg-white/40 dark:bg-slate-900/25 flex items-center gap-1 overflow-x-auto shrink-0">
              {(
                [
                  { id: 'preview', ar: 'معاينة حية', en: 'Preview', Icon: Eye },
                  {
                    id: 'health',
                    ar: `الفحص (${health?.issues.length ?? 0})`,
                    en: `Health (${health?.issues.length ?? 0})`,
                    Icon: ShieldCheck,
                  },
                  { id: 'code', ar: 'الكود المصدري', en: 'Code', Icon: Code2 },
                  {
                    id: 'versions',
                    ar: `الإصدارات (${selectedApp?.versions.length ?? 1})`,
                    en: `Versions (${selectedApp?.versions.length ?? 1})`,
                    Icon: History,
                  },
                  { id: 'permissions', ar: 'الصلاحيات', en: 'Permissions', Icon: Wrench },
                ] as const
              ).map(({ id, ar, en, Icon }) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setActiveTab(id)}
                  className={`px-3 py-2 text-[11px] font-medium flex items-center gap-1.5 border-b-2 transition-colors whitespace-nowrap cursor-pointer ${
                    activeTab === id
                      ? 'border-indigo-500 text-indigo-700 dark:text-indigo-300'
                      : 'border-transparent text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{isAr ? ar : en}</span>
                </button>
              ))}
            </div>

            {/* Runtime error inline banner in studio */}
            {effectiveError && (
              <div className="px-3 py-2 bg-rose-500/12 border-b border-rose-500/25 flex items-center justify-between gap-2 text-[11px] text-rose-800 dark:text-rose-200 shrink-0">
                <div className="flex items-center gap-2 min-w-0">
                  <AlertTriangle className="w-3.5 h-3.5 text-rose-500 shrink-0" />
                  <span className="truncate font-mono">{effectiveError}</span>
                </div>
                <button
                  type="button"
                  disabled={busyMode !== null}
                  onClick={() => runGeneration('repair')}
                  className="h-6 px-2.5 rounded-full text-[10px] font-semibold bg-rose-600 hover:bg-rose-500 text-white shrink-0 cursor-pointer"
                >
                  {isAr ? 'إصلاح ذاتي بالذكاء' : 'Auto-Repair'}
                </button>
              </div>
            )}

            {/* Active Tab Body */}
            <div className="flex-1 min-h-0 relative overflow-hidden">
              {activeTab === 'preview' && (
                <div className="w-full h-full relative">
                  <button
                    type="button"
                    onClick={() => {
                      setPreviewError(null);
                      setPreviewReloadKey((k) => k + 1);
                    }}
                    title={isAr ? 'إعادة تحميل المعاينة' : 'Reload preview'}
                    className="absolute top-2 end-2 z-10 w-7 h-7 rounded-full bg-slate-900/60 hover:bg-slate-900/80 text-white flex items-center justify-center backdrop-blur-md cursor-pointer"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                  </button>
                  <CustomAppRunner
                    app={workingApp}
                    previewMode={Boolean(draft)}
                    reloadKey={previewReloadKey}
                    onRuntimeError={(msg) => setPreviewError(msg)}
                  />
                </div>
              )}

              {activeTab === 'health' && health && (
                <div className="h-full overflow-y-auto p-4 space-y-3">
                  <div
                    className={`p-3.5 rounded-2xl border flex items-center justify-between gap-3 ${
                      health.ok && !effectiveError
                        ? 'bg-emerald-500/10 border-emerald-500/25'
                        : 'bg-amber-500/10 border-amber-500/25'
                    }`}
                  >
                    <div className="flex items-center gap-2.5">
                      {health.ok && !effectiveError ? (
                        <CheckCircle2 className="w-5 h-5 text-emerald-500" />
                      ) : (
                        <AlertTriangle className="w-5 h-5 text-amber-500" />
                      )}
                      <div>
                        <div className="text-xs font-bold">
                          {health.ok && !effectiveError
                            ? isAr
                              ? 'فحص التطبيق سليم وآمن للعمل'
                              : 'App passes all safety & structure checks'
                            : isAr
                              ? 'تم رصد ملاحظات تستدعي المراجعة أو الإصلاح'
                              : 'Issues detected that can be auto-repaired'}
                        </div>
                        <div className="text-[11px] text-slate-600 dark:text-slate-400">
                          {isAr
                            ? 'يعمل التطبيق داخل بيئة تشغيل معزولة بدون وصول مباشر لملفات أو مفاتيح النظام.'
                            : 'Runs inside an isolated container without direct access to host files or secrets.'}
                        </div>
                      </div>
                    </div>

                    {(!health.ok || effectiveError) && (
                      <button
                        type="button"
                        disabled={busyMode !== null}
                        onClick={() => runGeneration('repair')}
                        className="px-3 py-1.5 rounded-full text-[11px] font-semibold bg-amber-600 hover:bg-amber-500 text-white cursor-pointer shrink-0"
                      >
                        {isAr ? 'إصلاح الآن' : 'Repair Now'}
                      </button>
                    )}
                  </div>

                  {health.issues.length === 0 ? (
                    <div className="p-4 text-center text-xs text-slate-500">
                      {isAr ? 'لا توجد تحذيرات في الكود.' : 'Zero static code warnings.'}
                    </div>
                  ) : (
                    <div className="space-y-2">
                      {health.issues.map((issue, idx) => (
                        <div
                          key={idx}
                          className="p-3 rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-slate-900 flex items-start gap-2.5 text-xs"
                        >
                          <AlertTriangle
                            className={`w-4 h-4 shrink-0 mt-0.5 ${
                              issue.level === 'error' ? 'text-rose-500' : 'text-amber-500'
                            }`}
                          />
                          <span>{isAr ? issue.messageAr : issue.messageEn}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {activeTab === 'code' && (
                <div className="h-full overflow-auto bg-slate-950 text-slate-100 p-4 font-mono text-[11px] leading-relaxed" dir="ltr">
                  <pre className="whitespace-pre-wrap break-words">{workingApp.html}</pre>
                </div>
              )}

              {activeTab === 'versions' && (
                <div className="h-full overflow-y-auto p-4 space-y-2">
                  {!selectedApp ? (
                    <div className="text-xs text-slate-500 text-center py-6">
                      {isAr
                        ? 'ثبّت التطبيق أولاً لبدء حفظ سجل الإصدارات وإمكانية التراجع.'
                        : 'Install the app first to track versions and roll back.'}
                    </div>
                  ) : (
                    selectedApp.versions
                      .slice()
                      .reverse()
                      .map((ver) => (
                        <div
                          key={ver.version}
                          className="p-3 rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-slate-900 flex items-center justify-between gap-3"
                        >
                          <div className="min-w-0">
                            <div className="text-xs font-bold flex items-center gap-2">
                              <span>v{ver.version}</span>
                              <span className="text-[10px] font-mono text-indigo-500">{ver.model}</span>
                            </div>
                            <div className="text-[11px] text-slate-600 dark:text-slate-400 truncate">
                              {ver.changelog || (isAr ? 'تحديث' : 'Update')}
                            </div>
                            <div className="text-[10px] text-slate-400">
                              {new Date(ver.createdAt).toLocaleString()}
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => {
                              customApps.rollbackAppVersion(selectedApp.id, ver.version);
                              setDraft(null);
                              setPreviewError(null);
                              setPreviewReloadKey((k) => k + 1);
                              setStatusMessage({
                                type: 'ok',
                                text: isAr
                                  ? `تم التراجع إلى الإصدار v${ver.version} مع الحفاظ على البيانات.`
                                  : `Rolled back to v${ver.version} with data preserved.`,
                              });
                            }}
                            className="px-3 py-1.5 rounded-full text-[11px] font-semibold bg-slate-200/80 dark:bg-white/10 hover:bg-indigo-500/20 text-slate-800 dark:text-slate-200 flex items-center gap-1 cursor-pointer shrink-0"
                          >
                            <RotateCcw className="w-3 h-3" />
                            <span>{isAr ? 'استعادة' : 'Restore'}</span>
                          </button>
                        </div>
                      ))
                  )}
                </div>
              )}

              {activeTab === 'permissions' && (
                <div className="h-full overflow-y-auto p-4 space-y-2.5">
                  <div className="text-[11px] text-slate-600 dark:text-slate-400 mb-2">
                    {isAr
                      ? 'تحكم بدقة في الصلاحيات التي يمكن لهذا التطبيق استخدامها عبر واجهة window.myos:'
                      : 'Control exactly what this app can access via the window.myos bridge:'}
                  </div>
                  {ALL_CUSTOM_APP_PERMISSIONS.map((perm) => {
                    const enabled = workingApp.permissions.includes(perm);
                    const meta = PERM_LABELS[perm];
                    return (
                      <button
                        key={perm}
                        type="button"
                        onClick={() => togglePermission(perm)}
                        className={`w-full p-3 rounded-xl border text-start flex items-center justify-between gap-3 transition-colors cursor-pointer ${
                          enabled
                            ? 'bg-emerald-500/10 border-emerald-500/30'
                            : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-white/10'
                        }`}
                      >
                        <div>
                          <div className="text-xs font-bold">{isAr ? meta.ar : meta.en}</div>
                          <div className="text-[11px] text-slate-500 dark:text-slate-400">
                            {isAr ? meta.descAr : meta.descEn}
                          </div>
                        </div>
                        <span
                          className={`px-2.5 py-1 rounded-full text-[10px] font-semibold shrink-0 ${
                            enabled
                              ? 'bg-emerald-600 text-white'
                              : 'bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-200'
                          }`}
                        >
                          {enabled ? (isAr ? 'مسموح' : 'Allowed') : isAr ? 'موقوف' : 'Blocked'}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
