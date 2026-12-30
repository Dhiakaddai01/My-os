import React, { useState } from 'react';
import { Search, X } from 'lucide-react';
import { useOS } from '../context/OSContext';
import { useWin11 } from '../context/Win11Context';

const EMOJI_GROUPS: Array<{ label: string; items: string[] }> = [
  {
    label: 'Smileys',
    items: ['😀', '😄', '😁', '😊', '😍', '🤩', '😎', '🤔', '😅', '🥳', '😴', '🤯', '😇', '🤝', '👍', '👏', '🙌', '🙏'],
  },
  {
    label: 'Work & Tech',
    items: ['💻', '🖥️', '📱', '⌨️', '⚙️', '🛠️', '🔧', '🔒', '🔑', '📁', '📄', '📊', '📌', '📎', '🧠', '🤖', '🚀', '⚡'],
  },
  {
    label: 'Symbols',
    items: ['✅', '❌', '⚠️', 'ℹ️', '⭐', '🔥', '💡', '🎯', '🏆', '❤️', '💙', '💚', '✨', '🌟', '➡️', '⬆️', '↗️', '∞'],
  },
  {
    label: 'Nature & Life',
    items: ['☀️', '🌙', '🌈', '☕', '🍕', '🎧', '🎮', '📚', '✈️', '⏰', '📅', '🎉', '🏆', '🎵', '🎨', '🏠', '🌍', '💎'],
  },
];

export const EmojiPickerOverlay: React.FC = () => {
  const { settings, copyTextToClipboard, pushNotification } = useOS();
  const { emojiOpen, setEmojiOpen } = useWin11();
  const [query, setQuery] = useState('');
  const isAr = settings.language === 'ar';

  if (!emojiOpen) return null;

  const pickEmoji = (em: string) => {
    copyTextToClipboard(em);
    navigator.clipboard?.writeText(em).catch(() => {});
    pushNotification(isAr ? 'تم نسخ الرمز' : 'Copied symbol', em, 'success');
    setEmojiOpen(false);
  };

  return (
    <div className="fixed inset-0 z-[96]" onClick={() => setEmojiOpen(false)}>
      <div
        onClick={(e) => e.stopPropagation()}
        className="animate-flyout-up fixed bottom-20 start-1/2 -translate-x-1/2 w-[320px] max-w-[calc(100vw-24px)] rounded-[24px] ios-glass border border-white/45 dark:border-white/14 shadow-2xl overflow-hidden text-slate-900 dark:text-slate-100"
      >
        <div className="px-3 py-2.5 border-b border-slate-900/8 dark:border-white/10 flex items-center gap-2">
          <Search className="w-3.5 h-3.5 text-slate-400" />
          <input
            type="text"
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={isAr ? 'ابحث في الرموز...' : 'Filter symbols...'}
            className="flex-1 text-xs bg-transparent outline-none"
          />
          <button
            type="button"
            onClick={() => setEmojiOpen(false)}
            className="p-1 rounded-full hover:bg-slate-900/10 dark:hover:bg-white/10 cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="max-h-72 overflow-y-auto os-scroll p-3 space-y-3">
          {EMOJI_GROUPS.filter(
            (g) => !query.trim() || g.label.toLowerCase().includes(query.trim().toLowerCase())
          ).map((group) => (
            <div key={group.label}>
              <div className="text-[10px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400 mb-1.5">
                {group.label}
              </div>
              <div className="grid grid-cols-6 gap-1">
                {group.items.map((em, idx) => (
                  <button
                    key={`${group.label}-${idx}`}
                    type="button"
                    onClick={() => pickEmoji(em)}
                    className="h-9 rounded-xl text-lg flex items-center justify-center hover:bg-slate-900/10 dark:hover:bg-white/14 transition-transform active:scale-90 cursor-pointer"
                  >
                    {em}
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
