import React, { useMemo, useState } from 'react';
import { Bell, CheckCheck, ChevronLeft, ChevronRight, Trash2 } from 'lucide-react';
import { useOS } from '../context/OSContext';
import { useStrings } from '../i18n';

export const CalendarFlyout: React.FC = () => {
  const {
    settings,
    events,
    notifications,
    markAllNotificationsRead,
    clearNotifications,
    calendarFlyoutOpen,
    setCalendarFlyoutOpen,
    openApp,
  } = useOS();
  const s = useStrings(settings.language);
  const isRtl = settings.language === 'ar';

  const [viewDate, setViewDate] = useState(() => {
    const d = new Date();
    return new Date(d.getFullYear(), d.getMonth(), 1);
  });

  const todayIso = useMemo(() => new Date().toISOString().slice(0, 10), []);
  const year = viewDate.getFullYear();
  const month = viewDate.getMonth();

  const days = useMemo(() => {
    const firstDay = new Date(year, month, 1).getDay();
    const total = new Date(year, month + 1, 0).getDate();
    const list: Array<{ day: number; iso: string } | null> = [];
    for (let i = 0; i < firstDay; i++) list.push(null);
    for (let d = 1; d <= total; d++) {
      const mStr = String(month + 1).padStart(2, '0');
      const dStr = String(d).padStart(2, '0');
      list.push({ day: d, iso: `${year}-${mStr}-${dStr}` });
    }
    return list;
  }, [year, month]);

  const eventDates = useMemo(() => new Set(events.map((e) => e.date)), [events]);

  if (!calendarFlyoutOpen) return null;

  const PrevIcon = isRtl ? ChevronRight : ChevronLeft;
  const NextIcon = isRtl ? ChevronLeft : ChevronRight;

  return (
    <div className="fixed inset-0 z-[70]" onClick={() => setCalendarFlyoutOpen(false)}>
      <aside
        onClick={(e) => e.stopPropagation()}
        className="animate-flyout-down fixed top-12 inset-x-3 sm:inset-x-auto sm:end-3 sm:w-[340px] max-h-[calc(100dvh-120px)] overflow-y-auto os-scroll flex flex-col gap-2.5 text-slate-900 dark:text-slate-100"
      >
        {/* Notifications Card */}
        <div className="rounded-2xl win-mica border border-slate-900/12 dark:border-white/12 shadow-2xl overflow-hidden flex flex-col max-h-56">
          <div className="px-4 py-2.5 border-b border-slate-900/8 dark:border-white/8 flex items-center justify-between">
            <span className="flex items-center gap-1.5 text-xs font-semibold">
              <Bell className="w-3.5 h-3.5" />
              <span>{s.notifications}</span>
            </span>
            {notifications.length > 0 && (
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={markAllNotificationsRead}
                  title={s.markAllRead}
                  className="p-1 rounded hover:bg-slate-900/8 dark:hover:bg-white/10 cursor-pointer"
                >
                  <CheckCheck className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={clearNotifications}
                  title={s.clearNotifications}
                  className="p-1 rounded hover:bg-rose-500/15 hover:text-rose-500 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            )}
          </div>
          <div className="flex-1 overflow-y-auto os-scroll divide-y divide-slate-900/6 dark:divide-white/6">
            {notifications.length === 0 ? (
              <p className="p-4 text-center text-xs text-slate-500 dark:text-slate-400">
                {s.noNotifications}
              </p>
            ) : (
              notifications.slice(0, 12).map((n) => (
                <div key={n.id} className={`px-4 py-2.5 text-xs ${n.read ? 'opacity-65' : ''}`}>
                  <div className="font-medium truncate">{n.title}</div>
                  {n.body && (
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 truncate">
                      {n.body}
                    </div>
                  )}
                </div>
              ))
            )}
          </div>
        </div>

        {/* Mini Calendar Card */}
        <div className="rounded-2xl win-mica border border-slate-900/12 dark:border-white/12 shadow-2xl p-4">
          <div className="flex items-center justify-between mb-3">
            <button
              type="button"
              onClick={() => {
                openApp('calendar');
                setCalendarFlyoutOpen(false);
              }}
              className="text-xs font-semibold hover:text-blue-600 dark:hover:text-blue-400 cursor-pointer tabular-nums"
            >
              {s.months[month]} {year}
            </button>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => setViewDate(new Date(year, month - 1, 1))}
                className="p-1 rounded hover:bg-slate-900/8 dark:hover:bg-white/10 cursor-pointer"
              >
                <PrevIcon className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setViewDate(new Date(year, month + 1, 1))}
                className="p-1 rounded hover:bg-slate-900/8 dark:hover:bg-white/10 cursor-pointer"
              >
                <NextIcon className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-7 gap-1 text-center text-[10px] text-slate-500 dark:text-slate-400 mb-1">
            {s.weekdaysShort.map((d) => (
              <div key={d}>{d}</div>
            ))}
          </div>
          <div className="grid grid-cols-7 gap-1 text-center text-xs tabular-nums">
            {days.map((c, idx) => {
              if (!c) return <div key={`e-${idx}`} />;
              const isToday = c.iso === todayIso;
              const hasEvent = eventDates.has(c.iso);
              return (
                <button
                  key={c.iso}
                  type="button"
                  onClick={() => {
                    openApp('calendar');
                    setCalendarFlyoutOpen(false);
                  }}
                  className={`relative h-8 rounded-full flex items-center justify-center cursor-pointer transition-colors ${
                    isToday
                      ? 'text-white font-semibold'
                      : 'hover:bg-slate-900/8 dark:hover:bg-white/10'
                  }`}
                  style={isToday ? { backgroundColor: 'var(--os-accent)' } : undefined}
                >
                  <span>{c.day}</span>
                  {hasEvent && !isToday && (
                    <span className="absolute bottom-1 w-1 h-1 rounded-full bg-blue-500" />
                  )}
                </button>
              );
            })}
          </div>
        </div>
      </aside>
    </div>
  );
};
