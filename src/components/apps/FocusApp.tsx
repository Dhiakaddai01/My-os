import React, { useEffect, useState } from 'react';
import {
  Camera,
  CheckCircle2,
  Layers,
  Pause,
  Play,
  RotateCcw,
  Target,
  Trash2,
} from 'lucide-react';
import { AppId } from '../../types';
import { useOS } from '../../context/OSContext';
import { getAppLabel } from '../../engine/appRegistry';
import { playSystemChime } from '../../engine/audio';

interface FocusLog {
  id: string;
  label: string;
  minutes: number;
  completedAt: string;
}

interface SessionTemplate {
  id: string;
  name: string;
  apps: AppId[];
  createdAt: string;
}

const FOCUS_STORAGE = 'myos-focus-sessions-v1';

const DEFAULT_TEMPLATES: SessionTemplate[] = [
  { id: 'tpl-dev', name: 'تطوير وبرمجة', apps: ['files', 'notes', 'terminal'], createdAt: new Date().toISOString() },
  { id: 'tpl-office', name: 'إنتاجية ومستندات', apps: ['studio', 'tasks', 'calendar'], createdAt: new Date().toISOString() },
  { id: 'tpl-research', name: 'بحث ومراجعة', apps: ['browser', 'notes', 'hub'], createdAt: new Date().toISOString() },
];

export const FocusApp: React.FC<{ windowId: string }> = () => {
  const { settings, windows, openApp, tileCurrentWorkspace, pushNotification } = useOS();
  const isAr = settings.language === 'ar';

  const [tab, setTab] = useState<'focus' | 'sessions'>('focus');
  const [durationMin, setDurationMin] = useState(25);
  const [secondsLeft, setSecondsLeft] = useState(25 * 60);
  const [running, setRunning] = useState(false);
  const [goalText, setGoalText] = useState('');
  const [dailyGoal, setDailyGoal] = useState(4);

  const [logs, setLogs] = useState<FocusLog[]>(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(FOCUS_STORAGE) || '{}');
      return Array.isArray(saved.logs) ? saved.logs : [];
    } catch {
      return [];
    }
  });
  const [templates, setTemplates] = useState<SessionTemplate[]>(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(FOCUS_STORAGE) || '{}');
      return Array.isArray(saved.templates) ? saved.templates : DEFAULT_TEMPLATES;
    } catch {
      return DEFAULT_TEMPLATES;
    }
  });
  const [tplName, setTplName] = useState('');

  useEffect(() => {
    try {
      localStorage.setItem(FOCUS_STORAGE, JSON.stringify({ logs, templates }));
    } catch {
      // Ignore quota
    }
  }, [logs, templates]);

  useEffect(() => {
    if (!running) return;
    const id = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          setRunning(false);
          playSystemChime('timer', settings.muted ? 0 : settings.volume);
          setLogs((curr) => [
            {
              id: `fl-${Date.now()}`,
              label: goalText.trim() || (isAr ? 'جلسة تركيز' : 'Focus session'),
              minutes: durationMin,
              completedAt: new Date().toISOString(),
            },
            ...curr.slice(0, 49),
          ]);
          pushNotification(isAr ? 'اكتملت جلسة التركيز!' : 'Focus session completed!', goalText || undefined, 'success');
          return durationMin * 60;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [running, durationMin, goalText, isAr, pushNotification, settings.muted, settings.volume]);

  const mins = String(Math.floor(secondsLeft / 60)).padStart(2, '0');
  const secs = String(secondsLeft % 60).padStart(2, '0');
  const progress = Math.max(0, Math.min(100, ((durationMin * 60 - secondsLeft) / (durationMin * 60)) * 100));

  const saveCurrentSession = () => {
    const apps = Array.from(new Set(windows.map((w) => w.appId)));
    if (apps.length === 0) return;
    setTemplates((prev) => [
      {
        id: `tpl-${Date.now()}`,
        name: tplName.trim() || `${isAr ? 'جلسة' : 'Session'} ${prev.length + 1}`,
        apps,
        createdAt: new Date().toISOString(),
      },
      ...prev,
    ]);
    setTplName('');
    pushNotification(isAr ? 'تم حفظ لقطة الجلسة الحالية' : 'Session snapshot saved', undefined, 'success');
  };

  const launchTemplate = (tpl: SessionTemplate) => {
    tpl.apps.forEach((appId) => openApp(appId));
    window.setTimeout(() => tileCurrentWorkspace(), 180);
    pushNotification(isAr ? 'تمت استعادة الجلسة' : 'Session restored', tpl.name, 'info');
  };

  const todayCount = logs.filter((l) => l.completedAt.slice(0, 10) === new Date().toISOString().slice(0, 10)).length;

  return (
    <div className="flex-1 flex flex-col overflow-hidden bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100">
      <div className="px-4 py-2 border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/50 flex items-center gap-1 shrink-0">
        <button
          type="button"
          onClick={() => setTab('focus')}
          className={`px-3 py-1.5 rounded-lg text-xs font-medium flex items-center gap-1.5 cursor-pointer ${
            tab === 'focus' ? 'text-white' : 'text-slate-600 dark:text-slate-400 hover:bg-slate-200/70 dark:hover:bg-slate-800'
          }`}
          style={tab === 'focus' ? { backgroundColor: 'var(--os-accent)' } : undefined}
        >
          <Target className="w-3.5 h-3.5" />
          <span>{isAr ? 'جلسات التركيز' : 'Focus Timer'}</span>
        </button>
        <button
          type="button"
          onClick={() => setTab('sessions')}
          className={`px-3 py-1.5 rounded-lg text-xs font-medium flex items-center gap-1.5 cursor-pointer ${
            tab === 'sessions' ? 'text-white' : 'text-slate-600 dark:text-slate-400 hover:bg-slate-200/70 dark:hover:bg-slate-800'
          }`}
          style={tab === 'sessions' ? { backgroundColor: 'var(--os-accent)' } : undefined}
        >
          <Layers className="w-3.5 h-3.5" />
          <span>{isAr ? 'لقطات وقوالب الجلسات' : 'Session Snapshots'}</span>
        </button>
      </div>

      <div className="flex-1 overflow-y-auto os-scroll p-5">
        {tab === 'focus' && (
          <div className="max-w-xl mx-auto space-y-6">
            <div className="p-6 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-900/40 text-center space-y-4">
              <div className="flex justify-center gap-2 text-xs">
                {[15, 25, 45, 60].map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => {
                      setRunning(false);
                      setDurationMin(m);
                      setSecondsLeft(m * 60);
                    }}
                    className={`px-2.5 py-1 rounded-lg font-mono-tabular cursor-pointer ${
                      durationMin === m
                        ? 'bg-blue-600 text-white'
                        : 'border border-slate-200 dark:border-slate-700 hover:bg-slate-200/60 dark:hover:bg-slate-800'
                    }`}
                  >
                    {m}m
                  </button>
                ))}
              </div>

              <div className="text-5xl font-bold font-mono-tabular tracking-tight">
                {mins}:{secs}
              </div>

              <div className="w-full h-2 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                <div
                  className="h-full bg-blue-600 transition-all duration-300"
                  style={{ width: `${progress}%` }}
                />
              </div>

              <input
                type="text"
                value={goalText}
                onChange={(e) => setGoalText(e.target.value)}
                placeholder={isAr ? 'ما هدف هذه الجلسة؟' : 'What is your focus goal?'}
                className="w-full h-9 px-3 rounded-lg bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-xs text-center outline-none focus:border-blue-500"
              />

              <div className="flex items-center justify-center gap-2">
                <button
                  type="button"
                  onClick={() => setRunning((r) => !r)}
                  className="h-9 px-5 rounded-xl text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                  style={{ backgroundColor: 'var(--os-accent)' }}
                >
                  {running ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                  <span>{running ? (isAr ? 'إيقاف مؤقت' : 'Pause') : (isAr ? 'بدء الجلسة' : 'Start')}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setRunning(false);
                    setSecondsLeft(durationMin * 60);
                  }}
                  className="h-9 px-3 rounded-xl border border-slate-200 dark:border-slate-700 text-xs flex items-center gap-1 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>{isAr ? 'إعادة' : 'Reset'}</span>
                </button>
              </div>
            </div>

            <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 flex items-center justify-between text-xs">
              <div>
                <div className="font-semibold">{isAr ? 'إنجاز اليوم' : 'Today Progress'}</div>
                <div className="text-slate-500 font-mono-tabular mt-0.5">
                  {todayCount} / {dailyGoal} {isAr ? 'جلسات' : 'sessions'}
                </div>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setDailyGoal((g) => Math.max(1, g - 1))}
                  className="w-7 h-7 rounded-lg border border-slate-200 dark:border-slate-700 cursor-pointer"
                >
                  -
                </button>
                <button
                  type="button"
                  onClick={() => setDailyGoal((g) => Math.min(12, g + 1))}
                  className="w-7 h-7 rounded-lg border border-slate-200 dark:border-slate-700 cursor-pointer"
                >
                  +
                </button>
              </div>
            </div>

            <div className="space-y-2">
              <div className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                {isAr ? 'سجل الجلسات المكتملة' : 'Completed Focus Log'} ({logs.length})
              </div>
              {logs.length === 0 ? (
                <p className="text-xs text-slate-400">{isAr ? 'لا توجد جلسات مكتملة بعد.' : 'No completed sessions yet.'}</p>
              ) : (
                <div className="divide-y divide-slate-200 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden text-xs">
                  {logs.slice(0, 8).map((l) => (
                    <div key={l.id} className="px-3.5 py-2 flex items-center justify-between gap-2">
                      <span className="flex items-center gap-2 truncate">
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                        <span className="truncate">{l.label}</span>
                      </span>
                      <span className="font-mono-tabular text-slate-400 shrink-0">{l.minutes}m</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {tab === 'sessions' && (
          <div className="max-w-2xl mx-auto space-y-5">
            <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/40 flex flex-wrap items-center gap-2">
              <input
                type="text"
                value={tplName}
                onChange={(e) => setTplName(e.target.value)}
                placeholder={isAr ? 'اسم لقطة الجلسة الحالية...' : 'Name for current layout snapshot...'}
                className="flex-1 min-w-[180px] h-9 px-3 rounded-lg bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-xs outline-none"
              />
              <button
                type="button"
                onClick={saveCurrentSession}
                className="h-9 px-3.5 rounded-lg text-white text-xs font-medium flex items-center gap-1.5 cursor-pointer"
                style={{ backgroundColor: 'var(--os-accent)' }}
              >
                <Camera className="w-3.5 h-3.5" />
                <span>{isAr ? 'حفظ النوافذ المفتوحة' : 'Save Open Windows'} ({windows.length})</span>
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {templates.map((tpl) => (
                <div
                  key={tpl.id}
                  className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 space-y-3"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="font-semibold text-sm truncate">{tpl.name}</div>
                    <button
                      type="button"
                      onClick={() => setTemplates((prev) => prev.filter((x) => x.id !== tpl.id))}
                      className="p-1 text-slate-400 hover:text-rose-500 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <div className="flex flex-wrap gap-1">
                    {tpl.apps.map((appId) => (
                      <span
                        key={appId}
                        className="px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-[10px]"
                      >
                        {getAppLabel(appId, settings.language)}
                      </span>
                    ))}
                  </div>
                  <button
                    type="button"
                    onClick={() => launchTemplate(tpl)}
                    className="w-full h-8 rounded-lg border border-blue-500/40 text-blue-600 dark:text-blue-400 hover:bg-blue-500/10 text-xs font-medium cursor-pointer"
                  >
                    {isAr ? 'تشغيل وتبليط الجلسة' : 'Restore & Tile Session'}
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
