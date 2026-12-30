import React, { useRef, useState } from 'react';
import {
  Accessibility,
  BellOff,
  Camera,
  Check,
  Database,
  Download,
  Info,
  Keyboard,
  LayoutTemplate,
  Moon,
  Palette,
  Plus,
  Puzzle,
  RotateCcw,
  Search,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Sun,
  Sunset,
  Trash2,
  Upload,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { AccentColor, Language } from '../../types';
import { useOS } from '../../context/OSContext';
import { useAI } from '../../context/AIContext';
import { AIPersonaMode, AIThinkingLevel } from '../../engine/aiKernel';
import { useStrings } from '../../i18n';
import { WALLPAPERS } from '../../data/wallpapers';
import { PWAInstallButton } from '../PWAInstallButton';
import { Win11SettingsPanel } from './Win11SettingsPanel';

type SettingsTab =
  | 'system'
  | 'win11'
  | 'ai'
  | 'personalization'
  | 'accessibility'
  | 'shortcuts'
  | 'plugins'
  | 'storage'
  | 'about';

const ACCENT_OPTIONS: Array<{ id: AccentColor; swatch: string }> = [
  { id: 'blue', swatch: '#0078d4' },
  { id: 'indigo', swatch: '#4f46e5' },
  { id: 'emerald', swatch: '#059669' },
  { id: 'rose', swatch: '#e11d48' },
  { id: 'amber', swatch: '#d97706' },
  { id: 'slate', swatch: '#334155' },
];

export const SettingsApp: React.FC<{ windowId: string }> = () => {
  const {
    settings,
    updateSettings,
    storageEngine,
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
    kernelLogs,
    openApp,
  } = useOS();
  const ai = useAI();
  const s = useStrings(settings.language);

  const [tab, setTab] = useState<SettingsTab>('personalization');
  const [confirmingReset, setConfirmingReset] = useState(false);
  const [pluginCmd, setPluginCmd] = useState('');
  const [pluginTitle, setPluginTitle] = useState('');
  const [pluginScript, setPluginScript] = useState('');
  const [navSearch, setNavSearch] = useState('');
  const [lastBackupHash, setLastBackupHash] = useState<string | null>(null);
  const importRef = useRef<HTMLInputElement>(null);

  const accentName = (id: AccentColor) => {
    if (id === 'emerald') return s.accentEmerald;
    if (id === 'slate') return s.accentSlate;
    if (id === 'amber') return s.accentAmber;
    if (id === 'rose') return s.accentRose;
    if (id === 'indigo') return s.accentIndigo;
    return s.accentBlue;
  };

  const wallpaperName = (wp: (typeof WALLPAPERS)[number]) => {
    if (settings.language === 'ar') return wp.nameAr;
    if (settings.language === 'fr') return wp.nameFr;
    return wp.nameEn;
  };

  const handleExport = async () => {
    const json = exportWorkspaceJson();
    if (typeof crypto?.subtle !== 'undefined') {
      const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(json));
      const hex = Array.from(new Uint8Array(digest))
        .map((b) => b.toString(16).padStart(2, '0'))
        .join('');
      setLastBackupHash(hex);
    }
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

  const navItems: Array<{ id: SettingsTab; label: string; icon: React.ReactNode }> = [
    { id: 'system', label: s.system, icon: <SlidersHorizontal className="w-4 h-4" /> },
    { id: 'win11', label: settings.language === 'ar' ? 'ويندوز 11' : 'Windows 11', icon: <LayoutTemplate className="w-4 h-4" /> },
    { id: 'ai', label: settings.language === 'ar' ? 'الذكاء والتوأم (AI)' : 'AI Core & Twin', icon: <Sparkles className="w-4 h-4" /> },
    { id: 'personalization', label: s.appearance, icon: <Palette className="w-4 h-4" /> },
    { id: 'accessibility', label: s.accessibility, icon: <Accessibility className="w-4 h-4" /> },
    { id: 'shortcuts', label: s.multitasking, icon: <Keyboard className="w-4 h-4" /> },
    { id: 'plugins', label: s.pluginsTitle, icon: <Puzzle className="w-4 h-4" /> },
    { id: 'storage', label: s.workspaceData, icon: <Database className="w-4 h-4" /> },
    { id: 'about', label: s.about, icon: <Info className="w-4 h-4" /> },
  ];

  const langOptions: Array<{ id: Language; label: string }> = [
    { id: 'ar', label: s.arabic },
    { id: 'en', label: s.english },
    { id: 'fr', label: s.french },
  ];

  return (
    <div className="flex-1 flex flex-col sm:flex-row overflow-hidden">
      {/* Windows 11 Left Sidebar Navigation */}
      <nav className="sm:w-56 shrink-0 border-b sm:border-b-0 sm:border-e border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-900/60 p-3 flex sm:flex-col gap-1 overflow-x-auto sm:overflow-y-auto os-scroll">
        <div className="hidden sm:flex items-center gap-2.5 px-2.5 py-2.5 mb-2">
          <div
            className="w-9 h-9 rounded-full flex items-center justify-center text-white text-sm font-semibold shrink-0"
            style={{ backgroundColor: 'var(--os-accent)' }}
          >
            {(settings.userName || 'U').slice(0, 1).toUpperCase()}
          </div>
          <div className="min-w-0">
            <div className="text-sm font-semibold text-slate-900 dark:text-white truncate">
              {settings.userName}
            </div>
            <div className="text-[11px] text-slate-500 dark:text-slate-400">My-os 11</div>
          </div>
        </div>

        <div className="hidden sm:block relative mb-2">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute start-2.5 top-2" />
          <input
            type="text"
            value={navSearch}
            onChange={(e) => setNavSearch(e.target.value)}
            placeholder={settings.language === 'ar' ? 'بحث بالإعدادات...' : 'Find setting...'}
            className="w-full h-7 ps-8 pe-2 rounded-lg text-[11px] bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 outline-none focus:border-blue-500"
          />
        </div>

        {navItems
          .filter((item) => !navSearch.trim() || item.label.toLowerCase().includes(navSearch.trim().toLowerCase()))
          .map((item) => {
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`relative px-3 py-2 rounded-lg text-xs font-medium flex items-center gap-2.5 transition-colors cursor-pointer whitespace-nowrap shrink-0 text-start ${
                active
                  ? 'bg-slate-200/80 dark:bg-slate-800 text-slate-900 dark:text-white'
                  : 'text-slate-600 dark:text-slate-400 hover:bg-slate-200/45 dark:hover:bg-slate-800/50'
              }`}
            >
              {active && (
                <span
                  className="hidden sm:block absolute start-0 top-2 bottom-2 w-0.5 rounded-full"
                  style={{ backgroundColor: 'var(--os-accent)' }}
                />
              )}
              {item.icon}
              <span className="truncate">{item.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Main Content Pane */}
      <div className="flex-1 overflow-y-auto os-scroll p-5 sm:p-6 space-y-6">
        {tab === 'system' && (
          <div className="space-y-5 max-w-2xl">
            <h2 className="text-lg font-semibold text-slate-900 dark:text-white">{s.system}</h2>

            <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 space-y-1.5">
              <label htmlFor="os-user-name" className="text-xs font-medium text-slate-600 dark:text-slate-300 block">
                {s.userProfile}
              </label>
              <input
                id="os-user-name"
                type="text"
                value={settings.userName}
                onChange={(e) => updateSettings({ userName: e.target.value })}
                className="w-full max-w-xs h-9 px-3 rounded-lg text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 outline-none focus:border-blue-500"
              />
            </div>

            <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 space-y-4">
              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="flex items-center gap-2 font-medium text-slate-800 dark:text-slate-200">
                    <Sun className="w-4 h-4" />
                    <span>{s.brightness}</span>
                  </span>
                  <span className="font-mono-tabular text-slate-500">{settings.brightness}%</span>
                </div>
                <input
                  type="range"
                  min={50}
                  max={110}
                  value={settings.brightness}
                  onChange={(e) => updateSettings({ brightness: Number(e.target.value) })}
                  className="w-full accent-blue-600 cursor-pointer"
                />
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <button
                    type="button"
                    onClick={() => updateSettings({ muted: !settings.muted })}
                    className="flex items-center gap-2 font-medium text-slate-800 dark:text-slate-200 cursor-pointer"
                  >
                    {settings.muted ? (
                      <VolumeX className="w-4 h-4 text-rose-500" />
                    ) : (
                      <Volume2 className="w-4 h-4" />
                    )}
                    <span>{settings.muted ? s.muted : s.volume}</span>
                  </button>
                  <span className="font-mono-tabular text-slate-500">
                    {settings.muted ? '0%' : `${settings.volume}%`}
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={settings.muted ? 0 : settings.volume}
                  onChange={(e) =>
                    updateSettings({
                      volume: Number(e.target.value),
                      muted: Number(e.target.value) === 0,
                    })
                  }
                  className="w-full accent-blue-600 cursor-pointer"
                />
              </div>
            </div>

            <div className="divide-y divide-slate-200 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
              <label className="px-4 py-3 flex items-center justify-between gap-3 cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/40">
                <span className="flex items-center gap-2.5 text-sm text-slate-800 dark:text-slate-200">
                  <Sunset className="w-4 h-4 text-amber-500" />
                  <span>{s.nightLight}</span>
                </span>
                <input
                  type="checkbox"
                  checked={settings.nightLight}
                  onChange={(e) => updateSettings({ nightLight: e.target.checked })}
                  className="w-4 h-4 accent-blue-600 cursor-pointer"
                />
              </label>
              <label className="px-4 py-3 flex items-center justify-between gap-3 cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/40">
                <span className="flex items-center gap-2.5 text-sm text-slate-800 dark:text-slate-200">
                  <BellOff className="w-4 h-4 text-indigo-500" />
                  <span>{s.dnd}</span>
                </span>
                <input
                  type="checkbox"
                  checked={settings.dnd}
                  onChange={(e) => updateSettings({ dnd: e.target.checked })}
                  className="w-4 h-4 accent-blue-600 cursor-pointer"
                />
              </label>
            </div>
          </div>
        )}

        {tab === 'win11' && <Win11SettingsPanel />}

        {tab === 'ai' && (
          <div className="space-y-5 max-w-2xl">
            <h2 className="text-lg font-semibold text-slate-900 dark:text-white">
              {settings.language === 'ar' ? 'نواة الذكاء الاصطناعي والتوأم الرقمي' : 'AI Core & Digital Twin'}
            </h2>
            <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/40 space-y-2 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-semibold text-slate-800 dark:text-slate-100">
                  {settings.language === 'ar' ? 'حالة اتصال خادم الذكاء' : 'AI Server Status'}
                </span>
                <div className="flex items-center gap-2">
                  <span
                    className={`font-medium ${
                      ai.status.configured
                        ? 'text-emerald-600 dark:text-emerald-400'
                        : 'text-amber-600 dark:text-amber-400'
                    }`}
                  >
                    {ai.status.configured
                      ? settings.language === 'ar'
                        ? 'متصل وجاهز'
                        : 'Connected'
                      : settings.language === 'ar'
                        ? 'غير متصل بعد'
                        : 'Not configured'}
                  </span>
                  <button
                    type="button"
                    onClick={() => void ai.refreshStatus()}
                    className="h-7 px-2.5 rounded-full border border-slate-300 dark:border-slate-700 hover:bg-slate-200/70 dark:hover:bg-slate-800 cursor-pointer"
                  >
                    {settings.language === 'ar' ? 'تحديث الحالة' : 'Refresh'}
                  </button>
                </div>
              </div>
              <p className="text-[11px] text-slate-600 dark:text-slate-400 leading-relaxed">
                {settings.language === 'ar'
                  ? 'لا يوجد حقل لإدخال مفتاح API داخل تطبيق My-os نفسه، لأن المفتاح يُدار خارجياً عبر الخادم فقط. لتفعيله، أضف المتغير GEMINI_API_KEY من إعدادات منصة AI Studio (خارج شاشة التطبيق: أيقونة الترس Settings ثم Secrets)، أو داخل ملف .env عند التشغيل المحلي على جهازك.'
                  : 'There is no API key input inside My-os itself because keys are handled on the server only. Set GEMINI_API_KEY in the AI Studio platform Settings > Secrets panel (outside this app window), or in your local .env file when self-hosting.'}
              </p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div className="space-y-1.5">
                <span className="font-medium text-slate-700 dark:text-slate-300 block">
                  {settings.language === 'ar' ? 'النموذج المعتمد' : 'Active Model'}
                </span>
                <div className="w-full h-9 px-3 rounded-lg bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 flex items-center font-mono-tabular text-xs">
                  gemini-3.5-flash-lite
                </div>
              </div>
              <label className="space-y-1.5">
                <span className="font-medium text-slate-700 dark:text-slate-300">
                  {settings.language === 'ar' ? 'عمق التفكير' : 'Thinking Level'}
                </span>
                <select
                  value={ai.config.thinkingLevel}
                  onChange={(e) => ai.updateConfig({ thinkingLevel: e.target.value as AIThinkingLevel })}
                  className="w-full h-9 px-2.5 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 outline-none"
                >
                  <option value="low">low</option>
                  <option value="medium">medium</option>
                  <option value="high">high</option>
                </select>
              </label>
              <label className="space-y-1.5">
                <span className="font-medium text-slate-700 dark:text-slate-300">
                  {settings.language === 'ar' ? 'شخصية الرد' : 'Persona Mode'}
                </span>
                <select
                  value={ai.config.personaMode}
                  onChange={(e) => ai.updateConfig({ personaMode: e.target.value as AIPersonaMode })}
                  className="w-full h-9 px-2.5 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 outline-none"
                >
                  <option value="twin">{settings.language === 'ar' ? 'بمثابتك (Twin)' : 'Digital Twin'}</option>
                  <option value="advisor">{settings.language === 'ar' ? 'مستشار (Advisor)' : 'Advisor'}</option>
                  <option value="concise">{settings.language === 'ar' ? 'مختصر (Concise)' : 'Concise'}</option>
                </select>
              </label>
            </div>
            <label className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3 cursor-pointer text-xs">
              <span>{settings.language === 'ar' ? 'وضع العمل المحلي فقط (إيقاف طلبات AI)' : 'Local-Only Mode (disable AI requests)'}</span>
              <input
                type="checkbox"
                checked={ai.config.localOnly}
                onChange={(e) => ai.updateConfig({ localOnly: e.target.checked })}
                className="w-4 h-4 accent-amber-600 cursor-pointer"
              />
            </label>
            <button
              type="button"
              onClick={() => openApp('twin')}
              className="px-4 py-2 rounded-lg text-xs font-semibold text-white flex items-center gap-1.5 cursor-pointer"
              style={{ backgroundColor: 'var(--os-accent)' }}
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>{settings.language === 'ar' ? 'فتح التوأم الذكي والذاكرة وسجل الشفافية' : 'Open AI Twin, Memory & Audit Log'}</span>
            </button>
          </div>
        )}

        {tab === 'personalization' && (
          <div className="space-y-6 max-w-3xl">
            <h2 className="text-lg font-semibold text-slate-900 dark:text-white">{s.appearance}</h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-2">
                <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  {s.appearance}
                </span>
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
                <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  {s.language}
                </span>
                <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-800">
                  {langOptions.map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => updateSettings({ language: opt.id })}
                      className={`flex-1 py-2 px-2 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                        settings.language === opt.id
                          ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                          : 'text-slate-600 dark:text-slate-400'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="space-y-2">
              <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                {s.accentColor}
              </span>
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
                      <span
                        className="w-3.5 h-3.5 rounded-full shrink-0"
                        style={{ backgroundColor: opt.swatch }}
                      />
                      <span>{accentName(opt.id)}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-3">
              <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                {s.wallpaper}
              </span>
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
                      <div
                        className="aspect-video w-full relative overflow-hidden"
                        style={{ background: wp.fallbackGradient }}
                      >
                        <img
                          src={wp.src}
                          alt={wallpaperName(wp)}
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
                        {wallpaperName(wp)}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="divide-y divide-slate-200 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
              <div className="px-4 py-3 flex items-center justify-between gap-3">
                <span className="text-sm text-slate-800 dark:text-slate-200">{s.taskbarAlign}</span>
                <div className="flex items-center gap-1 p-0.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-xs">
                  <button
                    type="button"
                    onClick={() => updateSettings({ taskbarAlign: 'center' })}
                    className={`px-3 py-1 rounded-md cursor-pointer ${
                      settings.taskbarAlign === 'center'
                        ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs font-medium'
                        : 'text-slate-500'
                    }`}
                  >
                    {s.alignCenter}
                  </button>
                  <button
                    type="button"
                    onClick={() => updateSettings({ taskbarAlign: 'start' })}
                    className={`px-3 py-1 rounded-md cursor-pointer ${
                      settings.taskbarAlign === 'start'
                        ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs font-medium'
                        : 'text-slate-500'
                    }`}
                  >
                    {s.alignStart}
                  </button>
                </div>
              </div>

              <label className="px-4 py-3 flex items-center justify-between gap-3 cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/40">
                <span className="text-sm text-slate-800 dark:text-slate-200">{s.desktopIcons}</span>
                <input
                  type="checkbox"
                  checked={settings.showDesktopIcons}
                  onChange={(e) => updateSettings({ showDesktopIcons: e.target.checked })}
                  className="w-4 h-4 accent-blue-600 cursor-pointer"
                />
              </label>
            </div>
          </div>
        )}

        {tab === 'accessibility' && (
          <div className="space-y-5 max-w-2xl">
            <h2 className="text-lg font-semibold text-slate-900 dark:text-white">
              {s.accessibility}
            </h2>

            <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 space-y-3">
              <div className="flex items-center justify-between text-sm">
                <span className="font-medium text-slate-800 dark:text-slate-200">{s.fontScale}</span>
                <span className="font-mono-tabular text-xs text-slate-500">{settings.fontScale}%</span>
              </div>
              <div className="flex items-center gap-2">
                {[90, 100, 112].map((scale) => (
                  <button
                    key={scale}
                    type="button"
                    onClick={() => updateSettings({ fontScale: scale })}
                    className={`flex-1 py-2 rounded-lg border text-xs font-mono-tabular font-medium cursor-pointer transition-colors ${
                      settings.fontScale === scale
                        ? 'border-blue-500 bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300'
                        : 'border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800'
                    }`}
                  >
                    {scale}%
                  </button>
                ))}
              </div>
            </div>

            <div className="divide-y divide-slate-200 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
              <label className="px-4 py-3.5 flex items-center justify-between gap-3 cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/40">
                <span className="text-sm text-slate-800 dark:text-slate-200">{s.highContrast}</span>
                <input
                  type="checkbox"
                  checked={settings.highContrast}
                  onChange={(e) => updateSettings({ highContrast: e.target.checked })}
                  className="w-4 h-4 accent-blue-600 cursor-pointer"
                />
              </label>
              <label className="px-4 py-3.5 flex items-center justify-between gap-3 cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/40">
                <span className="text-sm text-slate-800 dark:text-slate-200">{s.reducedMotion}</span>
                <input
                  type="checkbox"
                  checked={settings.reducedMotion}
                  onChange={(e) => updateSettings({ reducedMotion: e.target.checked })}
                  className="w-4 h-4 accent-blue-600 cursor-pointer"
                />
              </label>
            </div>
          </div>
        )}

        {tab === 'shortcuts' && (
          <div className="space-y-4 max-w-2xl">
            <h2 className="text-lg font-semibold text-slate-900 dark:text-white">
              {s.shortcutsTitle}
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
              {(Object.entries(settings.shortcuts) as Array<[keyof typeof settings.shortcuts, string]>).map(
                ([key, val]) => (
                  <div
                    key={key}
                    className="flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800"
                  >
                    <span className="text-slate-700 dark:text-slate-300 font-medium">{key}</span>
                    <input
                      type="text"
                      value={val}
                      dir="ltr"
                      onChange={(e) =>
                        updateSettings({
                          shortcuts: { ...settings.shortcuts, [key]: e.target.value },
                        })
                      }
                      className="w-28 text-center font-mono-tabular px-2 py-1 rounded-md bg-slate-100 dark:bg-slate-800 outline-none focus:ring-1 focus:ring-blue-500"
                    />
                  </div>
                ),
              )}
            </div>
          </div>
        )}

        {tab === 'plugins' && (
          <div className="space-y-4 max-w-2xl">
            <h2 className="text-lg font-semibold text-slate-900 dark:text-white">{s.pluginsTitle}</h2>
            <div className="space-y-2">
              {plugins.map((p) => (
                <div
                  key={p.id}
                  className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-slate-900 dark:text-white flex items-center gap-2">
                      <span className="font-mono-tabular text-blue-600 dark:text-blue-400">
                        {p.command}
                      </span>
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

            <form
              onSubmit={handleAddPlugin}
              className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-800 space-y-2.5"
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <input
                  type="text"
                  value={pluginCmd}
                  onChange={(e) => setPluginCmd(e.target.value)}
                  placeholder={s.pluginCommand}
                  dir="ltr"
                  className="h-9 px-3 rounded-lg text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 outline-none"
                />
                <input
                  type="text"
                  value={pluginTitle}
                  onChange={(e) => setPluginTitle(e.target.value)}
                  placeholder={s.pluginTitle}
                  className="h-9 px-3 rounded-lg text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 outline-none"
                />
              </div>
              <textarea
                value={pluginScript}
                onChange={(e) => setPluginScript(e.target.value)}
                placeholder={s.pluginScript}
                rows={3}
                dir="ltr"
                className="w-full p-2.5 rounded-lg text-xs font-mono-tabular bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 outline-none resize-none"
              />
              <button
                type="submit"
                className="h-8 px-3.5 rounded-lg text-xs font-medium text-white flex items-center gap-1.5 cursor-pointer"
                style={{ backgroundColor: 'var(--os-accent)' }}
              >
                <Plus className="w-3.5 h-3.5" />
                <span>{s.addPlugin}</span>
              </button>
            </form>
          </div>
        )}

        {tab === 'storage' && (
          <div className="space-y-5 max-w-2xl">
            <h2 className="text-lg font-semibold text-slate-900 dark:text-white">
              {s.workspaceData}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">{s.resetHint}</p>

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => void handleExport()}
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

            {lastBackupHash && (
              <div className="p-3 rounded-xl border border-emerald-500/25 bg-emerald-500/5 text-[11px] font-mono-tabular break-all text-emerald-800 dark:text-emerald-200">
                SHA-256: {lastBackupHash}
              </div>
            )}

            <div className="space-y-2">
              <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
                {s.snapshotsTitle}
              </div>
              {snapshots.length === 0 ? (
                <p className="text-xs text-slate-400">{s.noSnapshots}</p>
              ) : (
                <div className="divide-y divide-slate-200 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
                  {snapshots.map((snap) => (
                    <div
                      key={snap.id}
                      className="px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs"
                    >
                      <div className="min-w-0">
                        <span className="font-medium text-slate-800 dark:text-slate-100">
                          {snap.label}
                        </span>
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
          </div>
        )}

        {tab === 'about' && (
          <div className="space-y-4 max-w-xl">
            <h2 className="text-lg font-semibold text-slate-900 dark:text-white">{s.about}</h2>
            <div className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 space-y-3 text-sm">
              <div className="flex items-center gap-3">
                <svg viewBox="0 0 24 24" className="w-9 h-9 shrink-0" aria-hidden="true">
                  <rect x="2" y="2" width="9" height="9" rx="1.4" fill="#0078d4" />
                  <rect x="13" y="2" width="9" height="9" rx="1.4" fill="#0078d4" />
                  <rect x="2" y="13" width="9" height="9" rx="1.4" fill="#0078d4" />
                  <rect x="13" y="13" width="9" height="9" rx="1.4" fill="#0078d4" />
                </svg>
                <div>
                  <div className="font-semibold text-slate-900 dark:text-white">My-os</div>
                  <div className="text-xs text-slate-500 dark:text-slate-400">
                    Web Operating System · Kernel v3
                  </div>
                </div>
              </div>
              <div className="pt-2 border-t border-slate-200 dark:border-slate-800 grid grid-cols-2 gap-y-2 text-xs">
                <span className="text-slate-500">{s.storageEngine}</span>
                <span className="font-mono-tabular uppercase font-medium">{storageEngine}</span>
                <span className="text-slate-500">{s.language}</span>
                <span className="font-medium uppercase">{settings.language}</span>
                <span className="text-slate-500">{s.diagnosticsTab}</span>
                <span className="font-mono-tabular">{kernelLogs.length}</span>
              </div>
              <div className="pt-3 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs text-slate-500">PWA</span>
                <PWAInstallButton language={settings.language} />
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
