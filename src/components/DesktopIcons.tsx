import React from 'react';
import { AppId } from '../types';
import { useOS } from '../context/OSContext';
import { useCustomApps } from '../context/CustomAppsContext';
import { ALL_APP_IDS, APP_REGISTRY, getAppLabel } from '../engine/appRegistry';
import { getCustomAppDisplayName } from '../engine/customApps';
import { AppIcon } from './AppIcon';
import { CustomAppIcon } from './CustomAppIcon';

export const DesktopIcons: React.FC = () => {
  const { settings, openApp } = useOS();
  const { apps: customApps } = useCustomApps();

  if (!settings.showDesktopIcons) return null;

  const desktopApps: AppId[] = ALL_APP_IDS.filter((id) => APP_REGISTRY[id].showOnDesktop);
  const pinnedCustomApps = customApps.filter((a) => a.pinnedOnDesktop);

  return (
    <div className="fixed top-[calc(48px+env(safe-area-inset-top,0px))] start-3 end-3 sm:start-4 sm:end-4 bottom-[calc(84px+env(safe-area-inset-bottom,0px))] z-10 grid grid-flow-row sm:grid-flow-col grid-cols-4 sm:grid-cols-none sm:auto-cols-[92px] sm:grid-rows-[repeat(auto-fill,94px)] content-start gap-2 sm:gap-2.5 select-none overflow-y-auto os-scroll sm:overflow-hidden">
      {desktopApps.map((appId) => {
        const label = getAppLabel(appId, settings.language);
        return (
          <button
            key={appId}
            type="button"
            onDoubleClick={() => openApp(appId)}
            onClick={(e) => {
              if (window.matchMedia('(pointer: coarse)').matches || window.innerWidth < 768) {
                e.preventDefault();
                openApp(appId);
              }
            }}
            className="w-full sm:w-[88px] py-2 px-1.5 rounded-[18px] flex flex-col items-center gap-1.5 hover:bg-white/14 active:scale-95 focus-visible:bg-white/22 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-white/60 transition-all duration-150 cursor-pointer"
          >
            <AppIcon appId={appId} size="lg" />
            <span className="text-[11px] font-medium text-white leading-tight text-center drop-shadow-[0_1px_4px_rgba(0,0,0,0.85)] line-clamp-2">
              {label}
            </span>
          </button>
        );
      })}

      {pinnedCustomApps.map((app) => {
        const label = getCustomAppDisplayName(app, settings.language);
        return (
          <button
            key={app.id}
            type="button"
            onDoubleClick={() => openApp('customapp', { customAppId: app.id }, true)}
            onClick={(e) => {
              if (window.matchMedia('(pointer: coarse)').matches || window.innerWidth < 768) {
                e.preventDefault();
                openApp('customapp', { customAppId: app.id }, true);
              }
            }}
            className="relative w-full sm:w-[88px] py-2 px-1.5 rounded-[18px] flex flex-col items-center gap-1.5 hover:bg-white/14 active:scale-95 focus-visible:bg-white/22 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-white/60 transition-all duration-150 cursor-pointer"
          >
            <CustomAppIcon icon={app.icon} color={app.color} size="lg" />
            {app.lastError && (
              <span
                title={app.lastError}
                className="w-2.5 h-2.5 rounded-full bg-rose-500 ring-2 ring-white absolute top-1.5 end-3.5"
              />
            )}
            <span className="text-[11px] font-medium text-white leading-tight text-center drop-shadow-[0_1px_4px_rgba(0,0,0,0.85)] line-clamp-2">
              {label}
            </span>
          </button>
        );
      })}
    </div>
  );
};

