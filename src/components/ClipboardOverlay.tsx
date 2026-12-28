import React from 'react';
import { Clipboard, Trash2, X } from 'lucide-react';
import { useOS } from '../context/OSContext';
import { useStrings } from '../i18n';

export const ClipboardOverlay: React.FC = () => {
  const {
    settings,
    clipboardOpen,
    setClipboardOpen,
    clipboardHistory,
    clearClipboardHistory,
    pushNotification,
  } = useOS();
  const s = useStrings(settings.language);

  if (!clipboardOpen) return null;

  return (
    <div className="fixed inset-0 z-[95]" onClick={() => setClipboardOpen(false)}>
      <div
        onClick={(e) => e.stopPropagation()}
        className="animate-flyout-up fixed bottom-16 end-4 w-[320px] max-w-[calc(100vw-32px)] max-h-96 rounded-2xl win-mica border border-slate-900/15 dark:border-white/15 shadow-2xl flex flex-col overflow-hidden text-slate-900 dark:text-slate-100"
      >
        <div className="px-4 py-2.5 border-b border-slate-900/8 dark:border-white/8 flex items-center justify-between text-xs font-semibold">
          <span className="flex items-center gap-1.5">
            <Clipboard className="w-3.5 h-3.5" />
            <span>{s.clipboardTitle}</span>
          </span>
          <div className="flex items-center gap-1">
            {clipboardHistory.length > 0 && (
              <button
                type="button"
                onClick={clearClipboardHistory}
                title={s.clear}
                className="p-1 rounded hover:bg-rose-500/15 hover:text-rose-500 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            )}
            <button
              type="button"
              onClick={() => setClipboardOpen(false)}
              className="p-1 rounded hover:bg-slate-900/10 dark:hover:bg-white/10 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto os-scroll p-2 space-y-1.5">
          {clipboardHistory.length === 0 ? (
            <p className="py-8 text-center text-xs text-slate-500 dark:text-slate-400">
              {s.clipboardEmpty}
            </p>
          ) : (
            clipboardHistory.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  navigator.clipboard?.writeText(item.text).catch(() => {});
                  pushNotification(s.copy, item.text.slice(0, 40), 'success');
                  setClipboardOpen(false);
                }}
                className="w-full p-2.5 rounded-lg bg-white/75 dark:bg-slate-900/65 hover:bg-white dark:hover:bg-slate-800 border border-slate-900/8 dark:border-white/8 text-start text-xs line-clamp-3 cursor-pointer break-words"
              >
                {item.text}
              </button>
            ))
          )}
        </div>
      </div>
    </div>
  );
};
