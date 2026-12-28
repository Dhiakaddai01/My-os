import React, { useMemo, useState } from 'react';
import {
  FileText,
  Lock,
  Power,
  RotateCw,
  Search,
  ShieldCheck,
  User,
} from 'lucide-react';
import { useOS } from '../context/OSContext';
import { ALL_APP_IDS, getAppLabel } from '../engine/appRegistry';
import { useStrings } from '../i18n';
import { AppIcon } from './AppIcon';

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
  const [query, setQuery] = useState('');
  const [powerOpen, setPowerOpen] = useState(false);

  const filteredApps = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return ALL_APP_IDS;
    return ALL_APP_IDS.filter((id) => {
      return (
        getAppLabel(id, 'ar').toLowerCase().includes(q) ||
        getAppLabel(id, 'en').toLowerCase().includes(q) ||
        getAppLabel(id, 'fr').toLowerCase().includes(q) ||
        id.includes(q)
      );
    });
  }, [query]);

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
        className={`animate-flyout-up fixed bottom-14 ${
          settings.taskbarAlign === 'center'
            ? 'left-1/2 -translate-x-1/2'
            : 'start-3'
        } w-[min(580px,calc(100vw-20px))] rounded-2xl win-mica border border-slate-900/12 dark:border-white/12 shadow-2xl overflow-hidden text-slate-900 dark:text-slate-100`}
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
              className="w-full h-10 ps-10 pe-4 rounded-full text-sm bg-white/85 dark:bg-slate-900/75 border border-slate-900/10 dark:border-white/12 outline-none focus:border-blue-500"
            />
          </div>
        </div>

        {/* Pinned Apps */}
        <div className="px-6 py-2">
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-semibold text-slate-800 dark:text-slate-200">
              {s.pinned}
            </span>
          </div>
          <div className="grid grid-cols-4 sm:grid-cols-5 gap-2">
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
