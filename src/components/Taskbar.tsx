import React, { useMemo, useState } from 'react';
import {
  AppWindow,
  Camera,
  LayoutGrid,
  Monitor,
  Plus,
  Search,
  Smile,
  StickyNote,
  Trash2,
} from 'lucide-react';
import { AppId } from '../types';
import { useOS } from '../context/OSContext';
import { useWin11 } from '../context/Win11Context';
import { ALL_APP_IDS, APP_REGISTRY, getAppLabel } from '../engine/appRegistry';
import { useStrings } from '../i18n';
import { AppIcon } from './AppIcon';
import { useIsMobile } from '../hooks/useIsMobile';

export const Taskbar: React.FC = () => {
  const {
    settings,
    visibleWindows,
    activeWindowId,
    openApp,
    focusWindow,
    minimizeWindow,
    applyWindowRect,
    closeAllFlyouts,
    startOpen,
    setStartOpen,
    setLauncherOpen,
  } = useOS();
  const win11 = useWin11();
  const s = useStrings(settings.language);
  const isAr = settings.language === 'ar';
  const isMobile = useIsMobile();

  const [hoveredApp, setHoveredApp] = useState<AppId | null>(null);
  const [snapGroupsOpen, setSnapGroupsOpen] = useState(false);
  const [newGroupName, setNewGroupName] = useState('');
  const [dockRevealed, setDockRevealed] = useState(false);

  const dockApps = useMemo(() => {
    const pinned = ALL_APP_IDS.filter((id) => APP_REGISTRY[id].showInTaskbar);
    const openExtras = visibleWindows
      .map((w) => w.appId)
      .filter((id) => !pinned.includes(id));
    return Array.from(new Set<AppId>([...pinned, ...openExtras]));
  }, [visibleWindows]);

  const handleAppClick = (e: React.MouseEvent, appId: AppId) => {
    closeAllFlyouts();
    setSnapGroupsOpen(false);
    if (e.shiftKey && APP_REGISTRY[appId].allowMultiInstance) {
      openApp(appId, undefined, true);
      return;
    }
    const matching = visibleWindows.filter((w) => w.appId === appId);
    if (matching.length === 0) {
      openApp(appId);
      return;
    }
    const win = matching[0];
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

  const handleShowDesktop = () => {
    const nonMin = visibleWindows.filter((w) => !w.isMinimized);
    if (nonMin.length > 0) {
      win11.setShowDesktopHiddenIds(nonMin.map((w) => w.id));
      nonMin.forEach((w) => minimizeWindow(w.id));
    } else if (win11.showDesktopHiddenIds.length > 0) {
      win11.showDesktopHiddenIds.forEach((id) => focusWindow(id));
      win11.setShowDesktopHiddenIds([]);
    }
  };

  const handleSaveCurrentGroup = () => {
    const open = visibleWindows.filter((w) => !w.isMinimized);
    if (open.length === 0) return;
    win11.saveSnapGroup(
      newGroupName || (isAr ? `مجموعة (${open.length})` : `Group (${open.length})`),
      open.map((w) => ({
        appId: w.appId,
        x: w.x,
        y: w.y,
        width: w.width,
        height: w.height,
        isMaximized: w.isMaximized,
      }))
    );
    setNewGroupName('');
  };

  const handleRestoreGroup = (groupId: string) => {
    const grp = win11.snapGroups.find((g) => g.id === groupId);
    if (!grp) return;
    grp.windows.forEach((gw) => {
      const existing = visibleWindows.find((w) => w.appId === gw.appId);
      if (existing) {
        applyWindowRect(existing.id, gw.x, gw.y, gw.width, gw.height, gw.isMaximized);
        focusWindow(existing.id);
      } else {
        openApp(gw.appId);
      }
    });
    setSnapGroupsOpen(false);
  };

  const shouldHide = !isMobile && win11.autoHideTaskbar && !dockRevealed && !startOpen && !snapGroupsOpen;

  if (isMobile) {
    const mobileFavs: AppId[] = ['files', 'notes', 'factory', 'twin'];
    const openExtras = visibleWindows
      .map((w) => w.appId)
      .filter((id) => !mobileFavs.includes(id));
    const shownMobileApps = Array.from(new Set<AppId>([...mobileFavs, ...openExtras])).slice(0, 4);

    return (
      <div
        className="fixed bottom-0 inset-x-0 z-50 flex justify-center px-3 pb-safe pointer-events-none select-none"
        style={{ paddingBottom: 'max(0.5rem, env(safe-area-inset-bottom, 0px))' }}
      >
        <nav
          aria-label="Mobile Dock"
          className="pointer-events-auto ios-dock h-[64px] w-full max-w-[420px] px-2 rounded-[26px] border border-white/45 dark:border-white/14 flex items-center justify-around gap-1"
        >
          <button
            type="button"
            onClick={() => {
              closeAllFlyouts();
              if (!startOpen) setStartOpen(true);
            }}
            aria-label={s.start}
            className={`w-11 h-11 rounded-[14px] flex items-center justify-center shrink-0 active:scale-95 transition-transform cursor-pointer ${
              startOpen
                ? 'bg-sky-500 text-white'
                : 'bg-slate-900/8 dark:bg-white/12 text-slate-800 dark:text-slate-100'
            }`}
          >
            <AppWindow className="w-5 h-5" />
          </button>

          <button
            type="button"
            onClick={() => {
              closeAllFlyouts();
              setLauncherOpen(true);
            }}
            aria-label={s.search}
            className="w-11 h-11 rounded-[14px] flex items-center justify-center shrink-0 bg-slate-900/8 dark:bg-white/12 text-slate-800 dark:text-slate-100 active:scale-95 transition-transform cursor-pointer"
          >
            <Search className="w-5 h-5" />
          </button>

          {shownMobileApps.map((appId) => {
            const matching = visibleWindows.filter((w) => w.appId === appId);
            const isOpen = matching.length > 0;
            const isActive = matching.some((w) => w.id === activeWindowId && !w.isMinimized);
            return (
              <button
                key={appId}
                type="button"
                onClick={(e) => handleAppClick(e, appId)}
                aria-label={getAppLabel(appId, settings.language)}
                className="relative w-12 h-12 flex items-center justify-center shrink-0 active:scale-90 transition-transform cursor-pointer"
              >
                <AppIcon appId={appId} size="md" />
                {isOpen && (
                  <span
                    className={`absolute -bottom-0.5 h-1 rounded-full ${
                      isActive ? 'w-2.5' : 'w-1 bg-slate-500/80 dark:bg-white/60'
                    }`}
                    style={isActive ? { backgroundColor: 'var(--os-accent)' } : undefined}
                  />
                )}
              </button>
            );
          })}

          <button
            type="button"
            onClick={handleShowDesktop}
            aria-label={isAr ? 'الرئيسية' : 'Home'}
            className="relative w-10 h-10 rounded-[12px] flex items-center justify-center shrink-0 text-slate-700 dark:text-slate-200 hover:bg-slate-900/10 dark:hover:bg-white/14 active:scale-95 cursor-pointer"
          >
            <Monitor className="w-5 h-5" />
            {visibleWindows.length > 0 && (
              <span className="absolute -top-0.5 -end-0.5 min-w-[16px] h-4 px-1 rounded-full bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-[9px] font-bold flex items-center justify-center">
                {visibleWindows.length}
              </span>
            )}
          </button>
        </nav>
      </div>
    );
  }

  return (
    <div
      className="fixed bottom-0 inset-x-0 z-50 flex flex-col items-center justify-end pb-2.5 px-2.5 pointer-events-none select-none"
      onMouseEnter={() => setDockRevealed(true)}
      onMouseLeave={() => {
        setDockRevealed(false);
        setHoveredApp(null);
      }}
    >
      {/* Invisible edge hover sensor when auto-hide enabled */}
      {shouldHide && <div className="pointer-events-auto fixed bottom-0 inset-x-0 h-3" />}

      {/* Snap Groups Popover (#1) */}
      {snapGroupsOpen && (
        <div
          onClick={(e) => e.stopPropagation()}
          className="pointer-events-auto mb-2 w-72 rounded-[22px] ios-glass border border-white/45 dark:border-white/14 p-3 shadow-2xl text-xs text-slate-900 dark:text-slate-100 space-y-2.5"
        >
          <div className="font-semibold flex items-center justify-between">
            <span className="flex items-center gap-1.5">
              <LayoutGrid className="w-3.5 h-3.5 text-sky-500" />
              <span>{isAr ? 'مجموعات الالتصاق' : 'Snap Groups'}</span>
            </span>
            <button
              type="button"
              onClick={() => setSnapGroupsOpen(false)}
              className="text-[10px] text-slate-500 hover:text-slate-900 dark:hover:text-white cursor-pointer"
            >
              {isAr ? 'إغلاق' : 'Close'}
            </button>
          </div>
          <div className="flex gap-1.5">
            <input
              type="text"
              value={newGroupName}
              onChange={(e) => setNewGroupName(e.target.value)}
              placeholder={isAr ? 'اسم المجموعة...' : 'Group name...'}
              className="flex-1 h-7 px-2.5 rounded-lg text-[11px] bg-white/80 dark:bg-slate-900/70 border border-slate-200 dark:border-white/10 outline-none"
            />
            <button
              type="button"
              onClick={handleSaveCurrentGroup}
              className="h-7 px-2.5 rounded-lg text-[11px] font-semibold bg-sky-600 text-white flex items-center gap-1 cursor-pointer"
            >
              <Plus className="w-3 h-3" />
              <span>{isAr ? 'حفظ' : 'Save'}</span>
            </button>
          </div>
          {win11.snapGroups.length === 0 ? (
            <p className="text-[11px] text-slate-500 text-center py-2">
              {isAr ? 'احفظ ترتيب النوافذ المفتوحة للرجوع إليه فوراً.' : 'Save current window layout for 1-click restore.'}
            </p>
          ) : (
            <div className="space-y-1 max-h-40 overflow-y-auto os-scroll">
              {win11.snapGroups.map((g) => (
                <div
                  key={g.id}
                  className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-white/60 dark:bg-white/8"
                >
                  <button
                    type="button"
                    onClick={() => handleRestoreGroup(g.id)}
                    className="flex-1 text-start truncate font-medium cursor-pointer"
                  >
                    {g.name} <span className="text-[10px] text-slate-500">({g.windows.length})</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => win11.deleteSnapGroup(g.id)}
                    className="text-rose-500 hover:opacity-80 cursor-pointer"
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Live Hover Preview Thumbnail Card (#2) */}
      {hoveredApp && visibleWindows.some((w) => w.appId === hoveredApp) && !snapGroupsOpen && (
        <div className="pointer-events-auto mb-2 px-3 py-2 rounded-2xl ios-glass border border-white/45 dark:border-white/14 shadow-xl flex items-center gap-2 text-slate-900 dark:text-slate-100">
          {visibleWindows
            .filter((w) => w.appId === hoveredApp)
            .slice(0, 3)
            .map((win) => (
              <button
                key={win.id}
                type="button"
                onClick={() => {
                  focusWindow(win.id);
                  setHoveredApp(null);
                }}
                className="w-36 p-2 rounded-xl bg-white/75 dark:bg-slate-900/70 hover:bg-white dark:hover:bg-slate-800 border border-slate-200/80 dark:border-white/10 text-start cursor-pointer"
              >
                <div className="flex items-center gap-1.5 text-[10px] font-semibold truncate">
                  <AppIcon appId={win.appId} size="sm" />
                  <span className="truncate">
                    {getAppLabel(win.appId, settings.language)}
                    {win.instanceNumber > 1 ? ` #${win.instanceNumber}` : ''}
                  </span>
                </div>
                <div className="mt-1.5 h-10 rounded-lg bg-slate-900/10 dark:bg-white/6 flex items-center justify-center text-[10px] font-mono text-slate-500">
                  {win.isMinimized
                    ? isAr
                      ? 'مصغّرة'
                      : 'Minimized'
                    : win.isMaximized
                      ? isAr
                        ? 'ملء الشاشة'
                        : 'Maximized'
                      : `${Math.round(win.width)}×${Math.round(win.height)}`}
                </div>
              </button>
            ))}
        </div>
      )}

      {/* Main Dock */}
      <nav
        aria-label="Floating Dock"
        className={`pointer-events-auto ios-dock h-[64px] max-w-[calc(100vw-20px)] px-2.5 rounded-[26px] border border-white/45 dark:border-white/14 flex items-center gap-1 overflow-x-auto transition-all duration-200 ${
          shouldHide ? 'translate-y-[74px] opacity-20' : 'translate-y-0 opacity-100'
        }`}
      >
        {/* Start / App Library */}
        <button
          type="button"
          onClick={() => {
            closeAllFlyouts();
            setSnapGroupsOpen(false);
            if (!startOpen) setStartOpen(true);
          }}
          title={s.start}
          aria-label={s.start}
          className={`w-10 h-10 rounded-[13px] flex items-center justify-center shrink-0 transition-transform duration-200 hover:-translate-y-1 cursor-pointer ${
            startOpen
              ? 'bg-slate-900/14 dark:bg-white/20 text-slate-900 dark:text-white'
              : 'bg-slate-900/6 dark:bg-white/10 text-slate-800 dark:text-slate-100 hover:bg-slate-900/12 dark:hover:bg-white/16'
          }`}
        >
          <AppWindow className="w-[18px] h-[18px]" />
        </button>

        {/* Search (#22) */}
        <button
          type="button"
          onClick={() => {
            closeAllFlyouts();
            setLauncherOpen(true);
          }}
          title={`${s.search} (Ctrl+K)`}
          aria-label={s.search}
          className="hidden sm:flex w-10 h-10 rounded-[13px] items-center justify-center shrink-0 bg-slate-900/6 dark:bg-white/10 text-slate-800 dark:text-slate-100 hover:bg-slate-900/12 dark:hover:bg-white/16 cursor-pointer"
        >
          <Search className="w-[18px] h-[18px]" />
        </button>

        {/* Snap Groups (#1) */}
        <button
          type="button"
          onClick={() => setSnapGroupsOpen((p) => !p)}
          title={isAr ? 'مجموعات الالتصاق' : 'Snap Groups'}
          aria-label="Snap Groups"
          className={`hidden md:flex w-9 h-9 rounded-[12px] items-center justify-center shrink-0 cursor-pointer ${
            snapGroupsOpen
              ? 'bg-sky-500/20 text-sky-600 dark:text-sky-300'
              : 'text-slate-700 dark:text-slate-200 hover:bg-slate-900/10 dark:hover:bg-white/14'
          }`}
        >
          <LayoutGrid className="w-4 h-4" />
        </button>

        <span aria-hidden="true" className="h-7 w-px bg-slate-900/12 dark:bg-white/15 mx-0.5 shrink-0" />

        {/* Pinned & Running Apps with Grouped Count Badges (#6) */}
        {dockApps.map((appId) => {
          const matching = visibleWindows.filter((w) => w.appId === appId);
          const isOpen = matching.length > 0;
          const isActive = matching.some((w) => w.id === activeWindowId && !w.isMinimized);
          const label = getAppLabel(appId, settings.language);

          return (
            <button
              key={appId}
              type="button"
              onMouseEnter={() => setHoveredApp(appId)}
              onClick={(e) => handleAppClick(e, appId)}
              title={APP_REGISTRY[appId].allowMultiInstance ? `${label} (Shift+Click)` : label}
              aria-label={label}
              className="group relative h-12 w-11 flex items-center justify-center shrink-0 transition-transform duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] hover:-translate-y-1.5 hover:scale-110 active:scale-95 cursor-pointer"
            >
              <AppIcon appId={appId} size="md" />
              {matching.length > 1 && (
                <span className="absolute -top-0.5 -end-0.5 min-w-[16px] h-4 px-1 rounded-full bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-[9px] font-bold flex items-center justify-center shadow">
                  {matching.length}
                </span>
              )}
              {isOpen && (
                <span
                  className={`absolute -bottom-0.5 h-1 rounded-full transition-all duration-200 ${
                    isActive ? 'w-2.5' : 'w-1 bg-slate-600/75 dark:bg-white/60'
                  }`}
                  style={isActive ? { backgroundColor: 'var(--os-accent)' } : undefined}
                />
              )}
            </button>
          );
        })}

        <span aria-hidden="true" className="hidden sm:block h-7 w-px bg-slate-900/12 dark:bg-white/15 mx-0.5 shrink-0" />

        {/* Quick Productivity Tools: Sticky Notes (#24), Snipping (#23), Emoji (#30), Show Desktop (#3) */}
        <button
          type="button"
          onClick={() => win11.addStickyNote('amber')}
          title={isAr ? 'ملاحظة لاصقة جديدة' : 'New Sticky Note'}
          className="hidden sm:flex w-8 h-8 rounded-[10px] items-center justify-center text-amber-600 dark:text-amber-300 hover:bg-slate-900/10 dark:hover:bg-white/12 cursor-pointer shrink-0"
        >
          <StickyNote className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={() => win11.setSnippingOpen(true)}
          title={isAr ? 'أداة قص الشاشة' : 'Snipping Tool'}
          className="hidden sm:flex w-8 h-8 rounded-[10px] items-center justify-center text-sky-600 dark:text-sky-300 hover:bg-slate-900/10 dark:hover:bg-white/12 cursor-pointer shrink-0"
        >
          <Camera className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={() => win11.setEmojiOpen((p) => !p)}
          title={isAr ? 'منتقي الرموز (Ctrl+.)' : 'Emoji Picker (Ctrl+.)'}
          className="hidden sm:flex w-8 h-8 rounded-[10px] items-center justify-center text-slate-700 dark:text-slate-200 hover:bg-slate-900/10 dark:hover:bg-white/12 cursor-pointer shrink-0"
        >
          <Smile className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={handleShowDesktop}
          title={isAr ? 'إظهار سطح المكتب' : 'Show Desktop'}
          aria-label="Show Desktop"
          className="w-8 h-8 rounded-[10px] flex items-center justify-center text-slate-700 dark:text-slate-200 hover:bg-slate-900/10 dark:hover:bg-white/12 cursor-pointer shrink-0"
        >
          <Monitor className="w-4 h-4" />
        </button>
      </nav>
    </div>
  );
};
