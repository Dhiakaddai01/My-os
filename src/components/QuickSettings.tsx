import React from 'react';
import {
  BellOff,
  Camera,
  Contrast,
  Globe,
  Moon,
  Settings,
  Shield,
  Stethoscope,
  StickyNote,
  Sun,
  Sunset,
  Volume2,
  VolumeX,
  Zap,
} from 'lucide-react';
import { Language } from '../types';
import { useOS } from '../context/OSContext';
import { useAI } from '../context/AIContext';
import { useWin11 } from '../context/Win11Context';
import { useStrings } from '../i18n';

export const QuickSettings: React.FC = () => {
  const {
    settings,
    updateSettings,
    quickSettingsOpen,
    setQuickSettingsOpen,
    openApp,
  } = useOS();
  const ai = useAI();
  const win11 = useWin11();
  const s = useStrings(settings.language);
  const isAr = settings.language === 'ar';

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
      className="flex flex-col items-center gap-1.5 cursor-pointer group"
    >
      <span
        className={`w-full h-12 rounded-[18px] flex items-center justify-center border transition-all duration-150 group-active:scale-95 ${
          active
            ? 'text-white border-transparent shadow-md'
            : 'bg-white/65 dark:bg-white/10 border-white/40 dark:border-white/12 text-slate-800 dark:text-slate-100 hover:bg-white/85 dark:hover:bg-white/16'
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
        className="animate-flyout-down fixed top-12 inset-x-3 sm:inset-x-auto sm:end-3 sm:w-[348px] max-h-[calc(100dvh-128px)] overflow-y-auto os-scroll rounded-[28px] ios-glass border border-white/45 dark:border-white/14 text-slate-900 dark:text-slate-100"
      >
        <div className="p-4 space-y-4">
          <div className="flex items-center justify-between px-1">
            <span className="text-xs font-semibold">
              {isAr ? 'مركز التحكم' : settings.language === 'fr' ? 'Centre de contrôle' : 'Control Center'}
            </span>
            <span className="text-[10px] font-mono-tabular text-slate-500 dark:text-slate-400">
              My-os 27
            </span>
          </div>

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
              active={ai.config.localOnly}
              onClick={() => ai.updateConfig({ localOnly: !ai.config.localOnly })}
              icon={<Shield className="w-4 h-4" />}
              label={isAr ? 'محلي فقط' : 'Local AI'}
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
          </div>

          {/* Brightness & Volume Pill Sliders */}
          <div className="rounded-[22px] p-3.5 bg-white/55 dark:bg-white/8 border border-white/35 dark:border-white/10 space-y-3">
            <div className="flex items-center gap-3">
              <Sun className="w-4 h-4 text-amber-500 shrink-0" />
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

            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => updateSettings({ muted: !settings.muted })}
                aria-label={s.muted}
                className="text-slate-700 dark:text-slate-200 hover:opacity-80 cursor-pointer shrink-0"
              >
                {settings.muted ? <VolumeX className="w-4 h-4 text-rose-500" /> : <Volume2 className="w-4 h-4 text-sky-500" />}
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

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                updateSettings({ reducedMotion: !settings.reducedMotion });
              }}
              className={`flex-1 h-9 px-3 rounded-full text-[11px] font-medium flex items-center justify-center gap-1.5 border transition-colors cursor-pointer whitespace-nowrap ${
                settings.reducedMotion
                  ? 'text-white border-transparent'
                  : 'bg-white/60 dark:bg-white/10 border-white/35 dark:border-white/10 hover:bg-white/80 dark:hover:bg-white/16'
              }`}
              style={settings.reducedMotion ? { backgroundColor: 'var(--os-accent)' } : undefined}
            >
              <Zap className="w-3.5 h-3.5" />
              <span>{s.reducedMotion}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setQuickSettingsOpen(false);
                openApp('doctor');
              }}
              className="flex-1 h-9 px-3 rounded-full text-[11px] font-semibold flex items-center justify-center gap-1.5 bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-700 dark:text-emerald-300 border border-emerald-500/25 transition-colors cursor-pointer whitespace-nowrap"
            >
              <Stethoscope className="w-3.5 h-3.5" />
              <span>{isAr ? 'طبيب النظام' : 'Doctor'}</span>
            </button>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                win11.addStickyNote('amber');
                setQuickSettingsOpen(false);
              }}
              className="flex-1 h-8 px-2.5 rounded-full text-[11px] font-medium flex items-center justify-center gap-1 bg-amber-500/15 hover:bg-amber-500/25 text-amber-800 dark:text-amber-300 cursor-pointer"
            >
              <StickyNote className="w-3.5 h-3.5" />
              <span>{isAr ? 'ملاحظة لاصقة' : 'Sticky Note'}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                win11.setSnippingOpen(true);
                setQuickSettingsOpen(false);
              }}
              className="flex-1 h-8 px-2.5 rounded-full text-[11px] font-medium flex items-center justify-center gap-1 bg-sky-500/15 hover:bg-sky-500/25 text-sky-800 dark:text-sky-300 cursor-pointer"
            >
              <Camera className="w-3.5 h-3.5" />
              <span>{isAr ? 'قص الشاشة' : 'Snip'}</span>
            </button>
          </div>
        </div>

        <div className="px-4 py-2.5 bg-slate-900/4 dark:bg-white/5 border-t border-slate-900/8 dark:border-white/10 flex items-center justify-between text-xs">
          <span className="text-slate-600 dark:text-slate-300">{s.quickSettings}</span>
          <button
            type="button"
            onClick={() => {
              setQuickSettingsOpen(false);
              openApp('settings');
            }}
            className="w-8 h-8 rounded-full flex items-center justify-center hover:bg-slate-900/10 dark:hover:bg-white/12 cursor-pointer"
            title={isAr ? 'الإعدادات' : settings.language === 'fr' ? 'Paramètres' : 'Settings'}
          >
            <Settings className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
};
