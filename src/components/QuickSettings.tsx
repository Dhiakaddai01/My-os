import React from 'react';
import {
  BellOff,
  Contrast,
  Globe,
  Moon,
  Settings,
  Sun,
  Sunset,
  Volume2,
  VolumeX,
  Zap,
} from 'lucide-react';
import { Language } from '../types';
import { useOS } from '../context/OSContext';
import { useStrings } from '../i18n';

export const QuickSettings: React.FC = () => {
  const {
    settings,
    updateSettings,
    quickSettingsOpen,
    setQuickSettingsOpen,
    openApp,
  } = useOS();
  const s = useStrings(settings.language);

  if (!quickSettingsOpen) return null;

  const cycleLang = () => {
    const order: Language[] = ['ar', 'en', 'fr'];
    const next = order[(order.indexOf(settings.language) + 1) % order.length];
    updateSettings({ language: next });
  };

  const TileButton: React.FC<{
    active: boolean;
    onClick: () => void;
    icon: React.ReactNode;
    label: string;
  }> = ({ active, onClick, icon, label }) => (
    <button
      type="button"
      onClick={onClick}
      className="flex flex-col items-center gap-1.5 cursor-pointer"
    >
      <span
        className={`w-full h-11 rounded-lg flex items-center justify-center border transition-colors ${
          active
            ? 'text-white border-transparent'
            : 'bg-white/70 dark:bg-slate-800/70 border-slate-900/10 dark:border-white/10 text-slate-800 dark:text-slate-200 hover:bg-white dark:hover:bg-slate-700'
        }`}
        style={active ? { backgroundColor: 'var(--os-accent)' } : undefined}
      >
        {icon}
      </span>
      <span className="text-[11px] font-medium text-center truncate w-full">{label}</span>
    </button>
  );

  return (
    <div className="fixed inset-0 z-[70]" onClick={() => setQuickSettingsOpen(false)}>
      <div
        onClick={(e) => e.stopPropagation()}
        className="animate-flyout-up fixed bottom-14 end-3 w-[340px] max-w-[calc(100vw-20px)] rounded-2xl win-mica border border-slate-900/12 dark:border-white/12 shadow-2xl overflow-hidden text-slate-900 dark:text-slate-100"
      >
        <div className="p-4 space-y-4">
          <div className="grid grid-cols-3 gap-2.5">
            <TileButton
              active={settings.theme === 'dark'}
              onClick={() => updateSettings({ theme: settings.theme === 'dark' ? 'light' : 'dark' })}
              icon={settings.theme === 'dark' ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />}
              label={settings.theme === 'dark' ? s.darkMode : s.lightMode}
            />
            <TileButton
              active={settings.nightLight}
              onClick={() => updateSettings({ nightLight: !settings.nightLight })}
              icon={<Sunset className="w-4 h-4" />}
              label={s.nightLight}
            />
            <TileButton
              active={settings.dnd}
              onClick={() => updateSettings({ dnd: !settings.dnd })}
              icon={<BellOff className="w-4 h-4" />}
              label={s.dnd}
            />
            <TileButton
              active={false}
              onClick={cycleLang}
              icon={<Globe className="w-4 h-4" />}
              label={settings.language.toUpperCase()}
            />
            <TileButton
              active={settings.highContrast}
              onClick={() => updateSettings({ highContrast: !settings.highContrast })}
              icon={<Contrast className="w-4 h-4" />}
              label={s.highContrast}
            />
            <TileButton
              active={settings.reducedMotion}
              onClick={() => updateSettings({ reducedMotion: !settings.reducedMotion })}
              icon={<Zap className="w-4 h-4" />}
              label={s.reducedMotion}
            />
          </div>

          {/* Real Brightness Slider */}
          <div className="space-y-2 pt-1">
            <div className="flex items-center gap-3">
              <Sun className="w-4 h-4 text-slate-600 dark:text-slate-300 shrink-0" />
              <input
                type="range"
                min={50}
                max={110}
                value={settings.brightness}
                onChange={(e) => updateSettings({ brightness: Number(e.target.value) })}
                aria-label={s.brightness}
                className="flex-1 accent-blue-600 cursor-pointer"
              />
              <span className="text-[11px] font-mono-tabular w-9 text-end">{settings.brightness}%</span>
            </div>

            {/* Real Volume Slider */}
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => updateSettings({ muted: !settings.muted })}
                aria-label={s.muted}
                className="text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white cursor-pointer shrink-0"
              >
                {settings.muted ? <VolumeX className="w-4 h-4 text-rose-500" /> : <Volume2 className="w-4 h-4" />}
              </button>
              <input
                type="range"
                min={0}
                max={100}
                value={settings.muted ? 0 : settings.volume}
                onChange={(e) =>
                  updateSettings({ volume: Number(e.target.value), muted: Number(e.target.value) === 0 })
                }
                aria-label={s.volume}
                className="flex-1 accent-blue-600 cursor-pointer"
              />
              <span className="text-[11px] font-mono-tabular w-9 text-end">
                {settings.muted ? '0%' : `${settings.volume}%`}
              </span>
            </div>
          </div>
        </div>

        <div className="px-4 py-2.5 bg-slate-900/5 dark:bg-slate-950/45 border-t border-slate-900/8 dark:border-white/8 flex items-center justify-between text-xs">
          <span className="text-slate-600 dark:text-slate-400">{s.quickSettings}</span>
          <button
            type="button"
            onClick={() => {
              setQuickSettingsOpen(false);
              openApp('settings');
            }}
            className="p-1.5 rounded-lg hover:bg-slate-900/10 dark:hover:bg-white/10 cursor-pointer"
            title={getSettingsLabel(settings.language)}
          >
            <Settings className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
};

function getSettingsLabel(lang: Language) {
  if (lang === 'ar') return 'الإعدادات';
  if (lang === 'fr') return 'Paramètres';
  return 'Settings';
}
