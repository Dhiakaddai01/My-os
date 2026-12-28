import React from 'react';
import { useOS } from '../context/OSContext';
import { getAppLabel, useStrings } from '../i18n';
import { AppIcon } from './AppIcon';

export const WindowSwitcher: React.FC = () => {
  const { settings, visibleWindows, activeWindowId, focusWindow, switcherOpen, setSwitcherOpen } =
    useOS();
  const s = useStrings(settings.language);

  if (!switcherOpen || visibleWindows.length === 0) return null;

  return (
    <div
      className="fixed inset-0 z-[95] flex items-center justify-center p-4 bg-slate-950/40 backdrop-blur-xs"
      onClick={() => setSwitcherOpen(false)}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="max-w-2xl w-full rounded-2xl bg-white/95 dark:bg-slate-900/95 border border-slate-200 dark:border-slate-700 shadow-2xl p-5"
      >
        <div className="text-xs font-medium text-slate-500 dark:text-slate-400 mb-3">
          {s.windowSwitcher}
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2.5">
          {visibleWindows.map((win) => {
            const active = win.id === activeWindowId;
            return (
              <button
                key={win.id}
                type="button"
                onClick={() => {
                  focusWindow(win.id);
                  setSwitcherOpen(false);
                }}
                className={`p-3 rounded-xl flex flex-col items-center gap-2 border transition-colors cursor-pointer ${
                  active
                    ? 'border-blue-500 bg-blue-500/10'
                    : 'border-slate-200 dark:border-slate-800 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                <AppIcon appId={win.appId} size="lg" />
                <span className="text-xs font-medium text-slate-900 dark:text-slate-100 truncate max-w-full">
                  {getAppLabel(win.appId, settings.language)}
                  {win.instanceNumber > 1 ? ` #${win.instanceNumber}` : ''}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};
