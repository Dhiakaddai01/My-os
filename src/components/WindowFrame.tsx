import React, { useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Maximize2, Minimize2, Minus, Pin, PinOff, RotateCw, Waves, X } from 'lucide-react';
import { SnapZone, WindowState } from '../types';
import { useOS } from '../context/OSContext';
import { useCustomApps } from '../context/CustomAppsContext';
import { useWin11 } from '../context/Win11Context';
import { APP_REGISTRY, getAppLabel } from '../engine/appRegistry';
import { getCustomAppDisplayName } from '../engine/customApps';
import { detectSnapZone, getSnapRect, TASKBAR_SAFE_H, TOP_SAFE_H } from '../engine/snapping';
import { useStrings } from '../i18n';
import { AppIcon } from './AppIcon';
import { CustomAppIcon } from './CustomAppIcon';
import { WindowErrorBoundary } from './WindowErrorBoundary';
import { useIsMobile } from '../hooks/useIsMobile';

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
    visibleWindows,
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
  const { getAppById } = useCustomApps();
  const { pinnedTopWindowIds, togglePinTopWindow } = useWin11();
  const isPinnedTop = pinnedTopWindowIds.includes(win.id);
  const def = APP_REGISTRY[win.appId];
  const isRtl = settings.language === 'ar';
  const isMobile = useIsMobile();
  const customApp = win.appId === 'customapp' ? getAppById(win.payload?.customAppId) : undefined;

  const frameRef = useRef<HTMLElement>(null);
  const snapTimerRef = useRef<number | null>(null);
  const [showSnapMenu, setShowSnapMenu] = useState(false);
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

  const applyZone = (zone: Exclude<SnapZone, null>) => {
    setShowSnapMenu(false);
    if (zone === 'top') {
      toggleMaximizeWindow(win.id);
    } else {
      const rect = getSnapRect(zone, window.innerWidth, window.innerHeight);
      applyWindowRect(win.id, rect.x, rect.y, rect.width, rect.height, false);
    }
  };

  const handleHeaderPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).closest('button, select')) return;
    focusWindow(win.id);
    if (isMobile || win.isMaximized) return;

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
      applyZone(drag.snapZone);
    } else if (dx !== 0 || dy !== 0) {
      const nextX = Math.max(-win.width + 120, Math.min(window.innerWidth - 120, drag.origX + dx));
      const nextY = Math.max(TOP_SAFE_H, Math.min(window.innerHeight - TASKBAR_SAFE_H - 44, drag.origY + dy));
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
      Math.min(window.innerWidth - 12, rs.origW + (isRtl ? -dx : dx)),
    );
    const nextH = Math.max(def.minHeight, Math.min(window.innerHeight - TOP_SAFE_H - TASKBAR_SAFE_H, rs.origH + dy));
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

  const effectiveZ = isPinnedTop ? Math.max(win.zIndex, 44) : win.zIndex;

  const frameStyle: React.CSSProperties = isMobile
    ? {
        top: 'calc(40px + env(safe-area-inset-top, 0px))',
        left: 0,
        right: 0,
        bottom: 'calc(76px + env(safe-area-inset-bottom, 0px))',
        zIndex: effectiveZ,
      }
    : win.isMaximized
      ? { top: TOP_SAFE_H + 4, left: 8, right: 8, bottom: TASKBAR_SAFE_H + 2, zIndex: effectiveZ }
      : {
          top: 0,
          left: 0,
          width: win.width,
          height: win.height,
          zIndex: effectiveZ,
          transform: `translate3d(${win.x + tx}px, ${win.y + ty}px, 0)`,
          willChange: dragOffset ? 'transform' : 'auto',
        };

  const baseLabel = customApp
    ? getCustomAppDisplayName(customApp, settings.language)
    : getAppLabel(win.appId, settings.language);
  const titleLabel =
    win.instanceNumber > 1 && !customApp
      ? `${baseLabel} #${win.instanceNumber}`
      : baseLabel;

  return (
    <section
      ref={frameRef}
      style={frameStyle}
      dir={isRtl ? 'rtl' : 'ltr'}
      onPointerDown={() => {
        if (!isActive) focusWindow(win.id);
      }}
      className={`animate-window-pop fixed flex flex-col overflow-hidden ios-window border ${
        isMobile
          ? 'rounded-t-[20px] border-x-0 border-b-0'
          : win.isMaximized
            ? 'rounded-[22px]'
            : 'rounded-[26px]'
      } ${
        isActive
          ? 'border-white/55 dark:border-white/18 shadow-2xl shadow-slate-950/32'
          : 'border-white/30 dark:border-white/10 shadow-lg shadow-slate-950/18 opacity-96'
      }`}
    >
      {/* iOS 27 Liquid Glass Title Bar */}
      <div
        onPointerDown={handleHeaderPointerDown}
        onPointerMove={handleHeaderPointerMove}
        onPointerUp={handleHeaderPointerUp}
        onDoubleClick={() => {
          if (!isMobile) toggleMaximizeWindow(win.id);
        }}
        className={`relative h-11 px-3 flex items-center justify-between gap-2 bg-slate-100/80 dark:bg-slate-900/75 backdrop-blur-xl border-b border-slate-900/8 dark:border-white/10 select-none shrink-0 ${
          isMobile ? '' : 'touch-none cursor-grab active:cursor-grabbing'
        }`}
      >
        <div className="flex items-center gap-2 min-w-0">
          {isMobile && (
            <button
              type="button"
              onClick={() => minimizeWindow(win.id)}
              aria-label={isRtl ? 'العودة للرئيسية' : 'Back to Home'}
              className="w-8 h-8 -ms-1 rounded-full flex items-center justify-center text-slate-700 dark:text-slate-200 hover:bg-slate-900/10 dark:hover:bg-white/12 cursor-pointer shrink-0"
            >
              {isRtl ? <ChevronRight className="w-5 h-5" /> : <ChevronLeft className="w-5 h-5" />}
            </button>
          )}
          {customApp ? (
            <CustomAppIcon icon={customApp.icon} color={customApp.color} size="sm" />
          ) : (
            <AppIcon appId={win.appId} size="sm" />
          )}
          <h2 className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">
            {titleLabel}
          </h2>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          {/* Move to Desktop */}
          <select
            value={win.workspaceId}
            onChange={(e) => moveWindowToWorkspace(win.id, e.target.value)}
            title={s.moveToWorkspace}
            aria-label={s.moveToWorkspace}
            className="hidden sm:block h-6 px-1.5 rounded text-[10px] bg-transparent hover:bg-slate-200/80 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-400 outline-none cursor-pointer"
          >
            {settings.workspaces.map((ws, i) => (
              <option key={ws.id} value={ws.id} className="bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100">
                {i + 1}. {settings.language === 'ar' ? ws.nameAr : settings.language === 'fr' ? ws.nameFr || ws.nameEn : ws.nameEn}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => togglePinTopWindow(win.id)}
            title={isRtl ? 'تثبيت فوق الكل' : 'Always on Top'}
            aria-label="Always on Top"
            className={`hidden sm:flex w-7 h-7 rounded-full items-center justify-center transition-colors cursor-pointer ${
              isPinnedTop
                ? 'bg-indigo-500 text-white'
                : 'text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white hover:bg-slate-900/8 dark:hover:bg-white/12'
            }`}
          >
            {isPinnedTop ? <PinOff className="w-3 h-3" /> : <Pin className="w-3 h-3" />}
          </button>

          <button
            type="button"
            onClick={() => {
              visibleWindows.forEach((other) => {
                if (other.id !== win.id && !other.isMinimized) {
                  minimizeWindow(other.id);
                }
              });
              focusWindow(win.id);
            }}
            title={isRtl ? 'تصغير النوافذ الأخرى (Aero Shake)' : 'Shake: Minimize Others'}
            aria-label="Minimize others"
            className="hidden sm:flex w-7 h-7 rounded-full items-center justify-center text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white hover:bg-slate-900/8 dark:hover:bg-white/12 transition-colors cursor-pointer"
          >
            <Waves className="w-3 h-3" />
          </button>

          <button
            type="button"
            onClick={() => reloadWindow(win.id)}
            title={s.reloadWindow}
            aria-label={s.reloadWindow}
            className="w-7 h-7 rounded-full flex items-center justify-center text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white hover:bg-slate-900/8 dark:hover:bg-white/12 transition-colors cursor-pointer"
          >
            <RotateCw className="w-3 h-3" />
          </button>

          <button
            type="button"
            onClick={() => minimizeWindow(win.id)}
            title={s.minimize}
            aria-label={s.minimize}
            className="hidden sm:flex w-7 h-7 rounded-full items-center justify-center bg-amber-400/20 hover:bg-amber-400 text-amber-700 dark:text-amber-300 hover:text-white transition-colors cursor-pointer"
          >
            <Minus className="w-3 h-3" />
          </button>

          {/* Maximize button with Snap Layouts Hover Picker (Desktop only) */}
          <div
            className="hidden sm:block relative"
            onMouseEnter={() => {
              if (snapTimerRef.current) window.clearTimeout(snapTimerRef.current);
              snapTimerRef.current = window.setTimeout(() => setShowSnapMenu(true), 280);
            }}
            onMouseLeave={() => {
              if (snapTimerRef.current) window.clearTimeout(snapTimerRef.current);
              snapTimerRef.current = window.setTimeout(() => setShowSnapMenu(false), 180);
            }}
          >
            <button
              type="button"
              onClick={() => toggleMaximizeWindow(win.id)}
              title={win.isMaximized ? s.restore : s.maximize}
              aria-label={win.isMaximized ? s.restore : s.maximize}
              className="w-7 h-7 rounded-full flex items-center justify-center bg-emerald-500/20 hover:bg-emerald-500 text-emerald-700 dark:text-emerald-300 hover:text-white transition-colors cursor-pointer"
            >
              {win.isMaximized ? (
                <Minimize2 className="w-3 h-3" />
              ) : (
                <Maximize2 className="w-3 h-3" />
              )}
            </button>

            {showSnapMenu && (
              <div
                dir="ltr"
                className="hidden sm:grid absolute top-8 end-0 z-50 w-56 p-2.5 grid-cols-3 gap-2 rounded-xl win-mica border border-slate-300/80 dark:border-slate-700 shadow-2xl"
              >
                {/* Layout 1: 50 / 50 */}
                <div className="h-11 grid grid-cols-2 gap-1">
                  <button
                    type="button"
                    onClick={() => applyZone('left')}
                    className="rounded bg-slate-300/80 dark:bg-slate-700 hover:bg-blue-500 transition-colors cursor-pointer"
                    aria-label="Left half"
                  />
                  <button
                    type="button"
                    onClick={() => applyZone('right')}
                    className="rounded bg-slate-300/80 dark:bg-slate-700 hover:bg-blue-500 transition-colors cursor-pointer"
                    aria-label="Right half"
                  />
                </div>
                {/* Layout 2: 65 / 35 */}
                <div className="h-11 grid grid-cols-3 gap-1">
                  <button
                    type="button"
                    onClick={() => applyZone('left-wide')}
                    className="col-span-2 rounded bg-slate-300/80 dark:bg-slate-700 hover:bg-blue-500 transition-colors cursor-pointer"
                    aria-label="Wide left"
                  />
                  <button
                    type="button"
                    onClick={() => applyZone('right-narrow')}
                    className="rounded bg-slate-300/80 dark:bg-slate-700 hover:bg-blue-500 transition-colors cursor-pointer"
                    aria-label="Narrow right"
                  />
                </div>
                {/* Layout 3: 3 columns */}
                <div className="h-11 grid grid-cols-3 gap-1">
                  <button
                    type="button"
                    onClick={() => applyZone('col-1')}
                    className="rounded bg-slate-300/80 dark:bg-slate-700 hover:bg-blue-500 transition-colors cursor-pointer"
                    aria-label="Column 1"
                  />
                  <button
                    type="button"
                    onClick={() => applyZone('col-2')}
                    className="rounded bg-slate-300/80 dark:bg-slate-700 hover:bg-blue-500 transition-colors cursor-pointer"
                    aria-label="Column 2"
                  />
                  <button
                    type="button"
                    onClick={() => applyZone('col-3')}
                    className="rounded bg-slate-300/80 dark:bg-slate-700 hover:bg-blue-500 transition-colors cursor-pointer"
                    aria-label="Column 3"
                  />
                </div>
                {/* Layout 4: 4 Quarters */}
                <div className="col-span-2 h-11 grid grid-cols-2 grid-rows-2 gap-1">
                  <button
                    type="button"
                    onClick={() => applyZone('top-left')}
                    className="rounded bg-slate-300/80 dark:bg-slate-700 hover:bg-blue-500 transition-colors cursor-pointer"
                    aria-label="Top left"
                  />
                  <button
                    type="button"
                    onClick={() => applyZone('top-right')}
                    className="rounded bg-slate-300/80 dark:bg-slate-700 hover:bg-blue-500 transition-colors cursor-pointer"
                    aria-label="Top right"
                  />
                  <button
                    type="button"
                    onClick={() => applyZone('bottom-left')}
                    className="rounded bg-slate-300/80 dark:bg-slate-700 hover:bg-blue-500 transition-colors cursor-pointer"
                    aria-label="Bottom left"
                  />
                  <button
                    type="button"
                    onClick={() => applyZone('bottom-right')}
                    className="rounded bg-slate-300/80 dark:bg-slate-700 hover:bg-blue-500 transition-colors cursor-pointer"
                    aria-label="Bottom right"
                  />
                </div>
                {/* Full */}
                <button
                  type="button"
                  onClick={() => applyZone('top')}
                  className="h-11 rounded bg-slate-300/80 dark:bg-slate-700 hover:bg-blue-500 transition-colors cursor-pointer"
                  aria-label="Maximize"
                />
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={() => closeWindow(win.id)}
            title={s.close}
            aria-label={s.close}
            className="w-7 h-7 rounded-full flex items-center justify-center bg-rose-500/20 hover:bg-rose-500 text-rose-700 dark:text-rose-300 hover:text-white transition-colors cursor-pointer"
          >
            <X className="w-3 h-3" />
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

      {/* Resize Handle (Desktop only) */}
      {!isMobile && !win.isMaximized && (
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
