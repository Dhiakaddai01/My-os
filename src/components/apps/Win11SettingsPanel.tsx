import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  BatteryCharging,
  Camera,
  CheckCircle2,
  DownloadCloud,
  Gauge,
  History,
  Keyboard,
  Palette,
  PanelBottom,
  Rocket,
  Shield,
  Stethoscope,
  Sunset,
  Volume2,
  VolumeX,
  Zap,
} from 'lucide-react';
import { AppId } from '../../types';
import { useOS } from '../../context/OSContext';
import {
  AppPrivacyFlags,
  PowerProfile,
  THEME_PRESETS,
  useWin11,
} from '../../context/Win11Context';
import { APP_REGISTRY, getAppLabel } from '../../engine/appRegistry';
import { kernel } from '../../engine/kernel';

const MIXER_APPS: AppId[] = ['media', 'browser', 'notes', 'terminal', 'clock', 'focus', 'factory'];
const PERM_APPS: AppId[] = ['files', 'notes', 'tasks', 'calendar', 'browser', 'terminal', 'factory', 'twin'];
const STARTUP_CANDIDATES: AppId[] = ['notes', 'files', 'tasks', 'calendar', 'terminal', 'browser', 'twin', 'factory', 'taskmanager'];
const PERM_KEYS: Array<keyof AppPrivacyFlags> = ['notify', 'storage', 'files', 'tasks'];

function isHourInRange(hour: number, start: number, end: number): boolean {
  if (start === end) return false;
  if (start < end) return hour >= start && hour < end;
  return hour >= start || hour < end;
}

export const Win11SettingsPanel: React.FC = () => {
  const os = useOS();
  const win11 = useWin11();
  const isAr = os.settings.language === 'ar';
  const [restoreLabel, setRestoreLabel] = useState('');
  const [checkingUpdate, setCheckingUpdate] = useState(false);

  const label = (ar: string, en: string) => (isAr ? ar : en);

  // #37 Detect shortcut conflicts
  const shortcutConflicts = useMemo(() => {
    const counts = new Map<string, string[]>();
    for (const [k, raw] of Object.entries(os.settings.shortcuts)) {
      const normalized = raw.trim().toLowerCase().replace(/\s+/g, '');
      if (!normalized) continue;
      counts.set(normalized, [...(counts.get(normalized) || []), k]);
    }
    const conflicts = new Set<string>();
    for (const keys of counts.values()) {
      if (keys.length > 1) keys.forEach((k) => conflicts.add(k));
    }
    return conflicts;
  }, [os.settings.shortcuts]);

  const nowHour = new Date().getHours();
  const scheduleActive =
    win11.nightLightSchedule.enabled &&
    isHourInRange(nowHour, win11.nightLightSchedule.startHour, win11.nightLightSchedule.endHour);

  const handleApplyThemePreset = (preset: (typeof THEME_PRESETS)[number]) => {
    win11.updateWin11({ activeThemePresetId: preset.id });
    os.updateSettings({
      theme: preset.theme,
      accent: preset.accent,
      wallpaperId: preset.wallpaperId,
    });
    os.pushNotification(
      label('تم تطبيق السمة', 'Theme Applied'),
      isAr ? preset.nameAr : preset.nameEn,
      'info'
    );
  };

  const handlePowerProfile = (profile: PowerProfile) => {
    win11.updateWin11({ powerProfile: profile });
    if (profile === 'saver') {
      os.updateSettings({ reducedMotion: true });
    } else if (profile === 'max') {
      os.updateSettings({ reducedMotion: false });
    }
    kernel.log('SYS', 'info', `power profile switched to ${profile}`);
  };

  const handleCreateRestorePoint = async (e: React.FormEvent) => {
    e.preventDefault();
    const name =
      restoreLabel.trim() ||
      label(`نقطة استعادة ${new Date().toLocaleTimeString()}`, `Restore Point ${new Date().toLocaleTimeString()}`);
    await os.saveSnapshotNow(name);
    setRestoreLabel('');
  };

  const handleCheckUpdates = () => {
    setCheckingUpdate(true);
    window.setTimeout(() => {
      win11.markUpdateChecked();
      setCheckingUpdate(false);
      os.pushNotification(
        label('تحديثات My-os', 'My-os Update'),
        label('نظامك محدّث إلى آخر إصدار مستقر.', 'Your system is up to date.'),
        'info'
      );
    }, 450);
  };

  const permLabel = (p: keyof AppPrivacyFlags) => {
    if (p === 'notify') return label('إشعارات', 'Notify');
    if (p === 'storage') return label('تخزين', 'Storage');
    if (p === 'files') return label('ملفات', 'Files');
    return label('مهام', 'Tasks');
  };

  return (
    <div className="space-y-6 max-w-3xl">
      <div>
        <h2 className="text-lg font-semibold text-slate-900 dark:text-white">
          {label('استوديو ويندوز 11 المتقدم', 'Windows 11 Studio')}
        </h2>
        <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
          {label(
            'تحكم شامل في السمات، الأداء، الصوت، الجدولة، نقاط الاستعادة، الاختصارات، الخصوصية، التحديثات والتشغيل التلقائي.',
            'Manage Fluent themes, performance profiles, per-app volume, Night Light schedule, restore points, shortcuts, privacy, startup apps, and updates.'
          )}
        </p>
      </div>

      {/* #8 Auto-Hide Taskbar */}
      <section className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <PanelBottom className="w-4 h-4 text-sky-500 shrink-0" />
          <div className="min-w-0">
            <div className="text-sm font-medium text-slate-800 dark:text-slate-100">
              {label('إخفاء شريط المهام تلقائياً', 'Auto-Hide Taskbar / Dock')}
            </div>
            <div className="text-[11px] text-slate-500 dark:text-slate-400">
              {label('يختفي الشريط عند الابتعاد ويظهر عند تمرير المؤشر أسفل الشاشة.', 'Dock slides away and reveals on bottom hover.')}
            </div>
          </div>
        </div>
        <input
          type="checkbox"
          checked={win11.autoHideTaskbar}
          onChange={(e) => win11.updateWin11({ autoHideTaskbar: e.target.checked })}
          className="w-4 h-4 accent-blue-600 cursor-pointer shrink-0"
        />
      </section>

      {/* #31 Fluent Mica Theme Presets */}
      <section className="space-y-2.5">
        <div className="flex items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-300">
          <Palette className="w-4 h-4 text-indigo-500" />
          <span>{label('سمات Fluent Mica الجاهزة', 'Fluent Mica Theme Presets')}</span>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
          {THEME_PRESETS.map((preset) => {
            const active = win11.activeThemePresetId === preset.id;
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => handleApplyThemePreset(preset)}
                className={`p-2.5 rounded-xl border text-start transition-all cursor-pointer ${
                  active
                    ? 'border-blue-500 ring-2 ring-blue-500/20 bg-blue-50/40 dark:bg-blue-950/20'
                    : 'border-slate-200 dark:border-slate-800 hover:border-slate-400 dark:hover:border-slate-600'
                }`}
              >
                <div className={`h-10 rounded-lg bg-gradient-to-br ${preset.swatch} mb-2`} />
                <div className="text-xs font-semibold text-slate-800 dark:text-slate-100 truncate">
                  {isAr ? preset.nameAr : preset.nameEn}
                </div>
                <div className="text-[10px] text-slate-500 uppercase">
                  {preset.theme} · {preset.accent}
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* #32 Power & Performance Profiles */}
      <section className="space-y-2.5">
        <div className="flex items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-300">
          <Gauge className="w-4 h-4 text-emerald-500" />
          <span>{label('أوضاع الطاقة والأداء', 'Power & Performance Profiles')}</span>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          {(
            [
              {
                id: 'max' as PowerProfile,
                icon: <Zap className="w-4 h-4 text-amber-500" />,
                title: label('أداء أقصى', 'Max Performance'),
                desc: label('استجابة سريعة وحركات كاملة.', 'Full visuals and responsiveness.'),
              },
              {
                id: 'balanced' as PowerProfile,
                icon: <Gauge className="w-4 h-4 text-sky-500" />,
                title: label('متوازن', 'Balanced'),
                desc: label('توازن مثالي بين السلاسة والطاقة.', 'Best mix of fluency and efficiency.'),
              },
              {
                id: 'saver' as PowerProfile,
                icon: <BatteryCharging className="w-4 h-4 text-emerald-500" />,
                title: label('توفير الطاقة', 'Battery Saver'),
                desc: label('يُفعّل تقليل الحركة تلقائياً.', 'Automatically enables reduced motion.'),
              },
            ]
          ).map((opt) => {
            const active = win11.powerProfile === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => handlePowerProfile(opt.id)}
                className={`p-3 rounded-xl border text-start cursor-pointer transition-colors ${
                  active
                    ? 'border-blue-500 bg-blue-50/50 dark:bg-blue-950/30'
                    : 'border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/40'
                }`}
              >
                <div className="flex items-center gap-2 text-xs font-semibold text-slate-900 dark:text-white">
                  {opt.icon}
                  <span>{opt.title}</span>
                </div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">{opt.desc}</div>
              </button>
            );
          })}
        </div>
      </section>

      {/* #33 Per-App Volume Mixer */}
      <section className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 space-y-3">
        <div className="flex items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-300">
          <Volume2 className="w-4 h-4 text-blue-500" />
          <span>{label('مازج الصوت لكل تطبيق', 'Per-App Volume Mixer')}</span>
        </div>
        <div className="space-y-2.5">
          {MIXER_APPS.map((appId) => {
            const vol = win11.appVolumes[appId] ?? 80;
            const muted = Boolean(win11.appMuted[appId]);
            return (
              <div key={appId} className="flex items-center gap-3 text-xs">
                <button
                  type="button"
                  onClick={() => win11.toggleAppMute(appId)}
                  className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer shrink-0"
                  title={muted ? label('إلغاء الكتم', 'Unmute') : label('كتم', 'Mute')}
                >
                  {muted || vol === 0 ? (
                    <VolumeX className="w-3.5 h-3.5 text-rose-500" />
                  ) : (
                    <Volume2 className="w-3.5 h-3.5 text-slate-500" />
                  )}
                </button>
                <span className="w-28 truncate text-slate-700 dark:text-slate-200">
                  {getAppLabel(appId, os.settings.language)}
                </span>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={muted ? 0 : vol}
                  onChange={(e) => win11.setAppVolume(appId, Number(e.target.value))}
                  className="flex-1 accent-blue-600 cursor-pointer"
                />
                <span className="w-9 text-end font-mono-tabular text-slate-500">
                  {muted ? '0%' : `${vol}%`}
                </span>
              </div>
            );
          })}
        </div>
      </section>

      {/* #34 Scheduled Night Light */}
      <section className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 space-y-3">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-300">
            <Sunset className="w-4 h-4 text-amber-500" />
            <span>{label('جدولة الوضع الليلي التلقائي', 'Scheduled Night Light')}</span>
            {scheduleActive && (
              <span className="text-[10px] font-medium px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-600 dark:text-amber-400">
                {label('نشط الآن', 'Active')}
              </span>
            )}
          </div>
          <input
            type="checkbox"
            checked={win11.nightLightSchedule.enabled}
            onChange={(e) =>
              win11.updateWin11({
                nightLightSchedule: { ...win11.nightLightSchedule, enabled: e.target.checked },
              })
            }
            className="w-4 h-4 accent-amber-500 cursor-pointer"
          />
        </div>
        <div className="grid grid-cols-2 gap-3 text-xs">
          <label className="space-y-1">
            <span className="text-slate-500">{label('وقت التشغيل (ساعة)', 'Start Hour')}</span>
            <select
              value={win11.nightLightSchedule.startHour}
              onChange={(e) =>
                win11.updateWin11({
                  nightLightSchedule: {
                    ...win11.nightLightSchedule,
                    startHour: Number(e.target.value),
                  },
                })
              }
              className="w-full h-8 px-2 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 outline-none font-mono-tabular"
            >
              {Array.from({ length: 24 }, (_, h) => (
                <option key={h} value={h}>
                  {String(h).padStart(2, '0')}:00
                </option>
              ))}
            </select>
          </label>
          <label className="space-y-1">
            <span className="text-slate-500">{label('وقت الإيقاف (ساعة)', 'End Hour')}</span>
            <select
              value={win11.nightLightSchedule.endHour}
              onChange={(e) =>
                win11.updateWin11({
                  nightLightSchedule: {
                    ...win11.nightLightSchedule,
                    endHour: Number(e.target.value),
                  },
                })
              }
              className="w-full h-8 px-2 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 outline-none font-mono-tabular"
            >
              {Array.from({ length: 24 }, (_, h) => (
                <option key={h} value={h}>
                  {String(h).padStart(2, '0')}:00
                </option>
              ))}
            </select>
          </label>
        </div>
      </section>

      {/* #36 Named System Restore Points */}
      <section className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 space-y-3">
        <div className="flex items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-300">
          <History className="w-4 h-4 text-teal-500" />
          <span>{label('نقاط استعادة النظام المسماة', 'Named System Restore Points')}</span>
        </div>
        <form onSubmit={(e) => void handleCreateRestorePoint(e)} className="flex flex-wrap gap-2">
          <input
            type="text"
            value={restoreLabel}
            onChange={(e) => setRestoreLabel(e.target.value)}
            placeholder={label('اسم نقطة الاستعادة (مثال: قبل تعديل الملفات)', 'Restore point name...')}
            className="flex-1 min-w-[200px] h-9 px-3 rounded-lg text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 outline-none focus:border-blue-500"
          />
          <button
            type="submit"
            className="h-9 px-3.5 rounded-lg text-xs font-medium text-white flex items-center gap-1.5 cursor-pointer"
            style={{ backgroundColor: 'var(--os-accent)' }}
          >
            <Camera className="w-3.5 h-3.5" />
            <span>{label('حفظ نقطة', 'Create Point')}</span>
          </button>
        </form>
        {os.snapshots.length === 0 ? (
          <p className="text-xs text-slate-400">
            {label('لا توجد نقاط استعادة محفوظة بعد.', 'No restore points yet.')}
          </p>
        ) : (
          <div className="divide-y divide-slate-200 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden">
            {os.snapshots.slice(0, 6).map((snap) => (
              <div key={snap.id} className="px-3 py-2 flex items-center justify-between gap-2 text-xs">
                <div className="min-w-0">
                  <div className="font-medium text-slate-800 dark:text-slate-100 truncate">
                    {snap.label}
                  </div>
                  <div className="text-[10px] text-slate-400 font-mono-tabular">
                    {(snap.sizeBytes / 1024).toFixed(1)} KB · {new Date(snap.createdAt).toLocaleString()}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => void os.restoreSnapshotById(snap.id)}
                  className="px-2.5 py-1 rounded-md border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer shrink-0"
                >
                  {label('استعادة', 'Restore')}
                </button>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* #37 Custom Shortcuts Editor + Conflict Detection */}
      <section className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 space-y-3">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div className="flex items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-300">
            <Keyboard className="w-4 h-4 text-violet-500" />
            <span>{label('محرر الاختصارات وكشف التعارض', 'Shortcut Editor & Conflict Detector')}</span>
          </div>
          {shortcutConflicts.size > 0 && (
            <span className="inline-flex items-center gap-1 text-[11px] font-medium text-rose-600 dark:text-rose-400">
              <AlertTriangle className="w-3.5 h-3.5" />
              {label(`يوجد تعارض (${shortcutConflicts.size})`, `${shortcutConflicts.size} conflicts`)}
            </span>
          )}
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
          {(Object.entries(os.settings.shortcuts) as Array<[keyof typeof os.settings.shortcuts, string]>).map(
            ([key, val]) => {
              const conflicted = shortcutConflicts.has(key);
              return (
                <div
                  key={key}
                  className={`flex items-center justify-between gap-2 px-3 py-2 rounded-lg border ${
                    conflicted
                      ? 'border-rose-400 bg-rose-50/60 dark:bg-rose-950/20'
                      : 'border-slate-200 dark:border-slate-800'
                  }`}
                >
                  <span className="text-slate-700 dark:text-slate-300 truncate">{key}</span>
                  <input
                    type="text"
                    value={val}
                    dir="ltr"
                    onChange={(e) =>
                      os.updateSettings({
                        shortcuts: { ...os.settings.shortcuts, [key]: e.target.value },
                      })
                    }
                    className="w-28 text-center font-mono-tabular px-2 py-1 rounded bg-slate-100 dark:bg-slate-800 outline-none focus:ring-1 focus:ring-blue-500"
                  />
                </div>
              );
            }
          )}
        </div>
        <div className="text-[11px] text-slate-500 dark:text-slate-400">
          {label(
            'اختصارات سريعة إضافية: Ctrl + . (إيموجي) · Alt + Shift + S (لقطة شاشة)',
            'Extra hotkeys: Ctrl + . (Emoji picker) · Alt + Shift + S (Snipping tool)'
          )}
        </div>
      </section>

      {/* #38 Central App Privacy Permissions Matrix */}
      <section className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 space-y-3">
        <div className="flex items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-300">
          <Shield className="w-4 h-4 text-emerald-500" />
          <span>{label('مصفوفة صلاحيات الخصوصية للتطبيقات', 'App Privacy Permissions Matrix')}</span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="text-slate-500 border-b border-slate-200 dark:border-slate-800">
                <th className="py-2 text-start font-medium">{label('التطبيق', 'App')}</th>
                {PERM_KEYS.map((pk) => (
                  <th key={pk} className="py-2 text-center font-medium">
                    {permLabel(pk)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
              {PERM_APPS.map((appId) => {
                const perms = win11.getAppPermission(appId);
                return (
                  <tr key={appId}>
                    <td className="py-2 pe-3 font-medium text-slate-700 dark:text-slate-200 whitespace-nowrap">
                      {getAppLabel(appId, os.settings.language)}
                    </td>
                    {PERM_KEYS.map((pk) => (
                      <td key={pk} className="py-2 text-center">
                        <input
                          type="checkbox"
                          checked={perms[pk]}
                          onChange={() => win11.toggleAppPermission(appId, pk)}
                          className="w-3.5 h-3.5 accent-emerald-600 cursor-pointer"
                        />
                      </td>
                    ))}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* #39 Startup Apps Manager */}
      <section className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 space-y-3">
        <div className="flex items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-300">
          <Rocket className="w-4 h-4 text-sky-500" />
          <span>{label('تطبيقات بدء التشغيل التلقائي', 'Startup Apps')}</span>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
          {STARTUP_CANDIDATES.filter((id) => APP_REGISTRY[id]).map((appId) => {
            const enabled = win11.startupAppIds.includes(appId);
            return (
              <label
                key={appId}
                className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2 cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/40"
              >
                <span className="truncate text-slate-700 dark:text-slate-200">
                  {getAppLabel(appId, os.settings.language)}
                </span>
                <input
                  type="checkbox"
                  checked={enabled}
                  onChange={() => win11.toggleStartupApp(appId)}
                  className="w-4 h-4 accent-blue-600 cursor-pointer"
                />
              </label>
            );
          })}
        </div>
      </section>

      {/* #40 Windows Update-style Panel */}
      <section className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 space-y-3">
        <div className="flex items-center justify-between gap-3 flex-wrap">
          <div className="flex items-center gap-2.5">
            <DownloadCloud className="w-5 h-5 text-blue-500" />
            <div>
              <div className="text-sm font-semibold text-slate-900 dark:text-white">
                {label('تحديثات My-os', 'My-os Update')}
              </div>
              <div className="text-[11px] text-slate-500 font-mono-tabular">
                My-os 27 · MyKernel 6.12.0-posix · gemini-3.5-flash-lite
              </div>
            </div>
          </div>
          <button
            type="button"
            disabled={checkingUpdate}
            onClick={handleCheckUpdates}
            className="h-9 px-3.5 rounded-lg text-xs font-medium text-white cursor-pointer disabled:opacity-60"
            style={{ backgroundColor: 'var(--os-accent)' }}
          >
            {checkingUpdate
              ? label('جارٍ الفحص...', 'Checking...')
              : label('التحقق من التحديثات', 'Check for updates')}
          </button>
        </div>

        <div className="flex items-center gap-2 text-xs text-emerald-600 dark:text-emerald-400">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>
            {label('النظام محدّث · آخر فحص: ', 'Up to date · Last checked: ')}
            <span className="font-mono-tabular">
              {win11.lastUpdateCheck
                ? new Date(win11.lastUpdateCheck).toLocaleString()
                : label('لم يتم الفحص بعد', 'Never')}
            </span>
          </span>
        </div>

        <ul className="text-[11px] text-slate-600 dark:text-slate-400 space-y-1 list-disc ps-5">
          <li>
            {label(
              'إضافة 40 ميزة من ويندوز 11: مجموعات Snap، إخفاء الشريط، ألسنة ومعاينة المستكشف، الملاحظات اللاصقة، الإيموجي، ولقطة الشاشة.',
              '40 Windows 11 features added: Snap Groups, Auto-Hide Dock, Explorer Tabs/Preview/Tags, Sticky Notes, Emoji Picker, and Snipping Tool.'
            )}
          </li>
          <li>
            {label(
              'ترقية نواة MyKernel 6.12 مع نظام ملفات افتراضي /proc و/sys و/etc ومدير خدمات وعمليات POSIX.',
              'MyKernel 6.12 upgrade with /proc, /sys, /etc virtual FS, services, signals, and cron scheduler.'
            )}
          </li>
          <li>
            {label(
              'مصنع التطبيقات والتوأم الذكي يعملان حصرياً بنموذج gemini-3.5-flash-lite.',
              'App Factory & AI Twin run exclusively on gemini-3.5-flash-lite.'
            )}
          </li>
        </ul>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => os.openApp('doctor')}
            className="h-8 px-3 rounded-lg border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Stethoscope className="w-3.5 h-3.5 text-emerald-500" />
            <span>{label('فحص سلامة النظام في طبيب النظام', 'Verify Integrity in System Doctor')}</span>
          </button>
          <button
            type="button"
            onClick={() => {
              window.location.href = `${window.location.pathname}?safemode=1`;
            }}
            className="h-8 px-3 rounded-lg border border-amber-400/50 text-amber-600 dark:text-amber-300 hover:bg-amber-500/10 text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Shield className="w-3.5 h-3.5" />
            <span>{label('تشغيل الوضع الآمن (Safe Mode)', 'Boot Safe Mode')}</span>
          </button>
        </div>
      </section>
    </div>
  );
};
