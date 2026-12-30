import React, { useState } from 'react';
import { Clipboard, Pin, PinOff, Trash2, X } from 'lucide-react';
import { useOS } from '../context/OSContext';
import { useWin11 } from '../context/Win11Context';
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
  const { pinnedClipboardIds, togglePinClipboard } = useWin11();
  const [filter, setFilter] = useState<'all' | 'pinned'>('all');
  const s = useStrings(settings.language);
  const isAr = settings.language === 'ar';

  if (!clipboardOpen) return null;

  const list =
    filter === 'pinned'
      ? clipboardHistory.filter((item) => pinnedClipboardIds.includes(item.id))
      : clipboardHistory;

  return (
    <div className="fixed inset-0 z-[95]" onClick={() => setClipboardOpen(false)}>
      <div
        onClick={(e) => e.stopPropagation()}
        className="animate-flyout-up fixed bottom-20 end-4 w-[332px] max-w-[calc(100vw-32px)] max-h-[420px] rounded-[24px] ios-glass border border-white/45 dark:border-white/15 shadow-2xl flex flex-col overflow-hidden text-slate-900 dark:text-slate-100"
      >
        <div className="px-4 py-2.5 border-b border-slate-900/8 dark:border-white/8 flex items-center justify-between text-xs font-semibold">
          <span className="flex items-center gap-1.5">
            <Clipboard className="w-3.5 h-3.5 text-sky-500" />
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

        {/* All / Pinned Filter (#25) */}
        <div className="px-3 py-1.5 border-b border-slate-900/6 dark:border-white/6 flex gap-1.5 text-[11px]">
          <button
            type="button"
            onClick={() => setFilter('all')}
            className={`px-2.5 py-1 rounded-full font-medium cursor-pointer ${
              filter === 'all' ? 'bg-sky-600 text-white' : 'bg-slate-900/6 dark:bg-white/10'
            }`}
          >
            {isAr ? 'الكل' : 'All'} ({clipboardHistory.length})
          </button>
          <button
            type="button"
            onClick={() => setFilter('pinned')}
            className={`px-2.5 py-1 rounded-full font-medium cursor-pointer ${
              filter === 'pinned' ? 'bg-amber-500 text-white' : 'bg-slate-900/6 dark:bg-white/10'
            }`}
          >
            {isAr ? 'مثبّت' : 'Pinned'} ({pinnedClipboardIds.filter((id) => clipboardHistory.some((c) => c.id === id)).length})
          </button>
        </div>

        <div className="flex-1 overflow-y-auto os-scroll p-2 space-y-1.5">
          {list.length === 0 ? (
            <p className="py-8 text-center text-xs text-slate-500 dark:text-slate-400">
              {filter === 'pinned'
                ? isAr
                  ? 'لا توجد عناصر مثبّتة.'
                  : 'No pinned clipboard items.'
                : s.clipboardEmpty}
            </p>
          ) : (
            list.map((item) => {
              const pinned = pinnedClipboardIds.includes(item.id);
              return (
                <div
                  key={item.id}
                  className="p-2.5 rounded-xl bg-white/75 dark:bg-slate-900/65 hover:bg-white dark:hover:bg-slate-800 border border-slate-900/8 dark:border-white/8 flex items-start justify-between gap-2"
                >
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard?.writeText(item.text).catch(() => {});
                      pushNotification(s.copy, item.text.slice(0, 40), 'success');
                      setClipboardOpen(false);
                    }}
                    className="flex-1 text-start text-xs line-clamp-3 cursor-pointer break-words"
                  >
                    {item.text}
                  </button>
                  <button
                    type="button"
                    onClick={() => togglePinClipboard(item.id)}
                    title={pinned ? (isAr ? 'إلغاء التثبيت' : 'Unpin') : isAr ? 'تثبيت' : 'Pin'}
                    className={`p-1 rounded-full shrink-0 cursor-pointer ${
                      pinned ? 'text-amber-500 bg-amber-500/12' : 'text-slate-400 hover:text-slate-700 dark:hover:text-white'
                    }`}
                  >
                    {pinned ? <PinOff className="w-3 h-3" /> : <Pin className="w-3 h-3" />}
                  </button>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};
