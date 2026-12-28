import React from 'react';
import { AppId } from '../types';
import { useOS } from '../context/OSContext';
import { getAppLabel } from '../i18n';
import { AppIcon } from './AppIcon';

const DOCK_APPS: AppId[] = [
  'files',
  'notes',
  'tasks',
  'calendar',
  'terminal',
  'calculator',
  'settings',
];

export const Dock: React.FC = () => {
  const { settings, windows, activeWindowId, openApp, focusWindow, minimizeWindow } = useOS();

  const handleClick = (appId: AppId) => {
    const win = windows.find((w) => w.appId === appId);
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

  return (
    <nav
      aria-label="Dock"
      className="fixed bottom-2.5 inset-x-0 z-50 flex justify-center px-3 pointer-events-none select-none"
    >
      <div className="pointer-events-auto flex items-end gap-1.5 sm:gap-2 px-2.5 py-2 rounded-2xl bg-white/75 dark:bg-slate-950/75 backdrop-blur-xl border border-slate-900/12 dark:border-white/12 shadow-xl max-w-full overflow-x-auto">
        {DOCK_APPS.map((appId) => {
          const win = windows.find((w) => w.appId === appId);
          const isOpen = Boolean(win);
          const isActive = win?.id === activeWindowId && !win?.isMinimized;
          const label = getAppLabel(appId, settings.language);

          return (
            <button
              key={appId}
              type="button"
              onClick={() => handleClick(appId)}
              title={label}
              aria-label={label}
              className="group relative flex flex-col items-center gap-1 px-0.5 transition-transform duration-150 ease-out hover:-translate-y-1 active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 rounded-xl cursor-pointer shrink-0"
            >
              <span className="pointer-events-none absolute -top-9 px-2.5 py-1 rounded-md bg-slate-900 text-white dark:bg-white dark:text-slate-900 text-[11px] font-medium whitespace-nowrap opacity-0 group-hover:opacity-100 transition-opacity duration-150 shadow-md">
                {label}
              </span>
              <AppIcon appId={appId} size="md" />
              <span
                className={`h-1 rounded-full transition-all duration-150 ${
                  isActive
                    ? 'w-3 bg-slate-900 dark:bg-white'
                    : isOpen
                      ? 'w-1 bg-slate-500 dark:bg-slate-400'
                      : 'w-1 bg-transparent'
                }`}
              />
            </button>
          );
        })}
      </div>
    </nav>
  );
};
