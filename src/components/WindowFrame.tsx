import React, { useRef, useState } from 'react';
import { Maximize2, Minimize2, Minus, RotateCw, X } from 'lucide-react';
import { SnapZone, WindowState } from '../types';
import { useOS } from '../context/OSContext';
import { APP_REGISTRY, getAppLabel } from '../engine/appRegistry';
import { detectSnapZone, getSnapRect } from '../engine/snapping';
import { useStrings } from '../i18n';
import { AppIcon } from './AppIcon';
import { WindowErrorBoundary } from './WindowErrorBoundary';

interface WindowFrameProps {
  win: WindowState;
  isActive: boolean;
  onSnapPreview: (zone: SnapZone) => void;
  children: React.ReactNode;
}

export const WindowFrame: React.FC<WindowFrameProps> = ({
  win,
  isActive,
  onSnapPreview,
  children,
}) => {
  const {
    settings,
    focusWindow,
    closeWindow,
    reloadWindow,
    minimizeWindow,
    toggleMaximizeWindow,
    moveWindow,
    resizeWindow,
    applyWindowRect,
    moveWindowToWorkspace,
  } = useOS();
  const s = useStrings(settings.language);
  const def = APP_REGISTRY[win.appId];
  const isRtl = settings.language === 'ar';

  const frameRef = useRef<HTMLElement>(null);
  const [dragOffset, setDragOffset] = useState<{ dx: number; dy: number } | null>(null);
  const dragStateRef = useRef<{
    startX: number;
    startY: number;
    origX: number;
    origY: number;
    snapZone: SnapZone;
  } | null>(null);

  const resizeStateRef = useRef<{
    startX: number;
    startY: number;
    origW: number;
    origH: number;
  } | null>(null);

  if (win.isMinimized) return null;

  const handleHeaderPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).closest('button, select')) return;
    focusWindow(win.id);
    if (win.isMaximized) return;

    e.currentTarget.setPointerCapture(e.pointerId);
    dragStateRef.current = {
      startX: e.clientX,
      startY: e.clientY,
      origX: win.x,
      origY: win.y,
      snapZone: null,
    };
  };

  const handleHeaderPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const drag = dragStateRef.current;
    if (!drag) return;
    const dx = e.clientX - drag.startX;
    const dy = e.clientY - drag.startY;
    setDragOffset({ dx, dy });

    const zone = detectSnapZone(e.clientX, e.clientY, window.innerWidth, window.innerHeight);
    drag.snapZone = zone;
    onSnapPreview(zone);
  };

  const handleHeaderPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    const drag = dragStateRef.current;
    if (!drag) return;
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // Ignore
    }
    const dx = e.clientX - drag.startX;
    const dy = e.clientY - drag.startY;

    if (drag.snapZone) {
      if (drag.snapZone === 'top') {
        toggleMaximizeWindow(win.id);
      } else {
        const rect = getSnapRect(drag.snapZone, window.innerWidth, window.innerHeight);
        applyWindowRect(win.id, rect.x, rect.y, rect.width, rect.height, false);
      }
    } else if (dx !== 0 || dy !== 0) {
      const nextX = Math.max(-win.width + 120, Math.min(window.innerWidth - 120, drag.origX + dx));
      const nextY = Math.max(36, Math.min(window.innerHeight - 96, drag.origY + dy));
      moveWindow(win.id, nextX, nextY);
    }

    onSnapPreview(null);
    setDragOffset(null);
    dragStateRef.current = null;
  };

  const handleResizePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    focusWindow(win.id);
    if (win.isMaximized) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    resizeStateRef.current = {
      startX: e.clientX,
      startY: e.clientY,
      origW: win.width,
      origH: win.height,
    };
  };

  const handleResizePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const rs = resizeStateRef.current;
    if (!rs) return;
    const dx = e.clientX - rs.startX;
    const dy = e.clientY - rs.startY;
    const nextW = Math.max(
      def.minWidth,
      Math.min(window.innerWidth - 16, rs.origW + (isRtl ? -dx : dx)),
    );
    const nextH = Math.max(def.minHeight, Math.min(window.innerHeight - 96, rs.origH + dy));
    resizeWindow(win.id, nextW, nextH);
  };

  const handleResizePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (resizeStateRef.current) {
      try {
        e.currentTarget.releasePointerCapture(e.pointerId);
      } catch {
        // Ignore
      }
      resizeStateRef.current = null;
    }
  };

  const tx = dragOffset ? dragOffset.dx : 0;
  const ty = dragOffset ? dragOffset.dy : 0;

  const frameStyle: React.CSSProperties = win.isMaximized
    ? {
        top: 36,
        left: 0,
        right: 0,
        bottom: 68,
        zIndex: win.zIndex,
      }
    : {
        top: 0,
        left: 0,
        width: win.width,
        height: win.height,
        zIndex: win.zIndex,
        transform: `translate3d(${win.x + tx}px, ${win.y + ty}px, 0)`,
        willChange: dragOffset ? 'transform' : 'auto',
      };

  const titleLabel =
    win.instanceNumber > 1
      ? `${getAppLabel(win.appId, settings.language)} #${win.instanceNumber}`
      : getAppLabel(win.appId, settings.language);

  return (
    <section
      ref={frameRef}
      style={frameStyle}
      dir={isRtl ? 'rtl' : 'ltr'}
      onPointerDown={() => {
        if (!isActive) focusWindow(win.id);
      }}
      className={`animate-window-pop fixed flex flex-col overflow-hidden bg-white dark:bg-slate-900 border ${
        win.isMaximized ? 'rounded-none border-x-0 border-t-0' : 'rounded-xl'
      } ${
        isActive
          ? 'border-slate-900/20 dark:border-white/20 shadow-2xl shadow-slate-950/35'
          : 'border-slate-900/12 dark:border-white/10 shadow-lg shadow-slate-950/20 opacity-95'
      }`}
    >
      {/* Window Title Bar */}
      <div
        onPointerDown={handleHeaderPointerDown}
        onPointerMove={handleHeaderPointerMove}
        onPointerUp={handleHeaderPointerUp}
        onDoubleClick={() => toggleMaximizeWindow(win.id)}
        className="h-11 px-3 flex items-center justify-between gap-2 bg-slate-50/95 dark:bg-slate-950/80 border-b border-slate-200/80 dark:border-slate-800 select-none shrink-0 touch-none cursor-grab active:cursor-grabbing"
      >
        <div className="flex items-center gap-2 min-w-0">
          <AppIcon appId={win.appId} size="sm" />
          <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
            {titleLabel}
          </h2>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          {/* Move to workspace selector */}
          <select
            value={win.workspaceId}
            onChange={(e) => moveWindowToWorkspace(win.id, e.target.value)}
            title={s.moveToWorkspace}
            aria-label={s.moveToWorkspace}
            className="hidden sm:block h-6 px-1.5 rounded text-[11px] bg-transparent hover:bg-slate-200/70 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-400 outline-none cursor-pointer"
          >
            {settings.workspaces.map((ws, i) => (
              <option key={ws.id} value={ws.id} className="bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100">
                {i + 1}. {settings.language === 'ar' ? ws.nameAr : ws.nameEn}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => reloadWindow(win.id)}
            title={s.reloadWindow}
            aria-label={s.reloadWindow}
            className="w-6 h-6 rounded-md flex items-center justify-center text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200/70 dark:hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <RotateCw className="w-3 h-3" />
          </button>

          <button
            type="button"
            onClick={() => minimizeWindow(win.id)}
            title={s.minimize}
            aria-label={s.minimize}
            className="w-7 h-7 rounded-md flex items-center justify-center text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white hover:bg-slate-200/70 dark:hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <Minus className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => toggleMaximizeWindow(win.id)}
            title={win.isMaximized ? s.restore : s.maximize}
            aria-label={win.isMaximized ? s.restore : s.maximize}
            className="w-7 h-7 rounded-md flex items-center justify-center text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white hover:bg-slate-200/70 dark:hover:bg-slate-800 transition-colors cursor-pointer"
          >
            {win.isMaximized ? (
              <Minimize2 className="w-3.5 h-3.5" />
            ) : (
              <Maximize2 className="w-3.5 h-3.5" />
            )}
          </button>
          <button
            type="button"
            onClick={() => closeWindow(win.id)}
            title={s.close}
            aria-label={s.close}
            className="w-7 h-7 rounded-md flex items-center justify-center text-slate-500 hover:text-white dark:text-slate-400 dark:hover:text-white hover:bg-rose-600 dark:hover:bg-rose-600 transition-colors cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* App Content wrapped in Error Boundary */}
      <div className="flex-1 min-h-0 flex flex-col bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 overflow-hidden">
        <WindowErrorBoundary
          key={win.reloadKey ?? 0}
          appLabel={titleLabel}
          reloadLabel={s.reloadWindow}
          closeLabel={s.close}
          onReload={() => reloadWindow(win.id)}
          onClose={() => closeWindow(win.id)}
        >
          {children}
        </WindowErrorBoundary>
      </div>

      {/* Resize Handle */}
      {!win.isMaximized && (
        <div
          onPointerDown={handleResizePointerDown}
          onPointerMove={handleResizePointerMove}
          onPointerUp={handleResizePointerUp}
          aria-hidden="true"
          className={`absolute bottom-0 ${
            isRtl ? 'left-0 cursor-nesw-resize' : 'right-0 cursor-nwse-resize'
          } w-4 h-4 z-20 touch-none flex items-end justify-end p-0.5`}
        >
          <span
            className="w-2 h-2 border-b-2 border-slate-400/60 dark:border-slate-600/80 block"
            style={
              isRtl
                ? { borderLeftWidth: 2, borderLeftColor: 'currentColor', borderRightWidth: 0 }
                : { borderRightWidth: 2, borderRightColor: 'currentColor' }
            }
          />
        </div>
      )}
    </section>
  );
};
