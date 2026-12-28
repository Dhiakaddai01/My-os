import React, { useEffect, useMemo, useState } from 'react';
import {
  BellOff,
  LayoutGrid,
  LayoutPanelLeft,
  Moon,
  Search,
  SlidersHorizontal,
  Sun,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { AppId, Language } from '../types';
import { useOS } from '../context/OSContext';
import { ALL_APP_IDS, APP_REGISTRY, getAppLabel } from '../engine/appRegistry';
import { useStrings } from '../i18n';
import { AppIcon } from './AppIcon';

export const Taskbar: React.FC = () => {
  const {
    settings,
    updateSettings,
    visibleWindows,
    activeWindowId,
    openApp,
    focusWindow,
    minimizeWindow,
    closeAllFlyouts,
    startOpen,
    setStartOpen,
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
  const s = useStrings(settings.language);
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const t = window.setInterval(() => setNow(new Date()), 10000);
    return () => window.clearInterval(t);
  }, []);

  // Show pinned taskbar apps + any currently open unpinned apps in active desktop
  const taskbarApps = useMemo(() => {
    const pinned = ALL_APP_IDS.filter((id) => APP_REGISTRY[id].showInTaskbar);
    const openExtras = visibleWindows
      .map((w) => w.appId)
      .filter((id) => !pinned.includes(id));
    return Array.from(new Set<AppId>([...pinned, ...openExtras]));
  }, [visibleWindows]);

  const unreadCount = notifications.filter((n) => !n.read).length;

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
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });

  const handleAppClick = (e: React.MouseEvent, appId: AppId) => {
    closeAllFlyouts();
    if (e.shiftKey && APP_REGISTRY[appId].allowMultiInstance) {
      openApp(appId, undefined, true);
      return;
    }
    const win = visibleWindows.find((w) => w.appId === appId);
    if (!win) {
      openApp(appId);
      return;
    }
    if (win.isMinimized) {
      focusWindow(win.id);
      return;
    }
    if (win.id === activeWindowId) {
      minimizeWindow(win.id);
      return;
    }
    focusWindow(win.id);
  };

  const cycleLanguage = () => {
    const order: Language[] = ['ar', 'en', 'fr'];
    const next = order[(order.indexOf(settings.language) + 1) % order.length];
    updateSettings({ language: next });
  };

  const toggleFlyout = (setter: React.Dispatch<React.SetStateAction<boolean>>, current: boolean) => {
    closeAllFlyouts();
    if (!current) setter(true);
  };

  return (
    <footer
      aria-label="Taskbar"
      className="fixed bottom-0 inset-x-0 z-50 h-12 px-2 sm:px-3 win-taskbar border-t border-slate-900/10 dark:border-white/10 text-slate-900 dark:text-slate-100 flex items-center justify-between gap-2 select-none"
    >
      {/* Left/Start Utility: Widgets button */}
      <div className="hidden sm:flex items-center gap-1 shrink-0 min-w-[120px]">
        <button
          type="button"
          onClick={() => toggleFlyout(setWidgetsOpen, widgetsOpen)}
          title={s.widgets}
          aria-label={s.widgets}
          className={`h-9 px-2.5 rounded-lg flex items-center gap-1.5 text-xs font-medium transition-colors cursor-pointer ${
            widgetsOpen
              ? 'bg-slate-900/10 dark:bg-white/15'
              : 'hover:bg-slate-900/8 dark:hover:bg-white/10'
          }`}
        >
          <LayoutPanelLeft className="w-4 h-4 text-sky-600 dark:text-sky-400" />
          <span className="hidden md:inline text-slate-700 dark:text-slate-200">{s.widgets}</span>
        </button>
      </div>

      {/* Center / Start-Aligned Main Icons */}
      <div
        className={`flex items-center gap-1 overflow-x-auto max-w-full ${
          settings.taskbarAlign === 'center' ? 'mx-auto' : 'flex-1 justify-start'
        }`}
      >
        {/* Windows 11 4-pane Start button */}
        <button
          type="button"
          onClick={() => toggleFlyout(setStartOpen, startOpen)}
          title={s.start}
          aria-label={s.start}
          className={`h-10 w-10 rounded-lg flex items-center justify-center transition-colors cursor-pointer shrink-0 ${
            startOpen
              ? 'bg-slate-900/12 dark:bg-white/16'
              : 'hover:bg-slate-900/8 dark:hover:bg-white/10'
          }`}
        >
          <svg viewBox="0 0 24 24" className="w-5 h-5" aria-hidden="true">
            <rect x="2" y="2" width="9" height="9" rx="1.4" fill="#0078d4" />
            <rect x="13" y="2" width="9" height="9" rx="1.4" fill="#0078d4" />
            <rect x="2" y="13" width="9" height="9" rx="1.4" fill="#0078d4" />
            <rect x="13" y="13" width="9" height="9" rx="1.4" fill="#0078d4" />
          </svg>
        </button>

        {/* Search */}
        <button
          type="button"
          onClick={() => {
            closeAllFlyouts();
            setLauncherOpen(true);
          }}
          title={`${s.search} (Ctrl+K)`}
          aria-label={s.search}
          className="h-10 px-2.5 lg:px-3 rounded-lg flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300 bg-white/55 dark:bg-white/8 hover:bg-white/80 dark:hover:bg-white/14 border border-slate-900/8 dark:border-white/10 transition-colors cursor-pointer shrink-0"
        >
          <Search className="w-4 h-4" />
          <span className="hidden lg:inline">{s.search}</span>
        </button>

        {/* Task View (Virtual Desktops) */}
        <button
          type="button"
          onClick={() => toggleFlyout(setTaskViewOpen, taskViewOpen)}
          title={s.taskView}
          aria-label={s.taskView}
          className={`h-10 w-10 rounded-lg flex items-center justify-center transition-colors cursor-pointer shrink-0 ${
            taskViewOpen
              ? 'bg-slate-900/12 dark:bg-white/16'
              : 'hover:bg-slate-900/8 dark:hover:bg-white/10'
          }`}
        >
          <LayoutGrid className="w-4 h-4 text-slate-700 dark:text-slate-200" />
        </button>

        <span className="h-5 w-px bg-slate-900/10 dark:bg-white/10 mx-0.5 shrink-0" aria-hidden="true" />

        {/* Pinned & Running Apps */}
        {taskbarApps.map((appId) => {
          const matching = visibleWindows.filter((w) => w.appId === appId);
          const isOpen = matching.length > 0;
          const isActive = matching.some((w) => w.id === activeWindowId && !w.isMinimized);
          const label = getAppLabel(appId, settings.language);

          return (
            <button
              key={appId}
              type="button"
              onClick={(e) => handleAppClick(e, appId)}
              title={APP_REGISTRY[appId].allowMultiInstance ? `${label} (Shift+Click)` : label}
              aria-label={label}
              className={`group relative h-10 w-10 rounded-lg flex items-center justify-center transition-colors cursor-pointer shrink-0 ${
                isActive
                  ? 'bg-slate-900/10 dark:bg-white/14'
                  : 'hover:bg-slate-900/8 dark:hover:bg-white/10'
              }`}
            >
              <AppIcon appId={appId} size="md" />
              {isOpen && (
                <span
                  className={`absolute bottom-0.5 h-0.5 rounded-full transition-all duration-150 ${
                    isActive ? 'w-4' : 'w-1.5 bg-slate-500 dark:bg-slate-400'
                  }`}
                  style={isActive ? { backgroundColor: 'var(--os-accent)' } : undefined}
                />
              )}
            </button>
          );
        })}
      </div>

      {/* System Tray */}
      <div className="flex items-center gap-0.5 shrink-0">
        {/* Language Toggle */}
        <button
          type="button"
          onClick={cycleLanguage}
          title={s.toggleLang}
          className="hidden sm:flex h-9 px-2 rounded-lg items-center text-[11px] font-semibold uppercase hover:bg-slate-900/8 dark:hover:bg-white/10 cursor-pointer transition-colors"
        >
          {settings.language}
        </button>

        {/* Quick Settings / Control Center Trigger */}
        <button
          type="button"
          onClick={() => toggleFlyout(setQuickSettingsOpen, quickSettingsOpen)}
          title={s.quickSettings}
          aria-label={s.quickSettings}
          className={`h-9 px-2 rounded-lg flex items-center gap-1.5 transition-colors cursor-pointer ${
            quickSettingsOpen
              ? 'bg-slate-900/12 dark:bg-white/16'
              : 'hover:bg-slate-900/8 dark:hover:bg-white/10'
          }`}
        >
          {settings.theme === 'dark' ? (
            <Moon className="w-3.5 h-3.5 text-slate-600 dark:text-slate-300" />
          ) : (
            <Sun className="w-3.5 h-3.5 text-slate-600 dark:text-slate-300" />
          )}
          {settings.muted ? (
            <VolumeX className="w-3.5 h-3.5 text-rose-500" />
          ) : (
            <Volume2 className="w-3.5 h-3.5 text-slate-600 dark:text-slate-300" />
          )}
          {settings.dnd && <BellOff className="w-3.5 h-3.5 text-amber-500" />}
          <SlidersHorizontal className="w-3 h-3 text-slate-500 hidden md:block" />
        </button>

        {/* Clock & Calendar / Notifications Trigger */}
        <button
          type="button"
          onClick={() => toggleFlyout(setCalendarFlyoutOpen, calendarFlyoutOpen)}
          aria-label={s.notifications}
          className={`relative h-9 px-2.5 rounded-lg flex flex-col items-end justify-center leading-tight transition-colors cursor-pointer ${
            calendarFlyoutOpen
              ? 'bg-slate-900/12 dark:bg-white/16'
              : 'hover:bg-slate-900/8 dark:hover:bg-white/10'
          }`}
        >
          <span className="text-[11px] font-medium font-mono-tabular">{timeStr}</span>
          <span className="hidden sm:inline text-[10px] text-slate-600 dark:text-slate-400 font-mono-tabular">
            {dateStr}
          </span>
          {unreadCount > 0 && (
            <span className="w-2 h-2 rounded-full bg-rose-500 absolute top-1 start-1" />
          )}
        </button>
      </div>
    </footer>
  );
};
