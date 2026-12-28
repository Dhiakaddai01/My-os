import React, { useMemo } from 'react';
import { CalendarDays, CheckSquare } from 'lucide-react';
import { useOS } from '../context/OSContext';
import { useStrings } from '../i18n';

export const DesktopWidgets: React.FC = () => {
  const { settings, tasks, events, openApp } = useOS();
  const s = useStrings(settings.language);

  const today = useMemo(() => new Date().toISOString().slice(0, 10), []);
  const pendingTasks = useMemo(
    () => tasks.filter((t) => !t.completed).slice(0, 3),
    [tasks],
  );
  const nextEvent = useMemo(() => {
    return events
      .filter((e) => e.date >= today)
      .sort((a, b) => `${a.date} ${a.time}`.localeCompare(`${b.date} ${b.time}`))[0];
  }, [events, today]);

  if (!settings.showWidgets) return null;

  return (
    <div className="hidden lg:flex fixed top-14 end-5 z-10 w-64 flex-col gap-3 select-none">
      {/* Tasks Widget */}
      <button
        type="button"
        onClick={() => openApp('tasks')}
        className="w-full p-4 rounded-2xl bg-white/70 dark:bg-slate-950/60 backdrop-blur-xl border border-white/25 dark:border-white/10 text-start hover:bg-white/80 dark:hover:bg-slate-950/75 transition-colors cursor-pointer shadow-lg"
      >
        <div className="flex items-center justify-between text-xs font-semibold text-slate-800 dark:text-slate-200 mb-2.5">
          <span className="flex items-center gap-1.5">
            <CheckSquare className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
            <span>{s.widgetTodayTasks}</span>
          </span>
          <span className="font-mono-tabular text-slate-500 dark:text-slate-400">
            {tasks.filter((t) => !t.completed).length}
          </span>
        </div>
        {pendingTasks.length === 0 ? (
          <p className="text-xs text-slate-500 dark:text-slate-400">{s.noTasks}</p>
        ) : (
          <ul className="space-y-1.5 text-xs text-slate-700 dark:text-slate-300">
            {pendingTasks.map((t) => (
              <li key={t.id} className="truncate">
                · {t.title}
              </li>
            ))}
          </ul>
        )}
      </button>

      {/* Next Event Widget */}
      <button
        type="button"
        onClick={() => openApp('calendar')}
        className="w-full p-4 rounded-2xl bg-white/70 dark:bg-slate-950/60 backdrop-blur-xl border border-white/25 dark:border-white/10 text-start hover:bg-white/80 dark:hover:bg-slate-950/75 transition-colors cursor-pointer shadow-lg"
      >
        <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-800 dark:text-slate-200 mb-2">
          <CalendarDays className="w-3.5 h-3.5 text-rose-600 dark:text-rose-400" />
          <span>{s.widgetNextEvent}</span>
        </div>
        {nextEvent ? (
          <div>
            <div className="text-xs font-medium text-slate-900 dark:text-white truncate">
              {nextEvent.title}
            </div>
            <div className="text-[11px] font-mono-tabular text-slate-500 dark:text-slate-400 mt-1">
              {nextEvent.date} · {nextEvent.time}
            </div>
          </div>
        ) : (
          <p className="text-xs text-slate-500 dark:text-slate-400">{s.noEvents}</p>
        )}
      </button>
    </div>
  );
};
