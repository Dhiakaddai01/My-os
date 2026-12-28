import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  CalendarDays,
  CheckSquare,
  Clipboard,
  FileText,
  Globe,
  LayoutGrid,
  Lock,
  Moon,
  Search,
  Sun,
  Terminal,
} from 'lucide-react';
import { useOS } from '../context/OSContext';
import { ALL_APP_IDS, getAppLabel } from '../engine/appRegistry';
import { SearchHit, searchWorkspaceAsync } from '../engine/searchEngine';
import { useStrings } from '../i18n';
import { AppIcon } from './AppIcon';

export const CommandLauncher: React.FC = () => {
  const {
    settings,
    updateSettings,
    files,
    tasks,
    events,
    openApp,
    tileCurrentWorkspace,
    lockSystem,
    launcherOpen,
    setLauncherOpen,
    setRunDialogOpen,
    setClipboardOpen,
  } = useOS();
  const s = useStrings(settings.language);
  const [query, setQuery] = useState('');
  const [hits, setHits] = useState<SearchHit[]>([]);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (launcherOpen) {
      setQuery('');
      window.setTimeout(() => inputRef.current?.focus(), 20);
    }
  }, [launcherOpen]);

  // Background Web Worker search
  useEffect(() => {
    if (!launcherOpen) return;
    let cancelled = false;
    searchWorkspaceAsync({ query, files, tasks, events }).then((res) => {
      if (!cancelled) setHits(res);
    });
    return () => {
      cancelled = true;
    };
  }, [launcherOpen, query, files, tasks, events]);

  const q = query.trim().toLowerCase();

  const matchedApps = useMemo(() => {
    if (!q) return ALL_APP_IDS;
    return ALL_APP_IDS.filter((id) => {
      const ar = getAppLabel(id, 'ar').toLowerCase();
      const en = getAppLabel(id, 'en').toLowerCase();
      const fr = getAppLabel(id, 'fr').toLowerCase();
      return ar.includes(q) || en.includes(q) || fr.includes(q) || id.includes(q);
    });
  }, [q]);

  if (!launcherOpen) return null;

  const fileHits = hits.filter((h) => h.kind === 'file');
  const taskHits = hits.filter((h) => h.kind === 'task');
  const eventHits = hits.filter((h) => h.kind === 'event');

  return (
    <div
      className="fixed inset-0 z-[100] flex items-start justify-center pt-[12vh] px-4 bg-slate-950/45 backdrop-blur-xs"
      onClick={() => setLauncherOpen(false)}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-xl rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 shadow-2xl overflow-hidden text-slate-900 dark:text-slate-100"
      >
        <div className="flex items-center gap-3 px-4 py-3.5 border-b border-slate-200 dark:border-slate-800">
          <Search className="w-4 h-4 text-slate-400 shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={s.searchPlaceholder}
            className="w-full bg-transparent text-sm outline-none placeholder:text-slate-400 dark:placeholder:text-slate-500"
          />
          <button
            type="button"
            onClick={() => setLauncherOpen(false)}
            className="text-xs text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white px-2 py-1 rounded-md hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer shrink-0"
          >
            Esc
          </button>
        </div>

        <div className="max-h-[60vh] overflow-y-auto os-scroll p-2 space-y-3">
          {matchedApps.length > 0 && (
            <div>
              <div className="px-2.5 py-1 text-xs font-medium text-slate-500 dark:text-slate-400">
                {s.appsLabel}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-1">
                {matchedApps.map((appId) => (
                  <button
                    key={appId}
                    type="button"
                    onClick={() => {
                      openApp(appId);
                      setLauncherOpen(false);
                    }}
                    className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-start hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                  >
                    <AppIcon appId={appId} size="sm" />
                    <span className="text-sm font-medium truncate">
                      {getAppLabel(appId, settings.language)}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {fileHits.length > 0 && (
            <div>
              <div className="px-2.5 py-1 text-xs font-medium text-slate-500 dark:text-slate-400">
                {s.filesLabel}
              </div>
              <div className="space-y-0.5">
                {fileHits.map((hit) => (
                  <button
                    key={hit.id}
                    type="button"
                    onClick={() => {
                      openApp('notes', { fileId: hit.id });
                      setLauncherOpen(false);
                    }}
                    className="w-full flex items-start gap-2.5 px-2.5 py-2 rounded-lg text-start hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                  >
                    <FileText className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
                    <div className="min-w-0">
                      <div className="text-sm font-medium truncate">{hit.title}</div>
                      {hit.snippet && (
                        <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                          {hit.snippet}
                        </div>
                      )}
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}

          {taskHits.length > 0 && (
            <div>
              <div className="px-2.5 py-1 text-xs font-medium text-slate-500 dark:text-slate-400">
                {s.tasksLabel}
              </div>
              {taskHits.map((hit) => (
                <button
                  key={hit.id}
                  type="button"
                  onClick={() => {
                    openApp('tasks');
                    setLauncherOpen(false);
                  }}
                  className="w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg text-start hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                >
                  <span className="flex items-center gap-2 text-sm truncate">
                    <CheckSquare className="w-4 h-4 text-emerald-500 shrink-0" />
                    <span className="truncate">{hit.title}</span>
                  </span>
                  <span className="text-[11px] font-mono-tabular text-slate-400">{hit.snippet}</span>
                </button>
              ))}
            </div>
          )}

          {eventHits.length > 0 && (
            <div>
              <div className="px-2.5 py-1 text-xs font-medium text-slate-500 dark:text-slate-400">
                {s.eventsLabel}
              </div>
              {eventHits.map((hit) => (
                <button
                  key={hit.id}
                  type="button"
                  onClick={() => {
                    openApp('calendar');
                    setLauncherOpen(false);
                  }}
                  className="w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg text-start hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                >
                  <span className="flex items-center gap-2 text-sm truncate">
                    <CalendarDays className="w-4 h-4 text-rose-500 shrink-0" />
                    <span className="truncate">{hit.title}</span>
                  </span>
                  <span className="text-[11px] font-mono-tabular text-slate-400">{hit.snippet}</span>
                </button>
              ))}
            </div>
          )}

          <div>
            <div className="px-2.5 py-1 text-xs font-medium text-slate-500 dark:text-slate-400">
              {s.quickActions}
            </div>
            <div className="space-y-0.5">
              <button
                type="button"
                onClick={() => {
                  tileCurrentWorkspace();
                  setLauncherOpen(false);
                }}
                className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-start hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <LayoutGrid className="w-4 h-4 text-slate-400 shrink-0" />
                <span className="text-sm">{s.tileWindows}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  updateSettings({ theme: settings.theme === 'dark' ? 'light' : 'dark' });
                  setLauncherOpen(false);
                }}
                className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-start hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                {settings.theme === 'dark' ? (
                  <Sun className="w-4 h-4 text-slate-400 shrink-0" />
                ) : (
                  <Moon className="w-4 h-4 text-slate-400 shrink-0" />
                )}
                <span className="text-sm">{s.toggleTheme}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setLauncherOpen(false);
                  setRunDialogOpen(true);
                }}
                className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-start hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <Terminal className="w-4 h-4 text-slate-400 shrink-0" />
                <span className="text-sm">{s.runTitle}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setLauncherOpen(false);
                  setClipboardOpen(true);
                }}
                className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-start hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <Clipboard className="w-4 h-4 text-slate-400 shrink-0" />
                <span className="text-sm">{s.clipboardTitle}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setLauncherOpen(false);
                  lockSystem();
                }}
                className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-start hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <Lock className="w-4 h-4 text-slate-400 shrink-0" />
                <span className="text-sm">{s.lock}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  const order: Array<'ar' | 'en' | 'fr'> = ['ar', 'en', 'fr'];
                  const next = order[(order.indexOf(settings.language) + 1) % order.length];
                  updateSettings({ language: next });
                  setLauncherOpen(false);
                }}
                className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-start hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <Globe className="w-4 h-4 text-slate-400 shrink-0" />
                <span className="text-sm">{s.toggleLang}</span>
              </button>
            </div>
          </div>

          {matchedApps.length === 0 && hits.length === 0 && (
            <div className="py-8 text-center text-sm text-slate-500 dark:text-slate-400">
              {s.noResults}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
