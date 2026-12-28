import React from 'react';
import { AppId } from '../types';
import { useOS } from '../context/OSContext';
import { ALL_APP_IDS, APP_REGISTRY, getAppLabel } from '../engine/appRegistry';
import { AppIcon } from './AppIcon';

export const DesktopIcons: React.FC = () => {
  const { settings, openApp } = useOS();

  if (!settings.showDesktopIcons) return null;

  const desktopApps: AppId[] = ALL_APP_IDS.filter((id) => APP_REGISTRY[id].showOnDesktop);

  return (
    <div className="fixed top-3 start-3 bottom-14 z-10 grid grid-flow-col auto-cols-[84px] grid-rows-[repeat(auto-fill,82px)] gap-1.5 select-none overflow-hidden">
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
            className="w-[82px] py-2 px-1.5 rounded-lg flex flex-col items-center gap-1.5 hover:bg-white/15 focus-visible:bg-white/22 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-white/60 transition-colors cursor-pointer"
          >
            <AppIcon appId={appId} size="lg" />
            <span className="text-[11px] font-medium text-white leading-tight text-center drop-shadow-[0_1px_3px_rgba(0,0,0,0.9)] line-clamp-2">
              {label}
            </span>
          </button>
        );
      })}
    </div>
  );
};
