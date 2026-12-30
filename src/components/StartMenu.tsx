import React, { useMemo, useState } from 'react';
import {
  FileText,
  FolderPlus,
  Lock,
  Power,
  RotateCw,
  Search,
  ShieldCheck,
  Trash2,
  User,
} from 'lucide-react';
import { useOS } from '../context/OSContext';
import { useCustomApps } from '../context/CustomAppsContext';
import { useWin11 } from '../context/Win11Context';
import { ALL_APP_IDS, APP_REGISTRY, getAppLabel } from '../engine/appRegistry';
import { getCustomAppDisplayName } from '../engine/customApps';
import { useStrings } from '../i18n';
import { AppIcon } from './AppIcon';
import { CustomAppIcon } from './CustomAppIcon';

export const StartMenu: React.FC = () => {
  const {
    settings,
    files,
    recentFileIds,
    openApp,
    openFileWithDefaultApp,
    startOpen,
    setStartOpen,
    lockSystem,
    safeResetLayout,
  } = useOS();
  const s = useStrings(settings.language);
  const { apps: customApps } = useCustomApps();
  const { startFolders, addStartFolder, deleteStartFolder } = useWin11();
  const [query, setQuery] = useState('');
  const [openFolderId, setOpenFolderId] = useState<string | null>(null);
  const [newFolderName, setNewFolderName] = useState('');
  const [addingFolder, setAddingFolder] = useState(false);
  const [powerOpen, setPowerOpen] = useState(false);

  const visibleBuiltInIds = useMemo(
    () => ALL_APP_IDS.filter((id) => APP_REGISTRY[id].pinnedInStart),
    []
  );

  const filteredApps = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return visibleBuiltInIds;
    return visibleBuiltInIds.filter((id) => {
      return (
        getAppLabel(id, 'ar').toLowerCase().includes(q) ||
        getAppLabel(id, 'en').toLowerCase().includes(q) ||
        getAppLabel(id, 'fr').toLowerCase().includes(q) ||
        id.includes(q)
      );
    });
  }, [query, visibleBuiltInIds]);

  const filteredCustomApps = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return customApps;
    return customApps.filter(
      (a) =>
        a.nameAr.toLowerCase().includes(q) ||
        a.nameEn.toLowerCase().includes(q) ||
        a.descriptionAr.toLowerCase().includes(q) ||
        a.descriptionEn.toLowerCase().includes(q)
    );
  }, [query, customApps]);

  const recentFiles = useMemo(() => {
    return recentFileIds
      .map((id) => files.find((f) => f.id === id && !f.trashedAt))
      .filter((f): f is NonNullable<typeof f> => Boolean(f))
      .slice(0, 6);
  }, [recentFileIds, files]);

  if (!startOpen) return null;

  return (
    <div className="fixed inset-0 z-[70]" onClick={() => setStartOpen(false)}>
      <div
        onClick={(e) => e.stopPropagation()}
        className="animate-flyout-up fixed bottom-[76px] sm:bottom-[82px] inset-x-2 sm:inset-x-auto sm:left-1/2 sm:-translate-x-1/2 sm:w-[min(600px,calc(100vw-20px))] max-h-[calc(100dvh-132px)] flex flex-col rounded-[28px] ios-glass border border-white/45 dark:border-white/14 overflow-hidden text-slate-900 dark:text-slate-100"
      >
        {/* Search Bar */}
        <div className="p-5 pb-3">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute top-1/2 -translate-y-1/2 start-3.5 pointer-events-none" />
            <input
              type="text"
              autoFocus
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={s.searchPlaceholder}
              className="w-full h-11 ps-10 pe-4 rounded-full text-sm bg-white/80 dark:bg-white/10 border border-white/45 dark:border-white/14 outline-none focus:ring-2 focus:ring-sky-500/40"
            />
          </div>
        </div>

        {/* Pinned Apps & Start Folders (#21) */}
        <div className="px-6 py-2">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-semibold text-slate-800 dark:text-slate-200">
              {s.pinned}
            </span>
            <button
              type="button"
              onClick={() => setAddingFolder((p) => !p)}
              className="text-[10px] font-medium flex items-center gap-1 px-2 py-0.5 rounded-full bg-slate-900/6 dark:bg-white/10 hover:bg-slate-900/12 cursor-pointer"
            >
              <FolderPlus className="w-3 h-3" />
              <span>{settings.language === 'ar' ? 'مجلد تطبيقات' : 'New Folder'}</span>
            </button>
          </div>

          {addingFolder && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!newFolderName.trim()) return;
                addStartFolder(newFolderName.trim(), ['files', 'notes']);
                setNewFolderName('');
                setAddingFolder(false);
              }}
              className="flex gap-1.5 mb-2"
            >
              <input
                type="text"
                value={newFolderName}
                onChange={(e) => setNewFolderName(e.target.value)}
                placeholder={settings.language === 'ar' ? 'اسم المجلد...' : 'Folder name...'}
                className="flex-1 h-7 px-2.5 rounded-lg text-[11px] bg-white/80 dark:bg-white/10 outline-none border border-slate-300/60 dark:border-white/15"
              />
              <button type="submit" className="h-7 px-3 rounded-lg text-[11px] font-semibold bg-sky-600 text-white cursor-pointer">
                +
              </button>
            </form>
          )}

          {!query.trim() && startFolders.length > 0 && (
            <div className="flex flex-wrap gap-1.5 mb-2.5">
              {startFolders.map((folder) => {
                const isOpen = openFolderId === folder.id;
                return (
                  <div
                    key={folder.id}
                    className={`rounded-xl border transition-colors ${
                      isOpen
                        ? 'bg-sky-500/12 border-sky-500/35 w-full p-2'
                        : 'bg-white/55 dark:bg-white/8 border-white/35 dark:border-white/10 px-2.5 py-1.5 flex items-center gap-1.5'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 w-full">
                      <button
                        type="button"
                        onClick={() => setOpenFolderId(isOpen ? null : folder.id)}
                        className="flex items-center gap-1.5 text-[11px] font-semibold cursor-pointer"
                      >
                        <span>📁</span>
                        <span>{folder.name}</span>
                        <span className="text-[10px] text-slate-500">({folder.appIds.length})</span>
                      </button>
                      {isOpen && (
                        <button
                          type="button"
                          onClick={() => {
                            deleteStartFolder(folder.id);
                            setOpenFolderId(null);
                          }}
                          className="text-rose-500 hover:opacity-80 cursor-pointer"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      )}
                    </div>
                    {isOpen && (
                      <div className="grid grid-cols-4 gap-1.5 mt-2">
                        {folder.appIds.map((aid) => (
                          <button
                            key={aid}
                            type="button"
                            onClick={() => {
                              openApp(aid);
                              setStartOpen(false);
                            }}
                            className="p-2 rounded-lg flex flex-col items-center gap-1 hover:bg-white/50 dark:hover:bg-white/10 cursor-pointer"
                          >
                            <AppIcon appId={aid} size="md" />
                            <span className="text-[10px] truncate max-w-full">
                              {getAppLabel(aid, settings.language)}
                            </span>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          <div className="grid grid-cols-4 sm:grid-cols-5 gap-2 max-h-52 overflow-y-auto os-scroll">
            {filteredApps.map((appId) => (
              <button
                key={appId}
                type="button"
                onClick={() => {
                  openApp(appId);
                  setStartOpen(false);
                }}
                className="p-2.5 rounded-xl flex flex-col items-center gap-2 hover:bg-slate-900/6 dark:hover:bg-white/10 transition-colors cursor-pointer"
              >
                <AppIcon appId={appId} size="lg" />
                <span className="text-[11px] font-medium text-center leading-tight line-clamp-1">
                  {getAppLabel(appId, settings.language)}
                </span>
              </button>
            ))}

            {filteredCustomApps.map((app) => (
              <button
                key={app.id}
                type="button"
                onClick={() => {
                  openApp('customapp', { customAppId: app.id }, true);
                  setStartOpen(false);
                }}
                className="relative p-2.5 rounded-xl flex flex-col items-center gap-2 hover:bg-slate-900/6 dark:hover:bg-white/10 transition-colors cursor-pointer"
              >
                <CustomAppIcon icon={app.icon} color={app.color} size="lg" />
                {app.lastError && (
                  <span className="w-2 h-2 rounded-full bg-rose-500 ring-2 ring-white absolute top-2 end-3" />
                )}
                <span className="text-[11px] font-medium text-center leading-tight line-clamp-1">
                  {getCustomAppDisplayName(app, settings.language)}
                </span>
              </button>
            ))}
          </div>
        </div>

        {/* Recommended / Recent Files */}
        <div className="px-6 py-4">
          <div className="text-xs font-semibold text-slate-800 dark:text-slate-200 mb-2.5">
            {s.recommended}
          </div>
          {recentFiles.length === 0 ? (
            <p className="text-xs text-slate-500 dark:text-slate-400 py-2">{s.noRecent}</p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
              {recentFiles.map((file) => (
                <button
                  key={file.id}
                  type="button"
                  onClick={() => {
                    openFileWithDefaultApp(file);
                    setStartOpen(false);
                  }}
                  className="px-3 py-2 rounded-lg flex items-center gap-2.5 text-start hover:bg-slate-900/6 dark:hover:bg-white/10 transition-colors cursor-pointer"
                >
                  <FileText className="w-4 h-4 text-sky-600 dark:text-sky-400 shrink-0" />
                  <div className="min-w-0">
                    <div className="text-xs font-medium truncate">{file.name}</div>
                    <div className="text-[10px] text-slate-500 dark:text-slate-400 font-mono-tabular">
                      {new Date(file.updatedAt).toLocaleDateString()}
                    </div>
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Bottom User & Power Bar */}
        <div className="relative px-6 py-3 bg-slate-900/5 dark:bg-slate-950/45 border-t border-slate-900/8 dark:border-white/8 flex items-center justify-between">
          <button
            type="button"
            onClick={() => {
              openApp('settings');
              setStartOpen(false);
            }}
            className="flex items-center gap-2.5 px-2 py-1.5 rounded-lg hover:bg-slate-900/8 dark:hover:bg-white/10 cursor-pointer"
          >
            <div className="w-7 h-7 rounded-full bg-slate-800 dark:bg-slate-700 text-white flex items-center justify-center">
              <User className="w-4 h-4" />
            </div>
            <span className="text-xs font-medium">{settings.userName}</span>
          </button>

          <div className="relative">
            <button
              type="button"
              onClick={() => setPowerOpen((p) => !p)}
              aria-label="Power"
              className="w-8 h-8 rounded-lg flex items-center justify-center hover:bg-slate-900/10 dark:hover:bg-white/12 cursor-pointer"
            >
              <Power className="w-4 h-4" />
            </button>
            {powerOpen && (
              <div className="absolute bottom-10 end-0 w-44 py-1.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 shadow-xl text-xs">
                <button
                  type="button"
                  onClick={() => {
                    setPowerOpen(false);
                    lockSystem();
                  }}
                  className="w-full px-3 py-2 flex items-center gap-2 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                >
                  <Lock className="w-3.5 h-3.5" />
                  <span>{s.lock}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setPowerOpen(false);
                    setStartOpen(false);
                    safeResetLayout();
                  }}
                  className="w-full px-3 py-2 flex items-center gap-2 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                >
                  <ShieldCheck className="w-3.5 h-3.5" />
                  <span>{s.safeRecovery}</span>
                </button>
                <button
                  type="button"
                  onClick={() => window.location.reload()}
                  className="w-full px-3 py-2 flex items-center gap-2 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                >
                  <RotateCw className="w-3.5 h-3.5" />
                  <span>{s.reloadWindow}</span>
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
