import React, { useEffect, useState } from 'react';
import { Flag, Pause, Play, RotateCcw } from 'lucide-react';
import { useOS } from '../../context/OSContext';
import { playSystemChime } from '../../engine/audio';
import { useStrings } from '../../i18n';

type ClockTab = 'world' | 'stopwatch' | 'timer';

const CITIES = [
  { label: 'Local', tz: undefined },
  { label: 'Tunis / Algiers', tz: 'Africa/Tunis' },
  { label: 'Cairo', tz: 'Africa/Cairo' },
  { label: 'Riyadh', tz: 'Asia/Riyadh' },
  { label: 'Dubai', tz: 'Asia/Dubai' },
  { label: 'Paris / London', tz: 'Europe/Paris' },
  { label: 'New York', tz: 'America/New_York' },
];

export const ClockApp: React.FC<{ windowId: string }> = () => {
  const { settings, pushNotification } = useOS();
  const s = useStrings(settings.language);
  const [tab, setTab] = useState<ClockTab>('world');
  const [now, setNow] = useState(() => new Date());

  // Stopwatch state
  const [swRunning, setSwRunning] = useState(false);
  const [swMs, setSwMs] = useState(0);
  const [laps, setLaps] = useState<number[]>([]);

  // Timer state
  const [timerMinutes, setTimerMinutes] = useState(5);
  const [timerSecLeft, setTimerSecLeft] = useState(300);
  const [timerRunning, setTimerRunning] = useState(false);

  useEffect(() => {
    const t = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(t);
  }, []);

  useEffect(() => {
    if (!swRunning) return;
    const t = window.setInterval(() => setSwMs((p) => p + 50), 50);
    return () => window.clearInterval(t);
  }, [swRunning]);

  useEffect(() => {
    if (!timerRunning) return;
    const t = window.setInterval(() => {
      setTimerSecLeft((prev) => {
        if (prev <= 1) {
          setTimerRunning(false);
          playSystemChime('timer', settings.volume, settings.muted);
          pushNotification(s.clockTimer, '00:00', 'success');
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(t);
  }, [timerRunning, settings.volume, settings.muted, pushNotification, s.clockTimer]);

  const fmtSw = (ms: number) => {
    const mins = Math.floor(ms / 60000);
    const secs = Math.floor((ms % 60000) / 1000);
    const tenths = Math.floor((ms % 1000) / 10);
    return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}.${String(tenths).padStart(2, '0')}`;
  };

  const fmtTimer = (sec: number) => {
    const mins = Math.floor(sec / 60);
    const sRem = sec % 60;
    return `${String(mins).padStart(2, '0')}:${String(sRem).padStart(2, '0')}`;
  };

  return (
    <div className="flex flex-col h-full">
      <div className="px-4 py-2.5 border-b border-slate-200 dark:border-slate-800 flex items-center gap-1 bg-slate-50/70 dark:bg-slate-900/50">
        {(['world', 'stopwatch', 'timer'] as ClockTab[]).map((k) => {
          const label = k === 'world' ? s.clockWorld : k === 'stopwatch' ? s.clockStopwatch : s.clockTimer;
          return (
            <button
              key={k}
              type="button"
              onClick={() => setTab(k)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium cursor-pointer transition-colors ${
                tab === k
                  ? 'text-white'
                  : 'text-slate-600 dark:text-slate-400 hover:bg-slate-200/70 dark:hover:bg-slate-800'
              }`}
              style={tab === k ? { backgroundColor: 'var(--os-accent)' } : undefined}
            >
              {label}
            </button>
          );
        })}
      </div>

      <div className="flex-1 overflow-y-auto os-scroll p-6">
        {tab === 'world' && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {CITIES.map((city) => (
              <div
                key={city.label}
                className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-950/40 flex items-center justify-between"
              >
                <span className="text-sm font-medium">{city.label}</span>
                <span className="text-xl font-semibold font-mono-tabular">
                  {now.toLocaleTimeString('en-GB', {
                    hour: '2-digit',
                    minute: '2-digit',
                    second: '2-digit',
                    timeZone: city.tz,
                  })}
                </span>
              </div>
            ))}
          </div>
        )}

        {tab === 'stopwatch' && (
          <div className="flex flex-col items-center justify-center gap-6 py-4">
            <div className="text-5xl sm:text-6xl font-semibold font-mono-tabular tracking-tight">
              {fmtSw(swMs)}
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setSwRunning((r) => !r)}
                className="px-5 py-2 rounded-lg text-sm font-medium text-white flex items-center gap-2 cursor-pointer"
                style={{ backgroundColor: 'var(--os-accent)' }}
              >
                {swRunning ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                <span>{swRunning ? s.clockPause : s.clockStart}</span>
              </button>
              <button
                type="button"
                onClick={() => setLaps((p) => [swMs, ...p])}
                disabled={swMs === 0}
                className="px-4 py-2 rounded-lg text-sm font-medium border border-slate-300 dark:border-slate-700 disabled:opacity-40 flex items-center gap-1.5 cursor-pointer"
              >
                <Flag className="w-4 h-4" />
                <span>{s.clockLap}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setSwRunning(false);
                  setSwMs(0);
                  setLaps([]);
                }}
                className="px-3 py-2 rounded-lg text-sm border border-slate-300 dark:border-slate-700 cursor-pointer"
                aria-label={s.clockReset}
              >
                <RotateCcw className="w-4 h-4" />
              </button>
            </div>
            {laps.length > 0 && (
              <div className="w-full max-w-sm divide-y divide-slate-200 dark:divide-slate-800 border-t border-slate-200 dark:border-slate-800">
                {laps.map((l, idx) => (
                  <div key={idx} className="py-2 flex items-center justify-between text-xs font-mono-tabular">
                    <span className="text-slate-500">#{laps.length - idx}</span>
                    <span>{fmtSw(l)}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {tab === 'timer' && (
          <div className="flex flex-col items-center justify-center gap-6 py-4">
            <div className="text-5xl sm:text-6xl font-semibold font-mono-tabular">
              {fmtTimer(timerSecLeft)}
            </div>
            {!timerRunning && (
              <div className="flex items-center gap-2 text-xs">
                {[1, 5, 10, 25].map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => {
                      setTimerMinutes(m);
                      setTimerSecLeft(m * 60);
                    }}
                    className={`px-3 py-1.5 rounded-lg border cursor-pointer font-mono-tabular ${
                      timerMinutes === m
                        ? 'border-blue-500 bg-blue-500/10 text-blue-600 dark:text-blue-400'
                        : 'border-slate-300 dark:border-slate-700'
                    }`}
                  >
                    {m}m
                  </button>
                ))}
              </div>
            )}
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  if (timerSecLeft === 0) setTimerSecLeft(timerMinutes * 60);
                  setTimerRunning((r) => !r);
                }}
                className="px-5 py-2 rounded-lg text-sm font-medium text-white flex items-center gap-2 cursor-pointer"
                style={{ backgroundColor: 'var(--os-accent)' }}
              >
                {timerRunning ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                <span>{timerRunning ? s.clockPause : s.clockStart}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setTimerRunning(false);
                  setTimerSecLeft(timerMinutes * 60);
                }}
                className="px-3 py-2 rounded-lg text-sm border border-slate-300 dark:border-slate-700 cursor-pointer"
                aria-label={s.clockReset}
              >
                <RotateCcw className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
