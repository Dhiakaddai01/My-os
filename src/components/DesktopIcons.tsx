import React from 'react';
import { AppId } from '../types';
import { useOS } from '../context/OSContext';
import { getAppLabel } from '../i18n';
import { AppIcon } from './AppIcon';

const DESKTOP_APPS: AppId[] = ['files', 'notes', 'tasks', 'calendar', 'terminal', 'settings'];

export const DesktopIcons: React.FC = () => {
  const { settings, openApp } = useOS();

  if (!settings.showDesktopIcons) return null;

  return (
    <div className="fixed top-14 start-4 z-10 grid grid-flow-col grid-rows-4 gap-3 sm:grid-flow-row sm:grid-cols-1 sm:gap-2.5 select-none">
      {DESKTOP_APPS.map((appId) => {
        const label = getAppLabel(appId, settings.language);
        return (
          <button
            key={appId}
            type="button"
            onDoubleClick={() => openApp(appId)}
            onClick={(e) => {
              // Single tap on touch/mobile opens immediately
              if (window.matchMedia('(pointer: coarse)').matches || window.innerWidth < 768) {
                e.preventDefault();
                openApp(appId);
              }
            }}
            className="w-[76px] py-2 px-1 rounded-xl flex flex-col items-center gap-1.5 hover:bg-white/15 focus-visible:bg-white/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60 transition-colors cursor-pointer"
          >
            <AppIcon appId={appId} size="lg" />
            <span className="text-[11px] font-medium text-white leading-tight text-center drop-shadow-[0_1px_2px_rgba(0,0,0,0.85)] line-clamp-2">
              {label}
            </span>
          </button>
        );
      })}
    </div>
  );
};
