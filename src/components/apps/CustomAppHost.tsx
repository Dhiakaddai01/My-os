import React, { useState } from 'react';
import { AlertTriangle, Hammer, Loader2, RefreshCw, ShieldCheck, Wrench } from 'lucide-react';
import { useOS } from '../../context/OSContext';
import { useAI } from '../../context/AIContext';
import { useCustomApps } from '../../context/CustomAppsContext';
import { buildOrRepairAppWithAI, estimateTokens } from '../../engine/aiKernel';
import { CustomAppRunner } from '../CustomAppRunner';
import { CustomAppIcon } from '../CustomAppIcon';
import { getCustomAppDisplayName } from '../../engine/customApps';

export const CustomAppHost: React.FC<{
  windowId: string;
  customAppId?: string;
}> = ({ customAppId }) => {
  const os = useOS();
  const ai = useAI();
  const customApps = useCustomApps();
  const isAr = os.settings.language === 'ar';

  const app = customApps.getAppById(customAppId);
  const [reloadKey, setReloadKey] = useState(0);
  const [liveError, setLiveError] = useState<string | null>(null);
  const [repairing, setRepairing] = useState(false);
  const [repairMessage, setRepairMessage] = useState<string | null>(null);

  if (!customApps.hydrated) {
    return (
      <div className="flex-1 flex items-center justify-center text-xs text-slate-500">
        <Loader2 className="w-4 h-4 animate-spin me-2" />
        {isAr ? 'جاري تحميل التطبيق...' : 'Loading app...'}
      </div>
    );
  }

  if (!app) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center gap-3 p-6 text-center bg-slate-50 dark:bg-slate-950">
        <div className="w-12 h-12 rounded-2xl bg-slate-200 dark:bg-slate-800 flex items-center justify-center text-slate-500">
          <Hammer className="w-6 h-6" />
        </div>
        <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">
          {isAr ? 'التطبيق غير متاح أو تم حذفه' : 'App not found or removed'}
        </div>
        <button
          type="button"
          onClick={() => os.openApp('factory')}
          className="px-4 py-2 rounded-full text-xs font-semibold bg-indigo-600 hover:bg-indigo-500 text-white cursor-pointer"
        >
          {isAr ? 'فتح مصنع التطبيقات' : 'Open App Factory'}
        </button>
      </div>
    );
  }

  const activeError = liveError || app.lastError || null;

  const handleAutoRepair = async () => {
    if (ai.config.localOnly) {
      setRepairMessage(
        isAr
          ? 'عطّل وضع «محلي فقط» من مركز التحكم لتشغيل الإصلاح الذكي.'
          : 'Disable Local-Only mode in Control Center to run AI repair.'
      );
      return;
    }
    if (!ai.status.configured) {
      setRepairMessage(
        isAr
          ? 'محرك gemini-3.5-flash-lite غير مهيّأ بعد. أضف GEMINI_API_KEY من إعدادات المنصة (Secrets).'
          : 'gemini-3.5-flash-lite is not configured yet. Set GEMINI_API_KEY in platform Secrets.'
      );
      return;
    }

    setRepairing(true);
    setRepairMessage(null);
    try {
      const result = await buildOrRepairAppWithAI({
        mode: 'repair',
        prompt: isAr
          ? 'أصلح الخطأ الموجود في التطبيق مع الحفاظ الكامل على التصميم والوظائف والبيانات المحفوظة.'
          : 'Fix the runtime error in this app while preserving its layout, features, and saved data.',
        currentHtml: app.html,
        errorLog: activeError || 'General repair requested by user.',
        language: os.settings.language,
      });

      customApps.installOrUpdateApp(
        {
          ...result.app,
          model: result.model,
        },
        {
          targetId: app.id,
          changelog: result.app.changelog || (isAr ? 'إصلاح تلقائي للخطأ' : 'Auto-repair runtime error'),
        }
      );

      ai.recordAuditAndUsage({
        model: result.model,
        endpoint: 'transform',
        contextSummary: `Auto-repair custom app: ${app.nameEn}`,
        actionsProposed: 0,
        actionsApproved: 0,
        approxTokens: estimateTokens(app.html + result.app.html),
        status: 'ok',
      });

      setLiveError(null);
      customApps.clearRuntimeError(app.id);
      setReloadKey((k) => k + 1);
      setRepairMessage(isAr ? 'تم إصلاح التطبيق وحفظ نسخة احتياطية من الإصدار السابق.' : 'App repaired and previous version saved.');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Repair failed';
      setRepairMessage(msg);
    } finally {
      setRepairing(false);
    }
  };

  return (
    <div className="flex-1 min-h-0 flex flex-col bg-slate-100 dark:bg-slate-950">
      {/* Compact isolated runtime status bar */}
      <div className="h-9 px-3 border-b border-slate-200/80 dark:border-white/10 bg-white/80 dark:bg-slate-900/80 backdrop-blur-md flex items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          <CustomAppIcon icon={app.icon} color={app.color} size="sm" />
          <span className="text-[11px] font-semibold truncate text-slate-800 dark:text-slate-100">
            {getCustomAppDisplayName(app, os.settings.language)}
          </span>
          <span className="hidden sm:inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full text-[10px] bg-emerald-500/12 text-emerald-700 dark:text-emerald-300">
            <ShieldCheck className="w-3 h-3" />
            {isAr ? 'بيئة معزولة' : 'Isolated'}
          </span>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={() => {
              setLiveError(null);
              customApps.clearRuntimeError(app.id);
              setReloadKey((k) => k + 1);
            }}
            className="h-6 px-2 rounded-full text-[10px] font-medium flex items-center gap-1 hover:bg-slate-200/80 dark:hover:bg-white/10 text-slate-700 dark:text-slate-200 cursor-pointer"
          >
            <RefreshCw className="w-3 h-3" />
            <span className="hidden sm:inline">{isAr ? 'إعادة تشغيل' : 'Reload'}</span>
          </button>
          <button
            type="button"
            onClick={() => os.openApp('factory', { initialPrompt: `edit:${app.id}` })}
            className="h-6 px-2.5 rounded-full text-[10px] font-medium flex items-center gap-1 bg-indigo-500/12 hover:bg-indigo-500/20 text-indigo-700 dark:text-indigo-300 cursor-pointer"
          >
            <Hammer className="w-3 h-3" />
            <span>{isAr ? 'المصنع' : 'Factory'}</span>
          </button>
        </div>
      </div>

      {/* Runtime error / auto-repair bar */}
      {(activeError || repairMessage) && (
        <div
          className={`px-3 py-2 border-b flex flex-wrap items-center justify-between gap-2 text-[11px] shrink-0 ${
            activeError
              ? 'bg-rose-500/10 border-rose-500/25 text-rose-800 dark:text-rose-200'
              : 'bg-emerald-500/10 border-emerald-500/25 text-emerald-800 dark:text-emerald-200'
          }`}
        >
          <div className="flex items-center gap-2 min-w-0 flex-1">
            {activeError ? (
              <AlertTriangle className="w-3.5 h-3.5 shrink-0 text-rose-500" />
            ) : (
              <ShieldCheck className="w-3.5 h-3.5 shrink-0 text-emerald-500" />
            )}
            <span className="truncate font-medium">
              {activeError || repairMessage}
            </span>
          </div>

          {activeError && (
            <button
              type="button"
              disabled={repairing}
              onClick={handleAutoRepair}
              className="h-6 px-2.5 rounded-full text-[10px] font-semibold bg-rose-600 hover:bg-rose-500 disabled:opacity-60 text-white flex items-center gap-1 cursor-pointer shrink-0"
            >
              {repairing ? (
                <Loader2 className="w-3 h-3 animate-spin" />
              ) : (
                <Wrench className="w-3 h-3" />
              )}
              <span>
                {isAr
                  ? 'إصلاح بالذكاء (gemini-3.5-flash-lite)'
                  : 'Repair with gemini-3.5-flash-lite'}
              </span>
            </button>
          )}
        </div>
      )}

      {/* Sandboxed app viewport */}
      <div className="flex-1 min-h-0 relative">
        <CustomAppRunner
          app={app}
          reloadKey={reloadKey}
          onRuntimeError={(msg) => setLiveError(msg)}
        />
      </div>
    </div>
  );
};
