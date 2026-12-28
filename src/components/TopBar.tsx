import React, { useEffect, useState } from 'react';
import { Bell, Globe, LayoutGrid, Moon, Search, Sun } from 'lucide-react';
import { useOS } from '../context/OSContext';
import { getAppLabel, useStrings } from '../i18n';

export const TopBar: React.FC = () => {
  const {
    settings,
    updateSettings,
    visibleWindows,
    activeWindowId,
    setLauncherOpen,
    switchWorkspace,
    tileCurrentWorkspace,
    notifications,
    notificationCenterOpen,
    setNotificationCenterOpen,
  } = useOS();
  const s = useStrings(settings.language);
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 10000);
    return () => window.clearInterval(timer);
  }, []);

  const activeWindow = visibleWindows.find((w) => w.id === activeWindowId);
  const activeLabel = activeWindow
    ? getAppLabel(activeWindow.appId, settings.language)
    : s.desktop;
  const unreadCount = notifications.filter((n) => !n.read).length;

  const locale = settings.language === 'ar' ? 'ar-SA-u-nu-latn' : 'en-US';
  const timeStr = now.toLocaleTimeString(locale, {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
  const dateStr = now.toLocaleDateString(locale, {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  });

  return (
    <header className="fixed top-0 inset-x-0 z-50 h-9 px-3 flex items-center justify-between gap-2 bg-white/75 dark:bg-slate-950/75 backdrop-blur-xl border-b border-slate-900/10 dark:border-white/10 text-slate-900 dark:text-slate-100 select-none">
      {/* Start zone: Brand, active window, workspaces */}
      <div className="flex items-center gap-2.5 min-w-0">
        <button
          type="button"
          onClick={() => setLauncherOpen(true)}
          className="text-sm font-semibold tracking-tight whitespace-nowrap shrink-0 hover:opacity-80 transition-opacity cursor-pointer"
          style={{ fontFamily: 'var(--font-latin)' }}
        >
          My-os
        </button>
        <span className="hidden sm:block h-3.5 w-px bg-slate-900/15 dark:bg-white/15 shrink-0" aria-hidden="true" />
        <span className="hidden sm:inline text-xs font-medium text-slate-700 dark:text-slate-300 truncate max-w-[110px]">
          {activeLabel}
        </span>

        {/* Virtual Workspaces Switcher */}
        <div className="flex items-center gap-0.5 p-0.5 rounded-md bg-slate-900/8 dark:bg-white/10 shrink-0">
          {settings.workspaces.map((ws, idx) => {
            const active = ws.id === settings.activeWorkspaceId;
            return (
              <button
                key={ws.id}
                type="button"
                onClick={() => switchWorkspace(ws.id)}
                title={`${settings.language === 'ar' ? ws.nameAr : ws.nameEn} (Ctrl+${idx + 1})`}
                className={`h-5 px-2 rounded text-[11px] font-medium transition-colors cursor-pointer whitespace-nowrap ${
                  active
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <span className="md:hidden font-mono-tabular">{idx + 1}</span>
                <span className="hidden md:inline">
                  {settings.language === 'ar' ? ws.nameAr : ws.nameEn}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* End zone: Tile, Search, Notifications, Language, Theme, Clock */}
      <div className="flex items-center gap-1 shrink-0">
        {visibleWindows.some((w) => !w.isMinimized) && (
          <button
            type="button"
            onClick={tileCurrentWorkspace}
            title={`${s.tileWindows} (Alt+T)`}
            aria-label={s.tileWindows}
            className="hidden sm:flex h-6 w-6 rounded-md items-center justify-center text-slate-700 dark:text-slate-300 hover:bg-slate-900/10 dark:hover:bg-white/10 transition-colors cursor-pointer shrink-0"
          >
            <LayoutGrid className="w-3.5 h-3.5" />
          </button>
        )}

        <button
          type="button"
          onClick={() => setLauncherOpen(true)}
          aria-label={s.search}
          className="h-6 px-2 rounded-md flex items-center gap-1.5 text-xs text-slate-700 dark:text-slate-300 hover:bg-slate-900/10 dark:hover:bg-white/10 transition-colors cursor-pointer whitespace-nowrap shrink-0"
        >
          <Search className="w-3.5 h-3.5" />
          <span className="hidden lg:inline">{s.search}</span>
          <span className="hidden xl:inline text-[11px] opacity-60 font-mono-tabular">Ctrl+K</span>
        </button>

        <button
          type="button"
          onClick={() => setNotificationCenterOpen((p) => !p)}
          aria-label={s.notifications}
          title={s.notifications}
          className={`relative h-6 w-6 rounded-md flex items-center justify-center transition-colors cursor-pointer shrink-0 ${
            notificationCenterOpen
              ? 'bg-slate-900/15 dark:bg-white/15 text-slate-900 dark:text-white'
              : 'text-slate-700 dark:text-slate-300 hover:bg-slate-900/10 dark:hover:bg-white/10'
          }`}
        >
          <Bell className="w-3.5 h-3.5" />
          {unreadCount > 0 && (
            <span className="w-2 h-2 rounded-full bg-rose-500 absolute top-0.5 end-0.5" />
          )}
        </button>

        <button
          type="button"
          onClick={() => updateSettings({ language: settings.language === 'ar' ? 'en' : 'ar' })}
          aria-label={s.toggleLang}
          title={s.toggleLang}
          className="h-6 px-1.5 rounded-md flex items-center gap-1 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-900/10 dark:hover:bg-white/10 transition-colors cursor-pointer whitespace-nowrap shrink-0"
        >
          <Globe className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">{settings.language === 'ar' ? 'EN' : 'AR'}</span>
        </button>

        <button
          type="button"
          onClick={() => updateSettings({ theme: settings.theme === 'dark' ? 'light' : 'dark' })}
          aria-label={s.toggleTheme}
          title={s.toggleTheme}
          className="h-6 w-6 rounded-md flex items-center justify-center text-slate-700 dark:text-slate-300 hover:bg-slate-900/10 dark:hover:bg-white/10 transition-colors cursor-pointer shrink-0"
        >
          {settings.theme === 'dark' ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
        </button>

        <span className="hidden sm:block h-3.5 w-px bg-slate-900/15 dark:bg-white/15 mx-0.5 shrink-0" aria-hidden="true" />

        <div className="flex items-center gap-2 text-xs text-slate-800 dark:text-slate-200 whitespace-nowrap shrink-0">
          <span className="hidden md:inline text-slate-600 dark:text-slate-400">{dateStr}</span>
          <span className="font-mono-tabular font-medium">{timeStr}</span>
        </div>
      </div>
    </header>
  );
};
