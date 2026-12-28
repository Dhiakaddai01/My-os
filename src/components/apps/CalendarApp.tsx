import React, { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, Plus, Trash2 } from 'lucide-react';
import { useOS } from '../../context/OSContext';
import { useStrings } from '../../i18n';

function toIso(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export const CalendarApp: React.FC<{ windowId?: string }> = () => {
  const { settings, events, addEvent, deleteEvent } = useOS();
  const s = useStrings(settings.language);
  const isRtl = settings.language === 'ar';

  const todayStr = useMemo(() => toIso(new Date()), []);
  const [viewDate, setViewDate] = useState(() => {
    const d = new Date();
    return new Date(d.getFullYear(), d.getMonth(), 1);
  });
  const [selectedDate, setSelectedDate] = useState(todayStr);
  const [title, setTitle] = useState('');
  const [time, setTime] = useState('10:00');
  const [notes, setNotes] = useState('');

  const year = viewDate.getFullYear();
  const month = viewDate.getMonth();

  const days = useMemo(() => {
    const firstDay = new Date(year, month, 1).getDay();
    const totalDays = new Date(year, month + 1, 0).getDate();
    const cells: Array<{ iso: string; day: number } | null> = [];
    for (let i = 0; i < firstDay; i++) cells.push(null);
    for (let d = 1; d <= totalDays; d++) {
      cells.push({ iso: toIso(new Date(year, month, d)), day: d });
    }
    return cells;
  }, [year, month]);

  const eventsByDate = useMemo(() => {
    const map = new Map<string, number>();
    for (const ev of events) {
      map.set(ev.date, (map.get(ev.date) ?? 0) + 1);
    }
    return map;
  }, [events]);

  const selectedEvents = useMemo(() => {
    return events
      .filter((ev) => ev.date === selectedDate)
      .sort((a, b) => a.time.localeCompare(b.time));
  }, [events, selectedDate]);

  const handleAddEvent = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    addEvent(title, selectedDate, time, notes);
    setTitle('');
    setNotes('');
  };

  const PrevIcon = isRtl ? ChevronRight : ChevronLeft;
  const NextIcon = isRtl ? ChevronLeft : ChevronRight;

  return (
    <div className="flex flex-col md:flex-row flex-1 min-h-0 overflow-hidden">
      {/* Month Grid */}
      <div className="flex-1 p-4 flex flex-col min-w-0 overflow-y-auto os-scroll">
        <div className="flex items-center justify-between gap-2 mb-4">
          <h3 className="text-base font-semibold text-slate-900 dark:text-white tabular-nums">
            {s.months[month]} {year}
          </h3>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => setViewDate(new Date(year, month - 1, 1))}
              className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              aria-label="Previous month"
            >
              <PrevIcon className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => {
                const now = new Date();
                setViewDate(new Date(now.getFullYear(), now.getMonth(), 1));
                setSelectedDate(todayStr);
              }}
              className="px-2.5 py-1 rounded-lg text-xs font-medium border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              {s.today}
            </button>
            <button
              type="button"
              onClick={() => setViewDate(new Date(year, month + 1, 1))}
              className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              aria-label="Next month"
            >
              <NextIcon className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="grid grid-cols-7 gap-1 text-center text-xs text-slate-500 dark:text-slate-400 mb-2">
          {s.weekdaysShort.map((d) => (
            <div key={d} className="py-1 font-medium">
              {d}
            </div>
          ))}
        </div>

        <div className="grid grid-cols-7 gap-1.5 flex-1">
          {days.map((cell, idx) => {
            if (!cell) return <div key={`empty-${idx}`} />;
            const isSelected = cell.iso === selectedDate;
            const isToday = cell.iso === todayStr;
            const count = eventsByDate.get(cell.iso) ?? 0;

            return (
              <button
                key={cell.iso}
                type="button"
                onClick={() => setSelectedDate(cell.iso)}
                className={`relative min-h-[48px] rounded-xl flex flex-col items-center justify-center gap-1 transition-colors cursor-pointer tabular-nums text-sm ${
                  isSelected
                    ? 'text-white font-semibold'
                    : isToday
                      ? 'bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-white font-semibold border border-slate-300 dark:border-slate-600'
                      : 'hover:bg-slate-100 dark:hover:bg-slate-800/70 text-slate-800 dark:text-slate-200'
                }`}
                style={isSelected ? { backgroundColor: 'var(--os-accent)' } : undefined}
              >
                <span>{cell.day}</span>
                {count > 0 && (
                  <span
                    className={`w-1.5 h-1.5 rounded-full ${
                      isSelected ? 'bg-white' : 'bg-blue-500 dark:bg-blue-400'
                    }`}
                  />
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Selected Day Schedule */}
      <aside className="w-full md:w-72 shrink-0 border-t md:border-t-0 md:border-s border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/40 flex flex-col max-h-64 md:max-h-none">
        <div className="p-4 border-b border-slate-200 dark:border-slate-800">
          <p className="text-xs text-slate-500 dark:text-slate-400">{s.eventsFor}</p>
          <p className="text-sm font-semibold text-slate-900 dark:text-white font-mono-tabular mt-0.5">
            {selectedDate}
          </p>
        </div>

        <div className="flex-1 overflow-y-auto os-scroll p-3 space-y-2">
          {selectedEvents.length === 0 ? (
            <p className="text-xs text-slate-500 dark:text-slate-400 text-center py-6">
              {s.noEvents}
            </p>
          ) : (
            selectedEvents.map((ev) => (
              <div
                key={ev.id}
                className="p-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex items-start justify-between gap-2"
              >
                <div className="min-w-0">
                  <div className="text-xs font-mono-tabular text-slate-500 dark:text-slate-400">
                    {ev.time}
                  </div>
                  <div className="text-sm font-medium text-slate-900 dark:text-slate-100 mt-0.5">
                    {ev.title}
                  </div>
                  {ev.notes && (
                    <div className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                      {ev.notes}
                    </div>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => deleteEvent(ev.id)}
                  title={s.delete}
                  className="p-1 rounded-md text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 cursor-pointer shrink-0"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))
          )}
        </div>

        <form onSubmit={handleAddEvent} className="p-3 border-t border-slate-200 dark:border-slate-800 space-y-2">
          <div className="flex gap-1.5">
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={s.eventTitlePlaceholder}
              className="flex-1 min-w-0 h-8 px-2.5 rounded-lg text-xs bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 outline-none focus:border-blue-500"
            />
            <input
              type="time"
              value={time}
              onChange={(e) => setTime(e.target.value)}
              className="w-24 h-8 px-2 rounded-lg text-xs bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 outline-none font-mono-tabular"
            />
          </div>
          <input
            type="text"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder={s.eventNotesPlaceholder}
            className="w-full h-8 px-2.5 rounded-lg text-xs bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 outline-none focus:border-blue-500"
          />
          <button
            type="submit"
            className="w-full h-8 rounded-lg flex items-center justify-center gap-1.5 text-xs font-medium text-white cursor-pointer"
            style={{ backgroundColor: 'var(--os-accent)' }}
          >
            <Plus className="w-3.5 h-3.5" />
            <span>{s.addEvent}</span>
          </button>
        </form>
      </aside>
    </div>
  );
};
