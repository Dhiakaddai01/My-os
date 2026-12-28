import React, { Suspense, useState } from 'react';
import {
  Activity,
  FilePlus,
  FolderPlus,
  Image,
  LayoutGrid,
  Moon,
  Sun,
  Terminal,
} from 'lucide-react';
import { AppId, SnapZone, WindowState } from './types';
import { OSProvider, useOS } from './context/OSContext';
import { APP_REGISTRY } from './engine/appRegistry';
import { getSnapRect } from './engine/snapping';
import { useStrings } from './i18n';
import { WALLPAPERS } from './data/wallpapers';
import { TopBar } from './components/TopBar';
import { Dock } from './components/Dock';
import { DesktopIcons } from './components/DesktopIcons';
import { DesktopWidgets } from './components/DesktopWidgets';
import { WindowFrame } from './components/WindowFrame';
import { CommandLauncher } from './components/CommandLauncher';
import { NotificationCenter } from './components/NotificationCenter';
import { WindowSwitcher } from './components/WindowSwitcher';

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
    const menuW = 210;
    const menuH = 260;
    const x = Math.min(e.clientX, window.innerWidth - menuW - 8);
    const y = Math.min(e.clientY, window.innerHeight - menuH - 8);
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
              'linear-gradient(180deg, rgba(15,23,42,0.22) 0%, rgba(15,23,42,0.04) 25%, rgba(15,23,42,0.06) 75%, rgba(15,23,42,0.34) 100%)',
          }}
        />
      </div>

      {/* Top Menu Bar */}
      <TopBar />

      {/* Desktop Icons & Optional Widgets */}
      <DesktopIcons />
      <DesktopWidgets />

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

      {/* Open Windows (Current Workspace Only) */}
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

      {/* Bottom Dock */}
      <Dock />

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
          className="fixed z-[90] w-52 py-1.5 rounded-xl bg-white/95 dark:bg-slate-900/95 backdrop-blur-xl border border-slate-200 dark:border-slate-700 shadow-2xl text-xs text-slate-800 dark:text-slate-100 select-none"
        >
          <button
            type="button"
            onClick={quickNewNote}
            className="w-full px-3 py-2 flex items-center gap-2.5 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer text-start"
          >
            <FilePlus className="w-3.5 h-3.5 text-slate-500" />
            <span>{s.newNote}</span>
          </button>
          <button
            type="button"
            onClick={quickNewFolder}
            className="w-full px-3 py-2 flex items-center gap-2.5 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer text-start"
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
            className="w-full px-3 py-2 flex items-center gap-2.5 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer text-start"
          >
            <LayoutGrid className="w-3.5 h-3.5 text-slate-500" />
            <span>{s.tileWindows}</span>
          </button>
          <div className="my-1 border-t border-slate-200 dark:border-slate-800" />
          <button
            type="button"
            onClick={() => quickLaunch('terminal')}
            className="w-full px-3 py-2 flex items-center gap-2.5 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer text-start"
          >
            <Terminal className="w-3.5 h-3.5 text-slate-500" />
            <span>{s.openTerminal}</span>
          </button>
          <button
            type="button"
            onClick={() => quickLaunch('taskmanager')}
            className="w-full px-3 py-2 flex items-center gap-2.5 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer text-start"
          >
            <Activity className="w-3.5 h-3.5 text-slate-500" />
            <span>{s.taskManagerTitle}</span>
          </button>
          <button
            type="button"
            onClick={() => quickLaunch('settings')}
            className="w-full px-3 py-2 flex items-center gap-2.5 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer text-start"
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
            className="w-full px-3 py-2 flex items-center gap-2.5 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer text-start"
          >
            {settings.theme === 'dark' ? (
              <Sun className="w-3.5 h-3.5 text-slate-500" />
            ) : (
              <Moon className="w-3.5 h-3.5 text-slate-500" />
            )}
            <span>{s.toggleTheme}</span>
          </button>
        </div>
      )}

      {/* Overlays */}
      <NotificationCenter />
      <WindowSwitcher />
      <CommandLauncher />
    </div>
  );
};

export default function App() {
  return (
    <OSProvider>
      <DesktopShell />
    </OSProvider>
  );
}
