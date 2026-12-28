import React from 'react';
import { Plus, X } from 'lucide-react';
import { useOS } from '../context/OSContext';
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
    switchWorkspace,
    addWorkspace,
    removeWorkspace,
    taskViewOpen,
    setTaskViewOpen,
  } = useOS();
  const s = useStrings(settings.language);

  if (!taskViewOpen) return null;

  const wsName = (ws: (typeof settings.workspaces)[number]) =>
    settings.language === 'ar'
      ? ws.nameAr
      : settings.language === 'fr'
        ? ws.nameFr || ws.nameEn
        : ws.nameEn;

  return (
    <div
      className="fixed inset-0 z-[72] flex flex-col justify-between p-6 pb-16 bg-slate-950/55 backdrop-blur-xl text-white"
      onClick={() => setTaskViewOpen(false)}
    >
      {/* Active Desktop Windows */}
      <div className="max-w-5xl w-full mx-auto flex-1 flex flex-col justify-center">
        {visibleWindows.length === 0 ? (
          <p className="text-center text-sm text-white/70">{s.noOpenWindows}</p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {visibleWindows.map((win) => (
              <div
                key={win.id}
                onClick={(e) => {
                  e.stopPropagation();
                  focusWindow(win.id);
                  setTaskViewOpen(false);
                }}
                className={`group p-4 rounded-xl bg-white/10 hover:bg-white/18 border transition-all cursor-pointer flex flex-col gap-3 ${
                  win.id === activeWindowId ? 'border-blue-400 ring-2 ring-blue-400/30' : 'border-white/15'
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
                <div className="h-24 rounded-lg bg-slate-900/50 border border-white/10 flex items-center justify-center text-xs text-white/60 font-mono-tabular">
                  {win.isMaximized ? 'Fullscreen' : `${Math.round(win.width)} × ${Math.round(win.height)}`}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Virtual Desktops Strip */}
      <div
        onClick={(e) => e.stopPropagation()}
        className="max-w-5xl w-full mx-auto flex items-center gap-3 overflow-x-auto py-2"
      >
        {settings.workspaces.map((ws) => {
          const active = ws.id === settings.activeWorkspaceId;
          const count = windows.filter((w) => w.workspaceId === ws.id).length;
          return (
            <div
              key={ws.id}
              onClick={() => switchWorkspace(ws.id)}
              className={`group relative min-w-[160px] px-4 py-3 rounded-xl border transition-all cursor-pointer shrink-0 ${
                active
                  ? 'bg-blue-600/35 border-blue-400'
                  : 'bg-white/10 border-white/15 hover:bg-white/18'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold">{wsName(ws)}</span>
                {settings.workspaces.length > 1 && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      removeWorkspace(ws.id);
                    }}
                    className="p-0.5 rounded opacity-60 hover:opacity-100 hover:bg-rose-600 cursor-pointer"
                  >
                    <X className="w-3 h-3" />
                  </button>
                )}
              </div>
              <div className="text-[11px] text-white/70 mt-1 font-mono-tabular">
                {count} {s.itemsCount}
              </div>
            </div>
          );
        })}

        {settings.workspaces.length < 6 && (
          <button
            type="button"
            onClick={addWorkspace}
            className="min-w-[140px] px-4 py-3 rounded-xl border border-dashed border-white/30 hover:bg-white/10 flex items-center justify-center gap-1.5 text-xs font-medium cursor-pointer shrink-0"
          >
            <Plus className="w-4 h-4" />
            <span>{s.newDesktop}</span>
          </button>
        )}
      </div>
    </div>
  );
};
