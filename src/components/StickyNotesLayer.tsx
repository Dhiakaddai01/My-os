import React, { useRef } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { StickyNoteItem, useWin11 } from '../context/Win11Context';

const COLOR_STYLES: Record<StickyNoteItem['color'], { bg: string; bar: string; text: string }> = {
  amber: { bg: 'bg-amber-200/95', bar: 'bg-amber-300/90', text: 'text-amber-950' },
  sky: { bg: 'bg-sky-200/95', bar: 'bg-sky-300/90', text: 'text-sky-950' },
  emerald: { bg: 'bg-emerald-200/95', bar: 'bg-emerald-300/90', text: 'text-emerald-950' },
  rose: { bg: 'bg-rose-200/95', bar: 'bg-rose-300/90', text: 'text-rose-950' },
  violet: { bg: 'bg-violet-200/95', bar: 'bg-violet-300/90', text: 'text-violet-950' },
};

const COLOR_ORDER: StickyNoteItem['color'][] = ['amber', 'sky', 'emerald', 'rose', 'violet'];

export const StickyNotesLayer: React.FC = () => {
  const { stickyNotes, addStickyNote, updateStickyNote, deleteStickyNote } = useWin11();
  const dragRef = useRef<{ id: string; dx: number; dy: number } | null>(null);

  if (stickyNotes.length === 0) return null;

  return (
    <div className="fixed inset-0 z-[55] pointer-events-none">
      {stickyNotes.map((note) => {
        const st = COLOR_STYLES[note.color] || COLOR_STYLES.amber;
        return (
          <div
            key={note.id}
            style={{ left: note.x, top: note.y }}
            className={`pointer-events-auto fixed w-56 rounded-2xl shadow-xl border border-black/10 overflow-hidden backdrop-blur-md ${st.bg} ${st.text}`}
          >
            <div
              onPointerDown={(e) => {
                if ((e.target as HTMLElement).closest('button')) return;
                e.currentTarget.setPointerCapture(e.pointerId);
                dragRef.current = { id: note.id, dx: e.clientX - note.x, dy: e.clientY - note.y };
              }}
              onPointerMove={(e) => {
                const d = dragRef.current;
                if (!d || d.id !== note.id) return;
                const x = Math.max(8, Math.min(window.innerWidth - 232, e.clientX - d.dx));
                const y = Math.max(44, Math.min(window.innerHeight - 160, e.clientY - d.dy));
                updateStickyNote(note.id, { x, y });
              }}
              onPointerUp={(e) => {
                if (dragRef.current?.id === note.id) {
                  try {
                    e.currentTarget.releasePointerCapture(e.pointerId);
                  } catch {
                    // ignore
                  }
                  dragRef.current = null;
                }
              }}
              className={`h-8 px-2.5 flex items-center justify-between cursor-grab active:cursor-grabbing ${st.bar}`}
            >
              <div className="flex items-center gap-1">
                {COLOR_ORDER.map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => updateStickyNote(note.id, { color: c })}
                    className={`w-3 h-3 rounded-full border border-black/20 cursor-pointer ${
                      c === 'amber'
                        ? 'bg-amber-400'
                        : c === 'sky'
                          ? 'bg-sky-400'
                          : c === 'emerald'
                            ? 'bg-emerald-400'
                            : c === 'rose'
                              ? 'bg-rose-400'
                              : 'bg-violet-400'
                    }`}
                    aria-label={c}
                  />
                ))}
              </div>
              <div className="flex items-center gap-0.5">
                <button
                  type="button"
                  onClick={() => addStickyNote(note.color)}
                  className="p-1 rounded hover:bg-black/10 cursor-pointer"
                  aria-label="New sticky note"
                >
                  <Plus className="w-3 h-3" />
                </button>
                <button
                  type="button"
                  onClick={() => deleteStickyNote(note.id)}
                  className="p-1 rounded hover:bg-black/10 cursor-pointer"
                  aria-label="Delete sticky note"
                >
                  <Trash2 className="w-3 h-3" />
                </button>
              </div>
            </div>
            <textarea
              rows={5}
              value={note.text}
              onChange={(e) => updateStickyNote(note.id, { text: e.target.value })}
              placeholder="ملاحظة سريعة..."
              className="w-full p-3 text-xs bg-transparent outline-none resize-none leading-relaxed placeholder:text-black/40"
            />
          </div>
        );
      })}
    </div>
  );
};
