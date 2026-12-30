import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  CalendarDays,
  CheckSquare,
  Clipboard,
  Globe,
  Layers,
  LayoutGrid,
  Lock,
  Moon,
  Search,
  Sparkles,
  Sun,
  Terminal,
  Workflow,
  FileText,
} from 'lucide-react';
import { useOS } from '../context/OSContext';
import { useCustomApps } from '../context/CustomAppsContext';
import { useWin11 } from '../context/Win11Context';
import { ALL_APP_IDS, getAppLabel } from '../engine/appRegistry';
import { SearchHit, searchWorkspaceAsync } from '../engine/searchEngine';
import { getZoneRect, WORKSPACE_PRESETS, WorkspacePreset } from '../engine/workspaceOrchestrator';
import { workflowStore } from '../engine/workflows';
import { useStrings } from '../i18n';
import { AppIcon } from './AppIcon';
import { VoiceControlButton } from './VoiceControlButton';

export const CommandLauncher: React.FC = () => {
  const os = useOS();
  const customApps = useCustomApps();
  const win11 = useWin11();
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
  } = os;
  const s = useStrings(settings.language);
  const isAr = settings.language === 'ar';
  const [query, setQuery] = useState('');
  const [hits, setHits] = useState<SearchHit[]>([]);
  const [preview, setPreview] = useState<{ title: string; subtitle: string; body: string } | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (launcherOpen) {
      setQuery('');
      setPreview(null);
      window.setTimeout(() => inputRef.current?.focus(), 20);
    }
  }, [launcherOpen]);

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
    const base = ALL_APP_IDS.filter((id) => id !== 'customapp');
    if (!q) return base;
    return base.filter((id) => {
      const ar = getAppLabel(id, 'ar').toLowerCase();
      const en = getAppLabel(id, 'en').toLowerCase();
      const fr = getAppLabel(id, 'fr').toLowerCase();
      return ar.includes(q) || en.includes(q) || fr.includes(q) || id.includes(q);
    });
  }, [q]);

  const matchedCustomApps = useMemo(() => {
    if (!q) return customApps.apps.slice(0, 4);
    return customApps.apps.filter(
      (a) =>
        a.nameAr.toLowerCase().includes(q) ||
        a.nameEn.toLowerCase().includes(q) ||
        a.descriptionAr.toLowerCase().includes(q) ||
        a.descriptionEn.toLowerCase().includes(q)
    );
  }, [customApps.apps, q]);

  const matchedPresets = useMemo(() => {
    if (!q) return WORKSPACE_PRESETS;
    return WORKSPACE_PRESETS.filter(
      (p) =>
        p.nameAr.toLowerCase().includes(q) ||
        p.nameEn.toLowerCase().includes(q) ||
        p.keywords.some((kw) => q.includes(kw))
    );
  }, [q]);

  const matchedSticky = useMemo(() => {
    if (!q) return [];
    return win11.stickyNotes.filter((n) => n.text.toLowerCase().includes(q)).slice(0, 4);
  }, [win11.stickyNotes, q]);

  const matchedWorkflows = useMemo(() => {
    if (!q) return [];
    return workflowStore.getRules().filter((r) => r.name.toLowerCase().includes(q)).slice(0, 4);
  }, [q, launcherOpen]);

  if (!launcherOpen) return null;

  const fileHits = hits.filter((h) => h.kind === 'file');
  const taskHits = hits.filter((h) => h.kind === 'task');
  const eventHits = hits.filter((h) => h.kind === 'event');

  const launchWorkspacePreset = (preset: WorkspacePreset) => {
    if (preset.theme) updateSettings({ theme: preset.theme });
    if (preset.accent) updateSettings({ accent: preset.accent });
    preset.apps.forEach((entry) => openApp(entry.appId));
    window.setTimeout(() => {
      preset.apps.forEach((entry) => {
        const rect = getZoneRect(entry.zone);
        const win = os.windows.find((w) => w.appId === entry.appId);
        if (win && rect) {
          os.applyWindowRect(win.id, rect.x, rect.y, rect.width, rect.height, false);
        }
      });
    }, 90);
    os.pushNotification(
      isAr ? 'منسّق بيئات العمل' : 'Workspace Orchestrator',
      isAr ? `تم تجهيز ${preset.nameAr}` : `Launched ${preset.nameEn}`,
      'success'
    );
    setLauncherOpen(false);
  };

  return (
    <div
      className="fixed inset-0 z-[100] flex items-start justify-center pt-[10vh] px-4 bg-slate-950/50 backdrop-blur-xs"
      onClick={() => setLauncherOpen(false)}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-3xl rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 shadow-2xl overflow-hidden text-slate-900 dark:text-slate-100"
      >
        <div className="flex items-center gap-3 px-4 py-3.5 border-b border-slate-200 dark:border-slate-800">
          <Search className="w-4 h-4 text-slate-400 shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={
              isAr
                ? 'ابحث في الملفات، المهام، المواعيد، التطبيقات، أو بيئات العمل...'
                : s.searchPlaceholder
            }
            className="w-full bg-transparent text-sm outline-none placeholder:text-slate-400 dark:placeholder:text-slate-500"
          />
          <VoiceControlButton />
          <button
            type="button"
            onClick={() => setLauncherOpen(false)}
            className="text-xs text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white px-2 py-1 rounded-md hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer shrink-0"
          >
            Esc
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 max-h-[62vh] overflow-hidden">
          <div className="md:col-span-2 overflow-y-auto os-scroll p-2 space-y-3 border-e border-slate-200 dark:border-slate-800">
            {/* #4 AI Workspace Orchestrator Presets */}
            {matchedPresets.length > 0 && (
              <div>
                <div className="px-2.5 py-1 text-[11px] font-semibold text-indigo-500 flex items-center gap-1.5">
                  <Layers className="w-3.5 h-3.5" />
                  <span>{isAr ? 'بيئات العمل الجاهزة (Orchestrator)' : 'Workspace Orchestrator'}</span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-1">
                  {matchedPresets.map((preset) => (
                    <button
                      key={preset.id}
                      type="button"
                      onMouseEnter={() =>
                        setPreview({
                          title: isAr ? preset.nameAr : preset.nameEn,
                          subtitle: preset.apps.map((a) => a.appId).join(' + '),
                          body: isAr ? preset.descAr : preset.descEn,
                        })
                      }
                      onClick={() => launchWorkspacePreset(preset)}
                      className="w-full px-2.5 py-2 rounded-lg text-start bg-indigo-50/50 dark:bg-indigo-950/25 hover:bg-indigo-100/70 dark:hover:bg-indigo-900/40 cursor-pointer"
                    >
                      <div className="text-xs font-semibold truncate">
                        {isAr ? preset.nameAr : preset.nameEn}
                      </div>
                      <div className="text-[10px] text-slate-500 truncate">
                        {isAr ? preset.descAr : preset.descEn}
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            )}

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
                      onMouseEnter={() =>
                        setPreview({
                          title: getAppLabel(appId, settings.language),
                          subtitle: 'System App',
                          body: appId,
                        })
                      }
                      onClick={() => {
                        openApp(appId);
                        setLauncherOpen(false);
                      }}
                      className="w-full flex items-center gap-2.5 px-2.5 py-1.5 rounded-lg text-start hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                    >
                      <AppIcon appId={appId} size="sm" />
                      <span className="text-xs font-medium truncate">
                        {getAppLabel(appId, settings.language)}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {matchedCustomApps.length > 0 && (
              <div>
                <div className="px-2.5 py-1 text-xs font-medium text-violet-500 flex items-center gap-1">
                  <Sparkles className="w-3 h-3" />
                  <span>{isAr ? 'التطبيقات المخصصة' : 'Custom Apps'}</span>
                </div>
                {matchedCustomApps.map((app) => (
                  <button
                    key={app.id}
                    type="button"
                    onMouseEnter={() =>
                      setPreview({
                        title: isAr ? app.nameAr : app.nameEn,
                        subtitle: `v${app.versions.length} · Custom App`,
                        body: isAr ? app.descriptionAr : app.descriptionEn,
                      })
                    }
                    onClick={() => {
                      openApp('customapp', { customAppId: app.id });
                      setLauncherOpen(false);
                    }}
                    className="w-full px-2.5 py-1.5 rounded-lg text-start hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-between gap-2 text-xs cursor-pointer"
                  >
                    <span className="font-medium truncate">{isAr ? app.nameAr : app.nameEn}</span>
                    <span className="text-[10px] font-mono-tabular text-slate-400">v{app.versions.length}</span>
                  </button>
                ))}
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
                      onMouseEnter={() => {
                        const f = files.find((x) => x.id === hit.id);
                        setPreview({
                          title: hit.title,
                          subtitle: hit.matchReason || 'file',
                          body: (f?.content ?? hit.snippet).slice(0, 320),
                        });
                      }}
                      onClick={() => {
                        const lower = hit.title.toLowerCase();
                        if (lower.endsWith('.csv') || lower.endsWith('.md')) {
                          openApp('workbench', { fileId: hit.id });
                        } else if (/\.(html?|js|ts|tsx|css|json|sh)$/.test(lower)) {
                          openApp('codeide', { fileId: hit.id });
                        } else {
                          openApp('notes', { fileId: hit.id });
                        }
                        setLauncherOpen(false);
                      }}
                      className="w-full flex items-start gap-2.5 px-2.5 py-1.5 rounded-lg text-start hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                    >
                      <FileText className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
                      <div className="min-w-0">
                        <div className="text-xs font-medium truncate">{hit.title}</div>
                        {hit.snippet && (
                          <div className="text-[11px] text-slate-500 truncate">{hit.snippet}</div>
                        )}
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {taskHits.length > 0 && (
              <div>
                <div className="px-2.5 py-1 text-xs font-medium text-slate-500">{s.tasksLabel}</div>
                {taskHits.map((hit) => (
                  <button
                    key={hit.id}
                    type="button"
                    onClick={() => {
                      openApp('tasks');
                      setLauncherOpen(false);
                    }}
                    className="w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg text-start hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer text-xs"
                  >
                    <span className="flex items-center gap-2 truncate">
                      <CheckSquare className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                      <span className="truncate">{hit.title}</span>
                    </span>
                    <span className="text-[10px] font-mono-tabular text-slate-400">{hit.snippet}</span>
                  </button>
                ))}
              </div>
            )}

            {eventHits.length > 0 && (
              <div>
                <div className="px-2.5 py-1 text-xs font-medium text-slate-500">{s.eventsLabel}</div>
                {eventHits.map((hit) => (
                  <button
                    key={hit.id}
                    type="button"
                    onClick={() => {
                      openApp('calendar');
                      setLauncherOpen(false);
                    }}
                    className="w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg text-start hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer text-xs"
                  >
                    <span className="flex items-center gap-2 truncate">
                      <CalendarDays className="w-3.5 h-3.5 text-rose-500 shrink-0" />
                      <span className="truncate">{hit.title}</span>
                    </span>
                    <span className="text-[10px] font-mono-tabular text-slate-400">{hit.snippet}</span>
                  </button>
                ))}
              </div>
            )}

            {matchedSticky.length > 0 && (
              <div>
                <div className="px-2.5 py-1 text-xs font-medium text-amber-500">
                  {isAr ? 'الملاحظات اللاصقة' : 'Sticky Notes'}
                </div>
                {matchedSticky.map((n) => (
                  <div
                    key={n.id}
                    onMouseEnter={() =>
                      setPreview({ title: 'Sticky Note', subtitle: n.color, body: n.text })
                    }
                    className="px-2.5 py-1.5 rounded-lg text-xs text-slate-700 dark:text-slate-200 truncate"
                  >
                    {n.text}
                  </div>
                ))}
              </div>
            )}

            {matchedWorkflows.length > 0 && (
              <div>
                <div className="px-2.5 py-1 text-xs font-medium text-orange-500">Workflows</div>
                {matchedWorkflows.map((wf) => (
                  <button
                    key={wf.id}
                    type="button"
                    onClick={() => {
                      openApp('workflows');
                      setLauncherOpen(false);
                    }}
                    className="w-full px-2.5 py-1.5 rounded-lg text-start hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-2 text-xs cursor-pointer"
                  >
                    <Workflow className="w-3.5 h-3.5 text-orange-500 shrink-0" />
                    <span className="truncate">{wf.name}</span>
                  </button>
                ))}
              </div>
            )}

            <div>
              <div className="px-2.5 py-1 text-xs font-medium text-slate-500">{s.quickActions}</div>
              <div className="grid grid-cols-2 gap-1 text-xs">
                <button type="button" onClick={() => { tileCurrentWorkspace(); setLauncherOpen(false); }} className="flex items-center gap-2 px-2.5 py-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer">
                  <LayoutGrid className="w-3.5 h-3.5 text-slate-400" />
                  <span className="truncate">{s.tileWindows}</span>
                </button>
                <button type="button" onClick={() => { updateSettings({ theme: settings.theme === 'dark' ? 'light' : 'dark' }); setLauncherOpen(false); }} className="flex items-center gap-2 px-2.5 py-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer">
                  {settings.theme === 'dark' ? <Sun className="w-3.5 h-3.5 text-slate-400" /> : <Moon className="w-3.5 h-3.5 text-slate-400" />}
                  <span className="truncate">{s.toggleTheme}</span>
                </button>
                <button type="button" onClick={() => { setLauncherOpen(false); setRunDialogOpen(true); }} className="flex items-center gap-2 px-2.5 py-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer">
                  <Terminal className="w-3.5 h-3.5 text-slate-400" />
                  <span className="truncate">{s.runTitle}</span>
                </button>
                <button type="button" onClick={() => { setLauncherOpen(false); setClipboardOpen(true); }} className="flex items-center gap-2 px-2.5 py-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer">
                  <Clipboard className="w-3.5 h-3.5 text-slate-400" />
                  <span className="truncate">{s.clipboardTitle}</span>
                </button>
                <button type="button" onClick={() => { setLauncherOpen(false); lockSystem(); }} className="flex items-center gap-2 px-2.5 py-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer">
                  <Lock className="w-3.5 h-3.5 text-slate-400" />
                  <span className="truncate">{s.lock}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const order: Array<'ar' | 'en' | 'fr'> = ['ar', 'en', 'fr'];
                    updateSettings({ language: order[(order.indexOf(settings.language) + 1) % order.length] });
                    setLauncherOpen(false);
                  }}
                  className="flex items-center gap-2 px-2.5 py-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                >
                  <Globe className="w-3.5 h-3.5 text-slate-400" />
                  <span className="truncate">{s.toggleLang}</span>
                </button>
              </div>
            </div>
          </div>

          {/* Live Preview Pane */}
          <aside className="hidden md:flex flex-col p-4 bg-slate-50/70 dark:bg-slate-950/60 overflow-y-auto os-scroll">
            <div className="text-[10px] font-semibold uppercase tracking-wide text-slate-400 mb-2">
              {isAr ? 'معاينة فورية' : 'Spotlight Preview'}
            </div>
            {preview ? (
              <div className="space-y-2">
                <div className="text-sm font-semibold text-slate-900 dark:text-white break-words">
                  {preview.title}
                </div>
                <div className="text-[11px] font-mono-tabular text-sky-600 dark:text-sky-400">
                  {preview.subtitle}
                </div>
                <pre className="text-[11px] text-slate-600 dark:text-slate-300 whitespace-pre-wrap font-sans leading-relaxed">
                  {preview.body}
                </pre>
              </div>
            ) : (
              <p className="text-xs text-slate-500 leading-relaxed">
                {isAr
                  ? 'مرّر المؤشر فوق أي نتيجة لعرض محتواها مباشرة، أو اضغط أيقونة الميكروفون للأوامر الصوتية.'
                  : 'Hover any result for instant preview, or tap the mic icon for Voice OS commands.'}
              </p>
            )}
          </aside>
        </div>
      </div>
    </div>
  );
};
