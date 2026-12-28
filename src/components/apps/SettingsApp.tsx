import React, { useRef, useState } from 'react';
import {
  Camera,
  Check,
  Download,
  Moon,
  Plus,
  RotateCcw,
  ShieldCheck,
  Sun,
  Trash2,
  Upload,
} from 'lucide-react';
import { AccentColor } from '../../types';
import { useOS } from '../../context/OSContext';
import { useStrings } from '../../i18n';
import { WALLPAPERS } from '../../data/wallpapers';

const ACCENT_OPTIONS: Array<{ id: AccentColor; swatch: string }> = [
  { id: 'blue', swatch: '#2563eb' },
  { id: 'emerald', swatch: '#059669' },
  { id: 'slate', swatch: '#334155' },
  { id: 'amber', swatch: '#d97706' },
];

export const SettingsApp: React.FC<{ windowId: string }> = () => {
  const {
    settings,
    updateSettings,
    snapshots,
    saveSnapshotNow,
    restoreSnapshotById,
    exportWorkspaceJson,
    importWorkspaceJson,
    safeResetLayout,
    resetWorkspace,
    plugins,
    addPlugin,
    togglePlugin,
    deletePlugin,
  } = useOS();
  const s = useStrings(settings.language);

  const [confirmingReset, setConfirmingReset] = useState(false);
  const [pluginCmd, setPluginCmd] = useState('');
  const [pluginTitle, setPluginTitle] = useState('');
  const [pluginScript, setPluginScript] = useState('');
  const importRef = useRef<HTMLInputElement>(null);

  const accentName = (id: AccentColor) => {
    if (id === 'emerald') return s.accentEmerald;
    if (id === 'slate') return s.accentSlate;
    if (id === 'amber') return s.accentAmber;
    return s.accentBlue;
  };

  const handleExport = () => {
    const json = exportWorkspaceJson();
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `my-os-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleAddPlugin = (e: React.FormEvent) => {
    e.preventDefault();
    const cmd = pluginCmd.trim().toLowerCase().replace(/\s+/g, '');
    if (!cmd || !pluginScript.trim()) return;
    addPlugin({
      command: cmd,
      title: pluginTitle.trim() || cmd,
      description: '',
      script: pluginScript.trim(),
      enabled: true,
    });
    setPluginCmd('');
    setPluginTitle('');
    setPluginScript('');
  };

  return (
    <div className="flex-1 overflow-y-auto os-scroll p-6 space-y-7 max-w-3xl">
      {/* Appearance & Language */}
      <section className="space-y-4">
        <h3 className="text-sm font-semibold text-slate-900 dark:text-white">{s.appearance}</h3>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-2">
            <span className="text-xs text-slate-500 dark:text-slate-400">{s.appearance}</span>
            <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-800">
              <button
                type="button"
                onClick={() => updateSettings({ theme: 'light' })}
                className={`flex-1 py-2 px-3 rounded-lg text-xs font-medium flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                  settings.theme === 'light'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                <Sun className="w-3.5 h-3.5" />
                <span>{s.lightMode}</span>
              </button>
              <button
                type="button"
                onClick={() => updateSettings({ theme: 'dark' })}
                className={`flex-1 py-2 px-3 rounded-lg text-xs font-medium flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                  settings.theme === 'dark'
                    ? 'bg-slate-900 text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                <Moon className="w-3.5 h-3.5" />
                <span>{s.darkMode}</span>
              </button>
            </div>
          </div>

          <div className="space-y-2">
            <span className="text-xs text-slate-500 dark:text-slate-400">{s.language}</span>
            <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-800">
              <button
                type="button"
                onClick={() => updateSettings({ language: 'ar' })}
                className={`flex-1 py-2 px-3 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                  settings.language === 'ar'
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                {s.arabic}
              </button>
              <button
                type="button"
                onClick={() => updateSettings({ language: 'en' })}
                className={`flex-1 py-2 px-3 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                  settings.language === 'en'
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                {s.english}
              </button>
            </div>
          </div>
        </div>

        <div className="space-y-2 pt-1">
          <span className="text-xs text-slate-500 dark:text-slate-400">{s.accentColor}</span>
          <div className="flex flex-wrap gap-2">
            {ACCENT_OPTIONS.map((opt) => {
              const active = settings.accent === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => updateSettings({ accent: opt.id })}
                  className={`px-3 py-2 rounded-lg border text-xs font-medium flex items-center gap-2 transition-colors cursor-pointer ${
                    active
                      ? 'border-slate-900 dark:border-white bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-white'
                      : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800/50'
                  }`}
                >
                  <span className="w-3.5 h-3.5 rounded-full shrink-0" style={{ backgroundColor: opt.swatch }} />
                  <span>{accentName(opt.id)}</span>
                </button>
              );
            })}
          </div>
        </div>
      </section>

      <hr className="border-slate-200 dark:border-slate-800" />

      {/* Wallpaper */}
      <section className="space-y-3">
        <h3 className="text-sm font-semibold text-slate-900 dark:text-white">{s.wallpaper}</h3>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {WALLPAPERS.map((wp) => {
            const active = settings.wallpaperId === wp.id;
            return (
              <button
                key={wp.id}
                type="button"
                onClick={() => updateSettings({ wallpaperId: wp.id })}
                className={`group relative rounded-xl overflow-hidden border-2 transition-all cursor-pointer text-start ${
                  active
                    ? 'border-blue-500 ring-2 ring-blue-500/20'
                    : 'border-slate-200 dark:border-slate-800 hover:border-slate-400 dark:hover:border-slate-600'
                }`}
              >
                <div className="aspect-video w-full relative overflow-hidden" style={{ background: wp.fallbackGradient }}>
                  <img
                    src={wp.src}
                    alt={settings.language === 'ar' ? wp.nameAr : wp.nameEn}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover transition-transform duration-200 group-hover:scale-105"
                  />
                  {active && (
                    <span className="absolute top-2 end-2 w-6 h-6 rounded-full bg-blue-600 text-white flex items-center justify-center shadow">
                      <Check className="w-3.5 h-3.5" />
                    </span>
                  )}
                </div>
                <div className="px-3 py-2 text-xs font-medium text-slate-800 dark:text-slate-200 bg-white dark:bg-slate-900">
                  {settings.language === 'ar' ? wp.nameAr : wp.nameEn}
                </div>
              </button>
            );
          })}
        </div>
      </section>

      <hr className="border-slate-200 dark:border-slate-800" />

      {/* User & Desktop Options */}
      <section className="space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-end">
          <div className="space-y-1.5">
            <label htmlFor="os-user-name" className="text-xs text-slate-500 dark:text-slate-400 block">
              {s.userProfile}
            </label>
            <input
              id="os-user-name"
              type="text"
              value={settings.userName}
              onChange={(e) => updateSettings({ userName: e.target.value })}
              className="w-full h-9 px-3 rounded-lg text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 outline-none focus:border-blue-500"
            />
          </div>

          <div className="space-y-2">
            <label className="flex items-center justify-between gap-3 cursor-pointer">
              <span className="text-sm text-slate-800 dark:text-slate-200">{s.desktopIcons}</span>
              <input
                type="checkbox"
                checked={settings.showDesktopIcons}
                onChange={(e) => updateSettings({ showDesktopIcons: e.target.checked })}
                className="w-4 h-4 accent-blue-600 cursor-pointer"
              />
            </label>
            <label className="flex items-center justify-between gap-3 cursor-pointer">
              <span className="text-sm text-slate-800 dark:text-slate-200">{s.desktopWidgets}</span>
              <input
                type="checkbox"
                checked={settings.showWidgets}
                onChange={(e) => updateSettings({ showWidgets: e.target.checked })}
                className="w-4 h-4 accent-blue-600 cursor-pointer"
              />
            </label>
          </div>
        </div>
      </section>

      <hr className="border-slate-200 dark:border-slate-800" />

      {/* Global Shortcuts Reference / Editor */}
      <section className="space-y-3">
        <h3 className="text-sm font-semibold text-slate-900 dark:text-white">{s.shortcutsTitle}</h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
          {(Object.entries(settings.shortcuts) as Array<[keyof typeof settings.shortcuts, string]>).map(
            ([key, val]) => (
              <div
                key={key}
                className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-800"
              >
                <span className="text-slate-600 dark:text-slate-300">{key}</span>
                <input
                  type="text"
                  value={val}
                  dir="ltr"
                  onChange={(e) =>
                    updateSettings({
                      shortcuts: { ...settings.shortcuts, [key]: e.target.value },
                    })
                  }
                  className="w-24 text-center font-mono-tabular px-2 py-1 rounded bg-slate-100 dark:bg-slate-800 outline-none focus:ring-1 focus:ring-blue-500"
                />
              </div>
            ),
          )}
        </div>
      </section>

      <hr className="border-slate-200 dark:border-slate-800" />

      {/* Plugins & Terminal Scripts */}
      <section className="space-y-3">
        <h3 className="text-sm font-semibold text-slate-900 dark:text-white">{s.pluginsTitle}</h3>
        <div className="space-y-2">
          {plugins.map((p) => (
            <div
              key={p.id}
              className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3"
            >
              <div className="min-w-0">
                <div className="text-xs font-semibold text-slate-900 dark:text-white flex items-center gap-2">
                  <span className="font-mono-tabular text-blue-600 dark:text-blue-400">{p.command}</span>
                  <span>{p.title}</span>
                </div>
                <pre className="text-[11px] font-mono-tabular text-slate-500 dark:text-slate-400 mt-1 truncate">
                  {p.script.replace(/\n/g, ' ; ')}
                </pre>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <input
                  type="checkbox"
                  checked={p.enabled}
                  onChange={() => togglePlugin(p.id)}
                  className="w-4 h-4 accent-blue-600 cursor-pointer"
                />
                <button
                  type="button"
                  onClick={() => deletePlugin(p.id)}
                  className="p-1 text-slate-400 hover:text-rose-600 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>

        <form onSubmit={handleAddPlugin} className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-800 space-y-2">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <input
              type="text"
              value={pluginCmd}
              onChange={(e) => setPluginCmd(e.target.value)}
              placeholder={s.pluginCommand}
              dir="ltr"
              className="h-8 px-2.5 rounded-lg text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 outline-none"
            />
            <input
              type="text"
              value={pluginTitle}
              onChange={(e) => setPluginTitle(e.target.value)}
              placeholder={s.pluginTitle}
              className="h-8 px-2.5 rounded-lg text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 outline-none"
            />
          </div>
          <textarea
            value={pluginScript}
            onChange={(e) => setPluginScript(e.target.value)}
            placeholder={s.pluginScript}
            rows={2}
            dir="ltr"
            className="w-full p-2.5 rounded-lg text-xs font-mono-tabular bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 outline-none resize-none"
          />
          <button
            type="submit"
            className="h-8 px-3 rounded-lg text-xs font-medium text-white flex items-center gap-1.5 cursor-pointer"
            style={{ backgroundColor: 'var(--os-accent)' }}
          >
            <Plus className="w-3.5 h-3.5" />
            <span>{s.addPlugin}</span>
          </button>
        </form>
      </section>

      <hr className="border-slate-200 dark:border-slate-800" />

      {/* Backups, Snapshots & Recovery */}
      <section className="space-y-4">
        <h3 className="text-sm font-semibold text-slate-900 dark:text-white">{s.workspaceData}</h3>
        <p className="text-xs text-slate-500 dark:text-slate-400">{s.resetHint}</p>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={handleExport}
            className="px-3.5 py-2 rounded-lg text-xs font-medium border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-1.5 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>{s.exportBackup}</span>
          </button>
          <button
            type="button"
            onClick={() => importRef.current?.click()}
            className="px-3.5 py-2 rounded-lg text-xs font-medium border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-1.5 cursor-pointer"
          >
            <Upload className="w-3.5 h-3.5" />
            <span>{s.importBackup}</span>
          </button>
          <input
            ref={importRef}
            type="file"
            accept="application/json,.json"
            className="hidden"
            onChange={async (e) => {
              const f = e.target.files?.[0];
              if (f) {
                const text = await f.text();
                await importWorkspaceJson(text);
                e.target.value = '';
              }
            }}
          />
          <button
            type="button"
            onClick={() => saveSnapshotNow()}
            className="px-3.5 py-2 rounded-lg text-xs font-medium border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-1.5 cursor-pointer"
          >
            <Camera className="w-3.5 h-3.5" />
            <span>{s.createSnapshot}</span>
          </button>
          <button
            type="button"
            onClick={safeResetLayout}
            className="px-3.5 py-2 rounded-lg text-xs font-medium border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-1.5 cursor-pointer"
          >
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>{s.safeRecovery}</span>
          </button>
        </div>

        {/* Snapshots List */}
        <div className="space-y-2">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            {s.snapshotsTitle}
          </div>
          {snapshots.length === 0 ? (
            <p className="text-xs text-slate-400">{s.noSnapshots}</p>
          ) : (
            <div className="divide-y divide-slate-200 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
              {snapshots.map((snap) => (
                <div key={snap.id} className="px-3 py-2 flex items-center justify-between gap-2 text-xs">
                  <div className="min-w-0">
                    <span className="font-medium text-slate-800 dark:text-slate-100">{snap.label}</span>
                    <span className="text-slate-400 font-mono-tabular ms-2">
                      {(snap.sizeBytes / 1024).toFixed(1)} KB
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => restoreSnapshotById(snap.id)}
                    className="px-2.5 py-1 rounded-md border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer shrink-0"
                  >
                    {s.restoreSnapshot}
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Factory Reset */}
        {!confirmingReset ? (
          <button
            type="button"
            onClick={() => setConfirmingReset(true)}
            className="px-3.5 py-2 rounded-lg text-xs font-medium border border-rose-300 dark:border-rose-800 text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 flex items-center gap-1.5 cursor-pointer transition-colors"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>{s.resetWorkspace}</span>
          </button>
        ) : (
          <div className="p-4 rounded-xl border border-rose-200 dark:border-rose-900/60 bg-rose-50/70 dark:bg-rose-950/30 space-y-3">
            <p className="text-xs text-rose-800 dark:text-rose-200">{s.resetConfirm}</p>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={async () => {
                  await resetWorkspace();
                  setConfirmingReset(false);
                }}
                className="px-3 py-1.5 rounded-lg text-xs font-medium bg-rose-600 text-white hover:bg-rose-700 cursor-pointer"
              >
                {s.confirm}
              </button>
              <button
                type="button"
                onClick={() => setConfirmingReset(false)}
                className="px-3 py-1.5 rounded-lg text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800 cursor-pointer"
              >
                {s.cancel}
              </button>
            </div>
          </div>
        )}
      </section>
    </div>
  );
};
