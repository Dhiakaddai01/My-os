import React, { Suspense, useState } from 'react';
import {
  Activity,
  FilePlus,
  FolderPlus,
  Image,
  LayoutGrid,
  Lock,
  Moon,
  Play,
  Sun,
  Terminal,
  X,
} from 'lucide-react';
import { AppId, SnapZone, WindowState } from './types';
import { OSProvider, useOS } from './context/OSContext';
import { AIProvider } from './context/AIContext';
import { APP_REGISTRY } from './engine/appRegistry';
import { getSnapRect } from './engine/snapping';
import { useStrings } from './i18n';
import { WALLPAPERS } from './data/wallpapers';
import { Taskbar } from './components/Taskbar';
import { StartMenu } from './components/StartMenu';
import { QuickSettings } from './components/QuickSettings';
import { CalendarFlyout } from './components/CalendarFlyout';
import { TaskView } from './components/TaskView';
import { WidgetsBoard } from './components/WidgetsBoard';
import { LockScreen } from './components/LockScreen';
import { RunDialog } from './components/RunDialog';
import { ClipboardOverlay } from './components/ClipboardOverlay';
import { DesktopIcons } from './components/DesktopIcons';
import { WindowFrame } from './components/WindowFrame';
import { CommandLauncher } from './components/CommandLauncher';
import { WindowSwitcher } from './components/WindowSwitcher';
import { OfflineIndicator } from './components/OfflineIndicator';

const LazyWindowContent: React.FC<{ win: WindowState }> = ({ win }) => {
  const entry = APP_REGISTRY[win.appId];
  const Comp = entry.component;
  return (
    <Suspense
      fallback={
        <div className="flex-1 flex items-center justify-center text-xs text-slate-400">
          Loading...
        </div>
      }
    >
      <Comp
        windowId={win.id}
        fileId={win.payload?.fileId}
        initialFolderId={win.payload?.initialFolderId}
        initialPrompt={win.payload?.initialPrompt}
      />
    </Suspense>
  );
};

const DesktopShell: React.FC = () => {
  const {
    settings,
    updateSettings,
    visibleWindows,
    activeWindowId,
    openApp,
    createFileNode,
    importExternalFiles,
    tileCurrentWorkspace,
    lockSystem,
    setRunDialogOpen,
    toasts,
    dismissToast,
    files,
  } = useOS();
  const s = useStrings(settings.language);
  const [contextMenu, setContextMenu] = useState<{ x: number; y: number } | null>(null);
  const [snapPreview, setSnapPreview] = useState<SnapZone>(null);
  const [desktopDragging, setDesktopDragging] = useState(false);
  const [wallpaperFailed, setWallpaperFailed] = useState<Record<string, boolean>>({});

  const wallpaper =
    WALLPAPERS.find((w) => w.id === settings.wallpaperId) ?? WALLPAPERS[0];

  const handleDesktopContextMenu = (e: React.MouseEvent<HTMLDivElement>) => {
    e.preventDefault();
    const menuW = 220;
    const menuH = 310;
    const x = Math.min(e.clientX, window.innerWidth - menuW - 8);
    const y = Math.min(e.clientY, window.innerHeight - menuH - 54);
    setContextMenu({ x, y });
  };

  const quickNewNote = () => {
    const count = files.filter((f) => f.type === 'file' && !f.trashedAt).length + 1;
    const name = settings.language === 'ar' ? `ملاحظة ${count}.txt` : `note-${count}.txt`;
    const res = createFileNode(name, 'file', null, '');
    if (res.node) {
      openApp('notes', { fileId: res.node.id }, true);
    }
    setContextMenu(null);
  };

  const quickNewFolder = () => {
    const count = files.filter((f) => f.type === 'folder' && !f.trashedAt).length + 1;
    const name = settings.language === 'ar' ? `مجلد ${count}` : `Folder ${count}`;
    createFileNode(name, 'folder', null);
    openApp('files');
    setContextMenu(null);
  };

  const quickLaunch = (appId: AppId) => {
    openApp(appId);
    setContextMenu(null);
  };

  const snapRect =
    snapPreview && typeof window !== 'undefined'
      ? getSnapRect(snapPreview, window.innerWidth, window.innerHeight)
      : null;

  return (
    <div
      className="relative w-screen h-screen overflow-hidden"
      style={{ filter: `brightness(${settings.brightness || 100}%)` }}
      onClick={() => setContextMenu(null)}
      onDragOver={(e) => {
        if (e.dataTransfer.types.includes('Files')) {
          e.preventDefault();
          setDesktopDragging(true);
        }
      }}
      onDragLeave={(e) => {
        if (e.currentTarget === e.target) setDesktopDragging(false);
      }}
      onDrop={async (e) => {
        if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
          e.preventDefault();
          setDesktopDragging(false);
          await importExternalFiles(e.dataTransfer.files, null);
        }
      }}
    >
      {/* Desktop Wallpaper Layer */}
      <div
        className="fixed inset-0 z-0"
        style={{ background: wallpaper.fallbackGradient }}
        onContextMenu={handleDesktopContextMenu}
      >
        {!wallpaperFailed[wallpaper.id] && (
          <img
            src={wallpaper.src}
            alt=""
            referrerPolicy="no-referrer"
            onError={() =>
              setWallpaperFailed((prev) => ({ ...prev, [wallpaper.id]: true }))
            }
            className="w-full h-full object-cover select-none pointer-events-none"
          />
        )}
        <div
          className="absolute inset-0 pointer-events-none"
          style={{
            background:
              'linear-gradient(180deg, rgba(15,23,42,0.08) 0%, rgba(15,23,42,0.02) 45%, rgba(15,23,42,0.28) 100%)',
          }}
        />
      </div>

      {/* Desktop Icons */}
      <DesktopIcons />

      {/* Live Snap Edge Preview Overlay */}
      {snapRect && (
        <div
          style={{
            top: snapRect.y + 4,
            left: snapRect.x + 4,
            width: Math.max(0, snapRect.width - 8),
            height: Math.max(0, snapRect.height - 8),
          }}
          className="fixed z-[45] rounded-xl bg-blue-500/20 border-2 border-blue-400/70 backdrop-blur-xs pointer-events-none transition-all duration-100"
        />
      )}

      {/* Open Windows (Current Virtual Desktop Only) */}
      <main className="relative z-20 pointer-events-none w-full h-full">
        {visibleWindows.map((win) => (
          <div key={win.id} className="pointer-events-auto">
            <WindowFrame
              win={win}
              isActive={win.id === activeWindowId}
              onSnapPreview={setSnapPreview}
            >
              <LazyWindowContent win={win} />
            </WindowFrame>
          </div>
        ))}
      </main>

      {/* Windows 11 Taskbar & Flyouts */}
      <Taskbar />
      <StartMenu />
      <QuickSettings />
      <CalendarFlyout />
      <WidgetsBoard />
      <TaskView />

      {/* Floating Toasts */}
      {toasts.length > 0 && (
        <div className="fixed bottom-16 end-3 z-[85] flex flex-col gap-2 w-72 max-w-[calc(100vw-24px)] pointer-events-none">
          {toasts.map((toast) => (
            <div
              key={toast.id}
              className="pointer-events-auto rounded-xl win-mica border border-slate-900/12 dark:border-white/12 shadow-xl px-3.5 py-2.5 flex items-start justify-between gap-2 text-xs text-slate-900 dark:text-slate-100"
            >
              <div className="min-w-0">
                <div className="font-semibold truncate">{toast.title}</div>
                {toast.body && (
                  <div className="text-[11px] text-slate-600 dark:text-slate-400 mt-0.5 truncate">
                    {toast.body}
                  </div>
                )}
              </div>
              <button
                type="button"
                onClick={() => dismissToast(toast.id)}
                className="p-0.5 rounded hover:bg-slate-900/10 dark:hover:bg-white/10 cursor-pointer shrink-0"
              >
                <X className="w-3 h-3" />
              </button>
            </div>
          ))}
        </div>
      )}

      {/* Desktop External File Drop Overlay */}
      {desktopDragging && (
        <div className="fixed inset-0 z-[80] bg-blue-600/15 backdrop-blur-xs border-4 border-dashed border-blue-400 flex items-center justify-center pointer-events-none">
          <div className="px-6 py-3.5 rounded-2xl bg-white dark:bg-slate-900 shadow-2xl text-sm font-semibold text-blue-600 dark:text-blue-400">
            {s.dropHere}
          </div>
        </div>
      )}

      {/* Desktop Right-Click Context Menu */}
      {contextMenu && (
        <div
          style={{ top: contextMenu.y, left: contextMenu.x }}
          onClick={(e) => e.stopPropagation()}
          className="fixed z-[90] w-52 py-1.5 rounded-xl win-mica border border-slate-900/12 dark:border-white/12 shadow-2xl text-xs text-slate-800 dark:text-slate-100 select-none"
        >
          <button
            type="button"
            onClick={quickNewNote}
            className="w-full px-3 py-2 flex items-center gap-2.5 hover:bg-slate-900/8 dark:hover:bg-white/10 cursor-pointer text-start"
          >
            <FilePlus className="w-3.5 h-3.5 text-slate-500" />
            <span>{s.newNote}</span>
          </button>
          <button
            type="button"
            onClick={quickNewFolder}
            className="w-full px-3 py-2 flex items-center gap-2.5 hover:bg-slate-900/8 dark:hover:bg-white/10 cursor-pointer text-start"
          >
            <FolderPlus className="w-3.5 h-3.5 text-slate-500" />
            <span>{s.newFolder}</span>
          </button>
          <button
            type="button"
            onClick={() => {
              tileCurrentWorkspace();
              setContextMenu(null);
            }}
            className="w-full px-3 py-2 flex items-center gap-2.5 hover:bg-slate-900/8 dark:hover:bg-white/10 cursor-pointer text-start"
          >
            <LayoutGrid className="w-3.5 h-3.5 text-slate-500" />
            <span>{s.tileWindows}</span>
          </button>
          <div className="my-1 border-t border-slate-900/10 dark:border-white/10" />
          <button
            type="button"
            onClick={() => quickLaunch('terminal')}
            className="w-full px-3 py-2 flex items-center gap-2.5 hover:bg-slate-900/8 dark:hover:bg-white/10 cursor-pointer text-start"
          >
            <Terminal className="w-3.5 h-3.5 text-slate-500" />
            <span>{s.openTerminal}</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setContextMenu(null);
              setRunDialogOpen(true);
            }}
            className="w-full px-3 py-2 flex items-center gap-2.5 hover:bg-slate-900/8 dark:hover:bg-white/10 cursor-pointer text-start"
          >
            <Play className="w-3.5 h-3.5 text-slate-500" />
            <span>{s.runTitle}</span>
          </button>
          <button
            type="button"
            onClick={() => quickLaunch('taskmanager')}
            className="w-full px-3 py-2 flex items-center gap-2.5 hover:bg-slate-900/8 dark:hover:bg-white/10 cursor-pointer text-start"
          >
            <Activity className="w-3.5 h-3.5 text-slate-500" />
            <span>{s.taskManagerTitle}</span>
          </button>
          <button
            type="button"
            onClick={() => quickLaunch('settings')}
            className="w-full px-3 py-2 flex items-center gap-2.5 hover:bg-slate-900/8 dark:hover:bg-white/10 cursor-pointer text-start"
          >
            <Image className="w-3.5 h-3.5 text-slate-500" />
            <span>{s.changeWallpaper}</span>
          </button>
          <button
            type="button"
            onClick={() => {
              updateSettings({ theme: settings.theme === 'dark' ? 'light' : 'dark' });
              setContextMenu(null);
            }}
            className="w-full px-3 py-2 flex items-center gap-2.5 hover:bg-slate-900/8 dark:hover:bg-white/10 cursor-pointer text-start"
          >
            {settings.theme === 'dark' ? (
              <Sun className="w-3.5 h-3.5 text-slate-500" />
            ) : (
              <Moon className="w-3.5 h-3.5 text-slate-500" />
            )}
            <span>{s.toggleTheme}</span>
          </button>
          <div className="my-1 border-t border-slate-900/10 dark:border-white/10" />
          <button
            type="button"
            onClick={() => {
              setContextMenu(null);
              lockSystem();
            }}
            className="w-full px-3 py-2 flex items-center gap-2.5 hover:bg-slate-900/8 dark:hover:bg-white/10 cursor-pointer text-start"
          >
            <Lock className="w-3.5 h-3.5 text-slate-500" />
            <span>{s.lock}</span>
          </button>
        </div>
      )}

      {/* System Overlays */}
      <WindowSwitcher />
      <CommandLauncher />
      <RunDialog />
      <ClipboardOverlay />
      <LockScreen />
      <OfflineIndicator language={settings.language} />

      {/* Real Night Light Screen Filter */}
      {settings.nightLight && (
        <div
          aria-hidden="true"
          className="fixed inset-0 z-[250] pointer-events-none"
          style={{ backgroundColor: 'rgba(255, 147, 41, 0.14)' }}
        />
      )}
    </div>
  );
};

export default function App() {
  return (
    <OSProvider>
      <AIProvider>
        <DesktopShell />
      </AIProvider>
    </OSProvider>
  );
}
