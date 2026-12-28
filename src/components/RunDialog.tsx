import React, { useState } from 'react';
import { Terminal, X } from 'lucide-react';
import { AppId } from '../types';
import { useOS } from '../context/OSContext';
import { ALL_APP_IDS } from '../engine/appRegistry';
import { useStrings } from '../i18n';

export const RunDialog: React.FC = () => {
  const {
    settings,
    updateSettings,
    runDialogOpen,
    setRunDialogOpen,
    openApp,
    tileCurrentWorkspace,
    lockSystem,
    pushNotification,
  } = useOS();
  const s = useStrings(settings.language);
  const [cmd, setCmd] = useState('');

  if (!runDialogOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const raw = cmd.trim().toLowerCase();
    if (!raw) return;

    if (ALL_APP_IDS.includes(raw as AppId)) {
      openApp(raw as AppId);
    } else if (raw === 'tile') {
      tileCurrentWorkspace();
    } else if (raw === 'lock') {
      lockSystem();
    } else if (raw === 'dark' || raw === 'light') {
      updateSettings({ theme: raw });
    } else if (raw === 'ar' || raw === 'en' || raw === 'fr') {
      updateSettings({ language: raw });
    } else if (raw === 'cmd' || raw === 'wt') {
      openApp('terminal');
    } else if (raw === 'calc') {
      openApp('calculator');
    } else if (raw === 'notepad') {
      openApp('notes');
    } else if (raw === 'explorer') {
      openApp('files');
    } else {
      pushNotification(
        settings.language === 'ar' ? 'أمر غير معروف' : 'Unknown command',
        raw,
        'warning',
      );
    }
    setCmd('');
    setRunDialogOpen(false);
  };

  return (
    <div className="fixed inset-0 z-[95]" onClick={() => setRunDialogOpen(false)}>
      <div
        onClick={(e) => e.stopPropagation()}
        className="animate-flyout-up fixed bottom-16 start-4 w-[min(420px,calc(100vw-32px))] rounded-2xl win-mica border border-slate-900/15 dark:border-white/15 shadow-2xl overflow-hidden text-slate-900 dark:text-slate-100"
      >
        <div className="px-4 py-2.5 border-b border-slate-900/8 dark:border-white/8 flex items-center justify-between text-xs font-semibold">
          <span className="flex items-center gap-2">
            <Terminal className="w-3.5 h-3.5" />
            <span>{s.runTitle}</span>
          </span>
          <button
            type="button"
            onClick={() => setRunDialogOpen(false)}
            className="p-1 rounded hover:bg-slate-900/10 dark:hover:bg-white/10 cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-4 space-y-3">
          <input
            type="text"
            autoFocus
            value={cmd}
            onChange={(e) => setCmd(e.target.value)}
            placeholder={s.runPlaceholder}
            dir="ltr"
            className="w-full h-9 px-3 rounded-lg text-sm font-mono-tabular bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 outline-none focus:border-blue-500"
          />
          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => setRunDialogOpen(false)}
              className="px-3.5 py-1.5 rounded-lg text-xs font-medium border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              {s.cancel}
            </button>
            <button
              type="submit"
              className="px-4 py-1.5 rounded-lg text-xs font-medium text-white cursor-pointer"
              style={{ backgroundColor: 'var(--os-accent)' }}
            >
              {s.runBtn}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
