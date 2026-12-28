import React, { useState } from 'react';
import { FilePlus, FolderPlus, Image, Moon, Sun, Terminal } from 'lucide-react';
import { AppId, WindowState } from './types';
import { OSProvider, useOS } from './context/OSContext';
import { useStrings } from './i18n';
import { WALLPAPERS } from './data/wallpapers';
import { TopBar } from './components/TopBar';
import { Dock } from './components/Dock';
import { DesktopIcons } from './components/DesktopIcons';
import { WindowFrame } from './components/WindowFrame';
import { CommandLauncher } from './components/CommandLauncher';
import { FilesApp } from './components/apps/FilesApp';
import { NotesApp } from './components/apps/NotesApp';
import { TasksApp } from './components/apps/TasksApp';
import { CalendarApp } from './components/apps/CalendarApp';
import { TerminalApp } from './components/apps/TerminalApp';
import { CalculatorApp } from './components/apps/CalculatorApp';
import { SettingsApp } from './components/apps/SettingsApp';

function renderApp(win: WindowState) {
  switch (win.appId) {
    case 'files':
      return <FilesApp />;
    case 'notes':
      return <NotesApp initialFileId={win.payload?.fileId} />;
    case 'tasks':
      return <TasksApp />;
    case 'calendar':
      return <CalendarApp />;
    case 'terminal':
      return <TerminalApp />;
    case 'calculator':
      return <CalculatorApp />;
    case 'settings':
      return <SettingsApp />;
    default:
      return null;
  }
}

const DesktopShell: React.FC = () => {
  const {
    settings,
    updateSettings,
    windows,
    activeWindowId,
    openApp,
    createFileNode,
    files,
  } = useOS();
  const s = useStrings(settings.language);
  const [contextMenu, setContextMenu] = useState<{ x: number; y: number } | null>(null);
  const [wallpaperFailed, setWallpaperFailed] = useState<Record<string, boolean>>({});

  const wallpaper =
    WALLPAPERS.find((w) => w.id === settings.wallpaperId) ?? WALLPAPERS[0];

  const handleDesktopContextMenu = (e: React.MouseEvent<HTMLDivElement>) => {
    e.preventDefault();
    const menuW = 200;
    const menuH = 210;
    const x = Math.min(e.clientX, window.innerWidth - menuW - 8);
    const y = Math.min(e.clientY, window.innerHeight - menuH - 8);
    setContextMenu({ x, y });
  };

  const quickNewNote = () => {
    const count = files.filter((f) => f.type === 'file').length + 1;
    const name = settings.language === 'ar' ? `ملاحظة ${count}.txt` : `note-${count}.txt`;
    const created = createFileNode(name, 'file', null, '');
    openApp('notes', { fileId: created.id });
    setContextMenu(null);
  };

  const quickNewFolder = () => {
    const count = files.filter((f) => f.type === 'folder').length + 1;
    const name = settings.language === 'ar' ? `مجلد ${count}` : `Folder ${count}`;
    createFileNode(name, 'folder', null);
    openApp('files');
    setContextMenu(null);
  };

  const quickLaunch = (appId: AppId) => {
    openApp(appId);
    setContextMenu(null);
  };

  return (
    <div
      className="relative w-screen h-screen overflow-hidden"
      onClick={() => setContextMenu(null)}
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
        {/* Subtle top/bottom scrim for crisp legibility */}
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

      {/* Desktop Shortcut Icons */}
      <DesktopIcons />

      {/* Open Windows */}
      <main className="relative z-20 pointer-events-none w-full h-full">
        {windows.map((win) => (
          <div key={win.id} className="pointer-events-auto">
            <WindowFrame win={win} isActive={win.id === activeWindowId}>
              {renderApp(win)}
            </WindowFrame>
          </div>
        ))}
      </main>

      {/* Bottom Dock */}
      <Dock />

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

      {/* Command Palette Launcher (Ctrl+K) */}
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
