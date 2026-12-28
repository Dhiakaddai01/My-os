import React, { useMemo } from 'react';
import { CalendarDays, CheckSquare, FileText, HardDrive, StickyNote } from 'lucide-react';
import { useOS } from '../context/OSContext';
import { perfMonitor } from '../engine/performance';
import { useStrings } from '../i18n';

export const WidgetsBoard: React.FC = () => {
  const {
    settings,
    updateSettings,
    tasks,
    events,
    files,
    recentFileIds,
    openApp,
    openFileWithDefaultApp,
    widgetsOpen,
    setWidgetsOpen,
    storageEngine,
  } = useOS();
  const s = useStrings(settings.language);

  const today = useMemo(() => new Date().toISOString().slice(0, 10), []);
  const pendingTasks = tasks.filter((t) => !t.completed).slice(0, 4);
  const nextEvent = useMemo(
    () =>
      events
        .filter((e) => e.date >= today)
        .sort((a, b) => `${a.date} ${a.time}`.localeCompare(`${b.date} ${b.time}`))[0],
    [events, today],
  );
  const recentFiles = recentFileIds
    .map((id) => files.find((f) => f.id === id && !f.trashedAt))
    .filter((f): f is NonNullable<typeof f> => Boolean(f))
    .slice(0, 3);
  const storage = perfMonitor.getStorageSummary();

  if (!widgetsOpen) return null;

  return (
    <div className="fixed inset-0 z-[70]" onClick={() => setWidgetsOpen(false)}>
      <aside
        onClick={(e) => e.stopPropagation()}
        className="animate-flyout-up fixed top-3 bottom-14 start-3 w-[360px] max-w-[calc(100vw-24px)] rounded-2xl win-mica border border-slate-900/12 dark:border-white/12 shadow-2xl p-4 overflow-y-auto os-scroll space-y-3 text-slate-900 dark:text-slate-100"
      >
        {/* Header Clock */}
        <div className="p-4 rounded-xl bg-white/75 dark:bg-slate-900/65 border border-slate-900/8 dark:border-white/8">
          <div className="text-2xl font-semibold font-mono-tabular">
            {new Date().toLocaleTimeString(
              settings.language === 'ar' ? 'ar-SA-u-nu-latn' : 'en-US',
              { hour: '2-digit', minute: '2-digit', hour12: false },
            )}
          </div>
          <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            {settings.userName} · {s.widgets}
          </div>
        </div>

        {/* Tasks Widget */}
        <div className="p-4 rounded-xl bg-white/75 dark:bg-slate-900/65 border border-slate-900/8 dark:border-white/8 space-y-2">
          <button
            type="button"
            onClick={() => {
              openApp('tasks');
              setWidgetsOpen(false);
            }}
            className="w-full flex items-center justify-between text-xs font-semibold cursor-pointer"
          >
            <span className="flex items-center gap-1.5">
              <CheckSquare className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
              <span>{s.widgetTodayTasks}</span>
            </span>
            <span className="font-mono-tabular text-slate-500">{pendingTasks.length}</span>
          </button>
          <div className="space-y-1.5 text-xs text-slate-600 dark:text-slate-300">
            {pendingTasks.length === 0 ? (
              <p className="text-slate-400">{s.noTasks}</p>
            ) : (
              pendingTasks.map((t) => (
                <div key={t.id} className="truncate">
                  · {t.title}
                </div>
              ))
            )}
          </div>
        </div>

        {/* Next Event */}
        <button
          type="button"
          onClick={() => {
            openApp('calendar');
            setWidgetsOpen(false);
          }}
          className="w-full p-4 rounded-xl bg-white/75 dark:bg-slate-900/65 border border-slate-900/8 dark:border-white/8 text-start cursor-pointer"
        >
          <div className="flex items-center gap-1.5 text-xs font-semibold mb-1.5">
            <CalendarDays className="w-3.5 h-3.5 text-rose-500" />
            <span>{s.widgetNextEvent}</span>
          </div>
          {nextEvent ? (
            <>
              <div className="text-sm font-medium truncate">{nextEvent.title}</div>
              <div className="text-[11px] font-mono-tabular text-slate-500 mt-0.5">
                {nextEvent.date} · {nextEvent.time}
              </div>
            </>
          ) : (
            <p className="text-xs text-slate-400">{s.noEvents}</p>
          )}
        </button>

        {/* Quick Sticky Note */}
        <div className="p-4 rounded-xl bg-amber-50/90 dark:bg-amber-950/35 border border-amber-200/70 dark:border-amber-800/40 space-y-2">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-amber-800 dark:text-amber-300">
            <StickyNote className="w-3.5 h-3.5" />
            <span>{s.widgetQuickNote}</span>
          </div>
          <textarea
            rows={3}
            value={settings.quickNote}
            onChange={(e) => updateSettings({ quickNote: e.target.value })}
            placeholder={s.widgetQuickNotePlaceholder}
            className="w-full bg-transparent text-xs outline-none resize-none text-slate-800 dark:text-slate-100 placeholder:text-amber-700/60 dark:placeholder:text-amber-300/40"
          />
        </div>

        {/* Recent Files */}
        {recentFiles.length > 0 && (
          <div className="p-4 rounded-xl bg-white/75 dark:bg-slate-900/65 border border-slate-900/8 dark:border-white/8 space-y-1.5">
            <div className="text-xs font-semibold mb-2">{s.recommended}</div>
            {recentFiles.map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => {
                  openFileWithDefaultApp(f);
                  setWidgetsOpen(false);
                }}
                className="w-full flex items-center gap-2 py-1 text-xs hover:text-blue-600 dark:hover:text-blue-400 cursor-pointer truncate"
              >
                <FileText className="w-3.5 h-3.5 shrink-0 text-slate-400" />
                <span className="truncate">{f.name}</span>
              </button>
            ))}
          </div>
        )}

        {/* Local Storage Summary */}
        <div className="p-3.5 rounded-xl bg-white/75 dark:bg-slate-900/65 border border-slate-900/8 dark:border-white/8 flex items-center justify-between text-xs">
          <span className="flex items-center gap-1.5 text-slate-600 dark:text-slate-300">
            <HardDrive className="w-3.5 h-3.5" />
            <span className="uppercase font-mono-tabular">{storageEngine}</span>
          </span>
          <span className="font-mono-tabular font-medium">
            {(storage.bytes / 1024).toFixed(1)} KB
          </span>
        </div>
      </aside>
    </div>
  );
};
