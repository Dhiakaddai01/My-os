import React from 'react';
import { AppId } from '../types';
import { useOS } from '../context/OSContext';
import { ALL_APP_IDS, APP_REGISTRY, getAppLabel } from '../engine/appRegistry';
import { AppIcon } from './AppIcon';

export const Dock: React.FC = () => {
  const { settings, visibleWindows, activeWindowId, openApp, focusWindow, minimizeWindow } = useOS();

  const dockApps: AppId[] = ALL_APP_IDS.filter((id) => APP_REGISTRY[id].showInDock);

  const handleClick = (e: React.MouseEvent, appId: AppId) => {
    const allowMulti = APP_REGISTRY[appId].allowMultiInstance;
    if (e.shiftKey && allowMulti) {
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

  return (
    <nav
      aria-label="Dock"
      className="fixed bottom-2.5 inset-x-0 z-50 flex justify-center px-3 pointer-events-none select-none"
    >
      <div className="pointer-events-auto flex items-end gap-1.5 sm:gap-2 px-2.5 py-2 rounded-2xl bg-white/75 dark:bg-slate-950/75 backdrop-blur-xl border border-slate-900/12 dark:border-white/12 shadow-xl max-w-full overflow-x-auto">
        {dockApps.map((appId) => {
          const matching = visibleWindows.filter((w) => w.appId === appId);
          const isOpen = matching.length > 0;
          const isActive = matching.some((w) => w.id === activeWindowId && !w.isMinimized);
          const label = getAppLabel(appId, settings.language);

          return (
            <button
              key={appId}
              type="button"
              onClick={(e) => handleClick(e, appId)}
              title={
                APP_REGISTRY[appId].allowMultiInstance
                  ? `${label} (Shift+Click)`
                  : label
              }
              aria-label={label}
              className="group relative flex flex-col items-center gap-1 px-0.5 transition-transform duration-150 ease-out hover:-translate-y-1 active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 rounded-xl cursor-pointer shrink-0"
            >
              <span className="pointer-events-none absolute -top-9 px-2.5 py-1 rounded-md bg-slate-900 text-white dark:bg-white dark:text-slate-900 text-[11px] font-medium whitespace-nowrap opacity-0 group-hover:opacity-100 transition-opacity duration-150 shadow-md">
                {label}
              </span>
              <AppIcon appId={appId} size="md" />
              <div className="flex items-center gap-0.5">
                <span
                  className={`h-1 rounded-full transition-all duration-150 ${
                    isActive
                      ? 'w-3 bg-slate-900 dark:bg-white'
                      : isOpen
                        ? 'w-1 bg-slate-500 dark:bg-slate-400'
                        : 'w-1 bg-transparent'
                  }`}
                />
                {matching.length > 1 && (
                  <span className="w-1 h-1 rounded-full bg-slate-400 dark:bg-slate-500" />
                )}
              </div>
            </button>
          );
        })}
      </div>
    </nav>
  );
};
