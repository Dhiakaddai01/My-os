import React, { useState } from 'react';
import { Check, Moon, RotateCcw, Sun } from 'lucide-react';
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

export const SettingsApp: React.FC = () => {
  const { settings, updateSettings, resetWorkspace } = useOS();
  const s = useStrings(settings.language);
  const [confirmingReset, setConfirmingReset] = useState(false);

  const accentName = (id: AccentColor) => {
    if (id === 'emerald') return s.accentEmerald;
    if (id === 'slate') return s.accentSlate;
    if (id === 'amber') return s.accentAmber;
    return s.accentBlue;
  };

  return (
    <div className="flex-1 overflow-y-auto os-scroll p-6 space-y-7 max-w-3xl">
      {/* Appearance & Language */}
      <section className="space-y-4">
        <h3 className="text-sm font-semibold text-slate-900 dark:text-white">{s.appearance}</h3>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {/* Theme */}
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

          {/* Language */}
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

        {/* Accent */}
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
                <div
                  className="aspect-video w-full relative overflow-hidden"
                  style={{ background: wp.fallbackGradient }}
                >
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
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-center">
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

          <label className="flex items-center justify-between gap-3 pt-4 cursor-pointer">
            <span className="text-sm text-slate-800 dark:text-slate-200">{s.desktopIcons}</span>
            <input
              type="checkbox"
              checked={settings.showDesktopIcons}
              onChange={(e) => updateSettings({ showDesktopIcons: e.target.checked })}
              className="w-4 h-4 accent-blue-600 cursor-pointer"
            />
          </label>
        </div>
      </section>

      <hr className="border-slate-200 dark:border-slate-800" />

      {/* Storage & Reset */}
      <section className="space-y-3">
        <h3 className="text-sm font-semibold text-slate-900 dark:text-white">{s.workspaceData}</h3>
        <p className="text-xs text-slate-500 dark:text-slate-400">{s.resetHint}</p>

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
                onClick={() => {
                  resetWorkspace();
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
