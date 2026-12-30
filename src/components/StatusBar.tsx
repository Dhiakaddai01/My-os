import React, { useEffect, useState } from 'react';
import {
  BellOff,
  LayoutGrid,
  LayoutPanelLeft,
  Moon,
  Search,
  Shield,
  SlidersHorizontal,
  Sparkles,
  Stethoscope,
  Sun,
  Volume2,
  VolumeX,
  Wifi,
  WifiOff,
} from 'lucide-react';
import { Language } from '../types';
import { useOS } from '../context/OSContext';
import { useAI } from '../context/AIContext';
import { getAppLabel } from '../engine/appRegistry';
import { useStrings } from '../i18n';
import { VoiceControlButton } from './VoiceControlButton';

export const StatusBar: React.FC = () => {
  const {
    settings,
    updateSettings,
    visibleWindows,
    activeWindowId,
    openApp,
    closeAllFlyouts,
    quickSettingsOpen,
    setQuickSettingsOpen,
    calendarFlyoutOpen,
    setCalendarFlyoutOpen,
    taskViewOpen,
    setTaskViewOpen,
    widgetsOpen,
    setWidgetsOpen,
    setLauncherOpen,
    notifications,
  } = useOS();
  const ai = useAI();
  const s = useStrings(settings.language);
  const [now, setNow] = useState(() => new Date());
  const [online, setOnline] = useState(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true,
  );
  const [islandExpanded, setIslandExpanded] = useState(false);

  useEffect(() => {
    const t = window.setInterval(() => setNow(new Date()), 10000);
    const onOnline = () => setOnline(true);
    const onOffline = () => setOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.clearInterval(t);
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  const unreadCount = notifications.filter((n) => !n.read).length;
  const activeWin = visibleWindows.find((w) => w.id === activeWindowId && !w.isMinimized);
  const isAr = settings.language === 'ar';

  const locale =
    settings.language === 'ar'
      ? 'ar-SA-u-nu-latn'
      : settings.language === 'fr'
        ? 'fr-FR'
        : 'en-US';
  const timeStr = now.toLocaleTimeString(locale, {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
  const dateStr = now.toLocaleDateString(locale, {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
  });

  const cycleLanguage = () => {
    const order: Language[] = ['ar', 'en', 'fr'];
    const next = order[(order.indexOf(settings.language) + 1) % order.length];
    updateSettings({ language: next });
  };

  const toggleFlyout = (setter: React.Dispatch<React.SetStateAction<boolean>>, current: boolean) => {
    setIslandExpanded(false);
    closeAllFlyouts();
    if (!current) setter(true);
  };

  return (
    <header
      aria-label="Status Bar"
      className="fixed top-0 inset-x-0 z-[55] pt-safe min-h-10 px-2.5 sm:px-4 ios-statusbar text-slate-900 dark:text-slate-100 flex items-center justify-between gap-1.5 sm:gap-2 select-none"
    >
      {/* Start: Clock & Date / Widgets */}
      <div className="flex items-center gap-1.5 min-w-0">
        <button
          type="button"
          onClick={() => toggleFlyout(setCalendarFlyoutOpen, calendarFlyoutOpen)}
          className="relative h-7 px-2.5 rounded-full flex items-center gap-2 text-xs font-semibold hover:bg-slate-900/8 dark:hover:bg-white/12 transition-colors cursor-pointer whitespace-nowrap shrink-0"
          aria-label={s.notifications}
        >
          <span className="font-mono-tabular">{timeStr}</span>
          <span className="hidden md:inline font-normal text-[11px] text-slate-600 dark:text-slate-300">
            {dateStr}
          </span>
          {unreadCount > 0 && (
            <span className="w-1.5 h-1.5 rounded-full bg-rose-500 shrink-0" />
          )}
        </button>

        <button
          type="button"
          onClick={() => toggleFlyout(setWidgetsOpen, widgetsOpen)}
          title={s.widgets}
          aria-label={s.widgets}
          className={`hidden sm:flex h-7 w-7 rounded-full items-center justify-center transition-colors cursor-pointer shrink-0 ${
            widgetsOpen
              ? 'bg-slate-900/12 dark:bg-white/18'
              : 'hover:bg-slate-900/8 dark:hover:bg-white/12'
          }`}
        >
          <LayoutPanelLeft className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400" />
        </button>
      </div>

      {/* Center: Interactive iOS 27 Dynamic Island */}
      <div className="relative flex items-center justify-center shrink-0">
        <button
          type="button"
          onClick={() => setIslandExpanded((prev) => !prev)}
          aria-label="Dynamic Island"
          className={`ios-island text-white rounded-full flex items-center justify-center gap-1.5 sm:gap-2 transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] cursor-pointer whitespace-nowrap ${
            islandExpanded
              ? 'h-8 px-3 min-w-[180px] sm:min-w-[230px]'
              : 'h-7 px-2.5 sm:px-3 min-w-[86px] sm:min-w-[138px] hover:scale-[1.03]'
          }`}
        >
          {!online ? (
            <WifiOff className="w-3 h-3 text-amber-400 shrink-0" />
          ) : ai.config.localOnly ? (
            <Shield className="w-3 h-3 text-emerald-400 shrink-0" />
          ) : (
            <span className="w-2 h-2 rounded-full bg-emerald-400 shrink-0" />
          )}
          <span className="text-[11px] font-medium truncate max-w-[88px] sm:max-w-[150px]">
            {activeWin
              ? getAppLabel(activeWin.appId, settings.language)
              : isAr
                ? 'My-os 27'
                : 'My-os 27'}
          </span>
          {settings.dnd && <BellOff className="w-3 h-3 text-indigo-300 shrink-0" />}
        </button>

        {islandExpanded && (
          <>
            <div
              className="fixed inset-0 z-[54]"
              onClick={() => setIslandExpanded(false)}
            />
            <div className="animate-flyout-down fixed top-11 left-1/2 -translate-x-1/2 z-[60] w-[310px] max-w-[calc(100vw-24px)] rounded-[26px] ios-island text-white p-3.5 space-y-3 border border-white/10">
              <div className="flex items-center justify-between text-[11px]">
                <span className="font-semibold">
                  {activeWin
                    ? getAppLabel(activeWin.appId, settings.language)
                    : isAr
                      ? 'سطح المكتب النشط'
                      : 'Active Desktop'}
                </span>
                <span className="text-white/60">
                  {!online
                    ? isAr
                      ? 'غير متصل'
                      : 'Offline'
                    : ai.config.localOnly
                      ? isAr
                        ? 'خصوصية محلية'
                        : 'Local-Only'
                      : ai.status.configured
                        ? 'AI Ready'
                        : isAr
                          ? 'جاهز'
                          : 'Ready'}
                </span>
              </div>
              <div className="grid grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setIslandExpanded(false);
                    openApp('twin');
                  }}
                  className="py-2 px-2 rounded-2xl bg-white/10 hover:bg-white/18 flex flex-col items-center gap-1 text-[10px] font-medium cursor-pointer transition-colors"
                >
                  <Sparkles className="w-4 h-4 text-sky-300" />
                  <span>{isAr ? 'التوأم الذكي' : 'AI Twin'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setIslandExpanded(false);
                    openApp('doctor');
                  }}
                  className="py-2 px-2 rounded-2xl bg-white/10 hover:bg-white/18 flex flex-col items-center gap-1 text-[10px] font-medium cursor-pointer transition-colors"
                >
                  <Stethoscope className="w-4 h-4 text-emerald-300" />
                  <span>{isAr ? 'طبيب النظام' : 'Doctor'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setIslandExpanded(false);
                    closeAllFlyouts();
                    setLauncherOpen(true);
                  }}
                  className="py-2 px-2 rounded-2xl bg-white/10 hover:bg-white/18 flex flex-col items-center gap-1 text-[10px] font-medium cursor-pointer transition-colors"
                >
                  <Search className="w-4 h-4 text-indigo-300" />
                  <span>{s.search}</span>
                </button>
              </div>
            </div>
          </>
        )}
      </div>

      {/* End: System Controls & Control Center */}
      <div className="flex items-center gap-1 shrink-0">
        <button
          type="button"
          onClick={() => toggleFlyout(setTaskViewOpen, taskViewOpen)}
          title={s.taskView}
          aria-label={s.taskView}
          className={`hidden sm:flex h-7 w-7 rounded-full items-center justify-center transition-colors cursor-pointer ${
            taskViewOpen
              ? 'bg-slate-900/12 dark:bg-white/18'
              : 'hover:bg-slate-900/8 dark:hover:bg-white/12'
          }`}
        >
          <LayoutGrid className="w-3.5 h-3.5" />
        </button>

        <VoiceControlButton className="h-7 w-7 rounded-full flex items-center justify-center hover:bg-slate-900/8 dark:hover:bg-white/12 transition-colors cursor-pointer" />

        <button
          type="button"
          onClick={cycleLanguage}
          title={s.toggleLang}
          className="hidden sm:flex h-7 px-2 rounded-full items-center text-[10px] font-bold uppercase hover:bg-slate-900/8 dark:hover:bg-white/12 cursor-pointer transition-colors whitespace-nowrap"
        >
          {settings.language}
        </button>

        <button
          type="button"
          onClick={() => toggleFlyout(setQuickSettingsOpen, quickSettingsOpen)}
          title={s.quickSettings}
          aria-label={s.quickSettings}
          className={`h-7 px-2.5 rounded-full flex items-center gap-1.5 transition-colors cursor-pointer ${
            quickSettingsOpen
              ? 'bg-slate-900/12 dark:bg-white/18'
              : 'hover:bg-slate-900/8 dark:hover:bg-white/12'
          }`}
        >
          {online ? (
            <Wifi className="w-3.5 h-3.5" />
          ) : (
            <WifiOff className="w-3.5 h-3.5 text-amber-500" />
          )}
          {settings.muted ? (
            <VolumeX className="w-3.5 h-3.5 text-rose-500" />
          ) : (
            <Volume2 className="w-3.5 h-3.5" />
          )}
          {settings.theme === 'dark' ? (
            <Moon className="w-3.5 h-3.5 hidden md:block" />
          ) : (
            <Sun className="w-3.5 h-3.5 hidden md:block" />
          )}
          <SlidersHorizontal className="w-3 h-3 opacity-70" />
        </button>
      </div>
    </header>
  );
};
