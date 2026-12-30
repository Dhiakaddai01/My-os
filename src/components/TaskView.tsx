import React, { useState } from 'react';
import { Image, Plus, X } from 'lucide-react';
import { useOS } from '../context/OSContext';
import { useWin11 } from '../context/Win11Context';
import { WALLPAPERS } from '../data/wallpapers';
import { getAppLabel, useStrings } from '../i18n';
import { AppIcon } from './AppIcon';

export const TaskView: React.FC = () => {
  const {
    settings,
    windows,
    visibleWindows,
    activeWindowId,
    focusWindow,
    closeWindow,
    moveWindowToWorkspace,
    switchWorkspace,
    addWorkspace,
    removeWorkspace,
    taskViewOpen,
    setTaskViewOpen,
  } = useOS();
  const { workspaceWallpapers, setWorkspaceWallpaper } = useWin11();
  const s = useStrings(settings.language);
  const [dragWinId, setDragWinId] = useState<string | null>(null);

  if (!taskViewOpen) return null;

  const wsName = (ws: (typeof settings.workspaces)[number]) =>
    settings.language === 'ar'
      ? ws.nameAr
      : settings.language === 'fr'
        ? ws.nameFr || ws.nameEn
        : ws.nameEn;

  const cycleWallpaper = (wsId: string) => {
    const current = workspaceWallpapers[wsId] || settings.wallpaperId;
    const idx = WALLPAPERS.findIndex((w) => w.id === current);
    const next = WALLPAPERS[(idx + 1) % WALLPAPERS.length];
    setWorkspaceWallpaper(wsId, next.id);
  };

  return (
    <div
      className="fixed inset-0 z-[72] flex flex-col justify-between p-6 pb-20 bg-slate-950/60 backdrop-blur-xl text-white"
      onClick={() => setTaskViewOpen(false)}
    >
      {/* Active Desktop Windows (Draggable to Virtual Desktops #10) */}
      <div className="max-w-5xl w-full mx-auto flex-1 flex flex-col justify-center">
        {visibleWindows.length === 0 ? (
          <p className="text-center text-sm text-white/70">{s.noOpenWindows}</p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {visibleWindows.map((win) => (
              <div
                key={win.id}
                draggable
                onDragStart={() => setDragWinId(win.id)}
                onDragEnd={() => setDragWinId(null)}
                onClick={(e) => {
                  e.stopPropagation();
                  focusWindow(win.id);
                  setTaskViewOpen(false);
                }}
                className={`group p-4 rounded-2xl bg-white/10 hover:bg-white/18 border transition-all cursor-grab active:cursor-grabbing flex flex-col gap-3 ${
                  win.id === activeWindowId ? 'border-sky-400 ring-2 ring-sky-400/30' : 'border-white/15'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <AppIcon appId={win.appId} size="sm" />
                    <span className="text-sm font-medium truncate">
                      {getAppLabel(win.appId, settings.language)}
                      {win.instanceNumber > 1 ? ` #${win.instanceNumber}` : ''}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      closeWindow(win.id);
                    }}
                    className="p-1 rounded-md opacity-70 hover:opacity-100 hover:bg-rose-600 cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
                <div className="h-24 rounded-xl bg-slate-900/50 border border-white/10 flex items-center justify-center text-xs text-white/60 font-mono-tabular">
                  {win.isMaximized ? 'Fullscreen' : `${Math.round(win.width)} × ${Math.round(win.height)}`}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Virtual Desktops Strip with Drop Target & Per-Workspace Wallpaper (#4, #10) */}
      <div
        onClick={(e) => e.stopPropagation()}
        className="max-w-5xl w-full mx-auto flex items-center gap-3 overflow-x-auto py-2"
      >
        {settings.workspaces.map((ws) => {
          const active = ws.id === settings.activeWorkspaceId;
          const count = windows.filter((w) => w.workspaceId === ws.id).length;
          const wpId = workspaceWallpapers[ws.id] || settings.wallpaperId;
          const wp = WALLPAPERS.find((w) => w.id === wpId) || WALLPAPERS[0];

          return (
            <div
              key={ws.id}
              onDragOver={(e) => {
                if (dragWinId) e.preventDefault();
              }}
              onDrop={(e) => {
                e.preventDefault();
                if (dragWinId) {
                  moveWindowToWorkspace(dragWinId, ws.id);
                  setDragWinId(null);
                }
              }}
              onClick={() => switchWorkspace(ws.id)}
              className={`group relative min-w-[180px] rounded-2xl border overflow-hidden transition-all cursor-pointer shrink-0 ${
                active
                  ? 'border-sky-400 ring-2 ring-sky-400/40'
                  : dragWinId
                    ? 'border-dashed border-sky-300 bg-sky-500/20'
                    : 'border-white/20 hover:border-white/40'
              }`}
            >
              <div
                className="h-12 w-full relative"
                style={{ background: wp.fallbackGradient }}
              >
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    cycleWallpaper(ws.id);
                  }}
                  title={settings.language === 'ar' ? 'تغيير خلفية سطح المكتب' : 'Change desktop wallpaper'}
                  className="absolute top-1.5 start-1.5 p-1 rounded-full bg-black/45 hover:bg-black/70 text-white cursor-pointer"
                >
                  <Image className="w-3 h-3" />
                </button>
                {settings.workspaces.length > 1 && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      removeWorkspace(ws.id);
                    }}
                    className="absolute top-1.5 end-1.5 p-1 rounded-full bg-black/45 hover:bg-rose-600 text-white cursor-pointer"
                  >
                    <X className="w-3 h-3" />
                  </button>
                )}
              </div>
              <div className="px-3 py-2 bg-slate-900/80 backdrop-blur-md">
                <div className="text-xs font-semibold truncate">{wsName(ws)}</div>
                <div className="text-[10px] text-white/65 font-mono-tabular">
                  {count} {s.itemsCount} · {settings.language === 'ar' ? wp.nameAr : wp.nameEn}
                </div>
              </div>
            </div>
          );
        })}

        {settings.workspaces.length < 6 && (
          <button
            type="button"
            onClick={addWorkspace}
            className="min-w-[140px] h-[94px] px-4 rounded-2xl border border-dashed border-white/30 hover:bg-white/10 flex items-center justify-center gap-1.5 text-xs font-medium cursor-pointer shrink-0"
          >
            <Plus className="w-4 h-4" />
            <span>{s.newDesktop}</span>
          </button>
        )}
      </div>
    </div>
  );
};
