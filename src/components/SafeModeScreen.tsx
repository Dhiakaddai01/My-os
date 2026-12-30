import React, { useState } from 'react';
import { CheckCircle2, History, Play, RotateCcw, ShieldAlert, Stethoscope, Trash2 } from 'lucide-react';
import { useOS } from '../context/OSContext';
import { useWin11 } from '../context/Win11Context';

interface SafeModeScreenProps {
  onExit: () => void;
}

export const SafeModeScreen: React.FC<SafeModeScreenProps> = ({ onExit }) => {
  const os = useOS();
  const win11 = useWin11();
  const isAr = os.settings.language === 'ar';
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const label = (ar: string, en: string) => (isAr ? ar : en);

  const handleDisableStartup = () => {
    win11.updateWin11({ startupAppIds: [] });
    setStatusMsg(label('تم تعطيل جميع تطبيقات بدء التشغيل.', 'All startup apps disabled.'));
  };

  const handleSafeLayout = () => {
    os.safeResetLayout();
    setStatusMsg(label('تمت إعادة ضبط تخطيط النوافذ مع حفظ جميع ملفاتك.', 'Window layout reset safely; all files preserved.'));
  };

  const handleRestoreLatest = async () => {
    const latest = os.snapshots[0];
    if (!latest) {
      setStatusMsg(label('لا توجد نقاط استعادة متاحة.', 'No restore points available.'));
      return;
    }
    await os.restoreSnapshotById(latest.id);
    setStatusMsg(label(`تمت الاستعادة من: ${latest.label}`, `Restored snapshot: ${latest.label}`));
  };

  return (
    <div className="fixed inset-0 z-[300] bg-slate-950/96 text-slate-100 flex items-center justify-center p-4 overflow-y-auto">
      <div className="w-full max-w-xl rounded-2xl border border-amber-500/30 bg-slate-900 p-6 space-y-5 shadow-2xl">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-amber-500/15 text-amber-400 flex items-center justify-center shrink-0">
              <ShieldAlert className="w-6 h-6" />
            </div>
            <div>
              <h1 className="text-base font-semibold">
                {label('الوضع الآمن وبيئة الاسترداد — Safe Mode', 'My-os Safe Mode & Recovery')}
              </h1>
              <p className="text-xs text-slate-400">
                {label(
                  'أدوات تشخيص واستعادة فورية قبل الإقلاع الكامل لسطح المكتب.',
                  'Diagnostic and recovery controls before resuming normal desktop.'
                )}
              </p>
            </div>
          </div>
          <span className="text-[10px] font-mono-tabular px-2 py-1 rounded bg-amber-500/15 text-amber-300">
            SAFE
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
          <button
            type="button"
            onClick={handleSafeLayout}
            className="p-3.5 rounded-xl border border-slate-800 hover:border-sky-500/50 bg-slate-950/60 text-start space-y-1 cursor-pointer"
          >
            <div className="flex items-center gap-2 font-semibold text-sky-300">
              <RotateCcw className="w-4 h-4" />
              <span>{label('إصلاح تخطيط النوافذ', 'Reset Window Layout')}</span>
            </div>
            <p className="text-[11px] text-slate-400">
              {label('يعيد النوافذ لوضع سليم دون حذف أي ملف.', 'Safely repositions windows without deleting data.')}
            </p>
          </button>

          <button
            type="button"
            onClick={handleDisableStartup}
            className="p-3.5 rounded-xl border border-slate-800 hover:border-amber-500/50 bg-slate-950/60 text-start space-y-1 cursor-pointer"
          >
            <div className="flex items-center gap-2 font-semibold text-amber-300">
              <Trash2 className="w-4 h-4" />
              <span>{label('إيقاف تطبيقات بدء التشغيل', 'Disable Startup Apps')}</span>
            </div>
            <p className="text-[11px] text-slate-400">
              {label(`المفعّل حالياً: ${win11.startupAppIds.length}`, `Currently enabled: ${win11.startupAppIds.length}`)}
            </p>
          </button>

          <button
            type="button"
            onClick={() => void handleRestoreLatest()}
            className="p-3.5 rounded-xl border border-slate-800 hover:border-emerald-500/50 bg-slate-950/60 text-start space-y-1 cursor-pointer"
          >
            <div className="flex items-center gap-2 font-semibold text-emerald-300">
              <History className="w-4 h-4" />
              <span>{label('استعادة آخر نقطة سليمة', 'Restore Latest Snapshot')}</span>
            </div>
            <p className="text-[11px] text-slate-400">
              {os.snapshots[0]?.label || label('لا توجد نقاط محفوظة', 'No snapshots yet')}
            </p>
          </button>

          <button
            type="button"
            onClick={() => {
              onExit();
              os.openApp('doctor');
            }}
            className="p-3.5 rounded-xl border border-slate-800 hover:border-teal-500/50 bg-slate-950/60 text-start space-y-1 cursor-pointer"
          >
            <div className="flex items-center gap-2 font-semibold text-teal-300">
              <Stethoscope className="w-4 h-4" />
              <span>{label('تشغيل طبيب النظام', 'Launch System Doctor')}</span>
            </div>
            <p className="text-[11px] text-slate-400">
              {label('فحص شامل وإصلاح ذكي عبر gemini-3.5-flash-lite.', 'Deep integrity scan powered by gemini-3.5-flash-lite.')}
            </p>
          </button>
        </div>

        {statusMsg && (
          <div className="px-3 py-2 rounded-lg bg-emerald-500/15 border border-emerald-500/30 text-emerald-200 text-xs flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{statusMsg}</span>
          </div>
        )}

        <div className="flex items-center justify-between pt-2 border-t border-slate-800">
          <span className="text-[11px] text-slate-500 font-mono-tabular">
            MyKernel 6.12 · {os.files.length} files · {os.windows.length} windows
          </span>
          <button
            type="button"
            onClick={onExit}
            className="h-9 px-4 rounded-lg bg-blue-600 hover:bg-blue-700 text-xs font-semibold text-white inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Play className="w-3.5 h-3.5" />
            <span>{label('متابعة الإقلاع العادي', 'Exit Safe Mode')}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
