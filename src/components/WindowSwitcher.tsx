import React from 'react';
import { X } from 'lucide-react';
import { useOS } from '../context/OSContext';
import { useCustomApps } from '../context/CustomAppsContext';
import { getCustomAppDisplayName } from '../engine/customApps';
import { getAppLabel, useStrings } from '../i18n';
import { AppIcon } from './AppIcon';
import { CustomAppIcon } from './CustomAppIcon';

export const WindowSwitcher: React.FC = () => {
  const {
    settings,
    visibleWindows,
    activeWindowId,
    focusWindow,
    closeWindow,
    switcherOpen,
    setSwitcherOpen,
  } = useOS();
  const { getAppById } = useCustomApps();
  const s = useStrings(settings.language);

  if (!switcherOpen || visibleWindows.length === 0) return null;

  return (
    <div
      className="fixed inset-0 z-[95] flex items-center justify-center p-4 bg-slate-950/50 backdrop-blur-md"
      onClick={() => setSwitcherOpen(false)}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="max-w-3xl w-full rounded-[28px] ios-glass border border-white/45 dark:border-white/15 shadow-2xl p-5 text-slate-900 dark:text-slate-100"
      >
        <div className="flex items-center justify-between mb-3.5">
          <span className="text-xs font-semibold">{s.windowSwitcher}</span>
          <span className="text-[10px] font-mono text-slate-500 dark:text-slate-400">
            {visibleWindows.length} active
          </span>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
          {visibleWindows.map((win) => {
            const active = win.id === activeWindowId;
            const customApp = win.appId === 'customapp' ? getAppById(win.payload?.customAppId) : undefined;
            const title = customApp
              ? getCustomAppDisplayName(customApp, settings.language)
              : `${getAppLabel(win.appId, settings.language)}${win.instanceNumber > 1 ? ` #${win.instanceNumber}` : ''}`;

            return (
              <div
                key={win.id}
                onClick={() => {
                  focusWindow(win.id);
                  setSwitcherOpen(false);
                }}
                className={`group relative p-3 rounded-2xl flex flex-col gap-2 border transition-all cursor-pointer ${
                  active
                    ? 'border-sky-500 bg-sky-500/15 ring-2 ring-sky-500/25'
                    : 'border-white/30 dark:border-white/10 bg-white/50 dark:bg-white/6 hover:bg-white/80 dark:hover:bg-white/12'
                }`}
              >
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    closeWindow(win.id);
                  }}
                  className="absolute top-2 end-2 p-1 rounded-full opacity-0 group-hover:opacity-100 hover:bg-rose-500 hover:text-white transition-all cursor-pointer"
                >
                  <X className="w-3 h-3" />
                </button>
                <div className="flex items-center gap-2 min-w-0">
                  {customApp ? (
                    <CustomAppIcon icon={customApp.icon} color={customApp.color} size="sm" />
                  ) : (
                    <AppIcon appId={win.appId} size="sm" />
                  )}
                  <span className="text-[11px] font-semibold truncate">{title}</span>
                </div>
                <div className="h-14 rounded-xl bg-slate-900/10 dark:bg-slate-950/50 border border-white/15 flex items-center justify-center text-[10px] font-mono text-slate-500 dark:text-slate-400">
                  {win.isMinimized
                    ? 'Minimized'
                    : win.isMaximized
                      ? 'Fullscreen'
                      : `${Math.round(win.width)} × ${Math.round(win.height)}`}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
