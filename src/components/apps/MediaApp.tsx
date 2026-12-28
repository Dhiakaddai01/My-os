import React, { useEffect, useRef, useState } from 'react';
import {
  Download,
  Film,
  FlipHorizontal,
  Image as ImageIcon,
  Music,
  RotateCw,
  Trash2,
  Upload,
} from 'lucide-react';
import { useOS } from '../../context/OSContext';

interface MediaEntry {
  id: string;
  name: string;
  kind: 'image' | 'audio' | 'video';
  url: string;
  sizeBytes: number;
  mime: string;
}

export const MediaApp: React.FC<{ windowId: string }> = () => {
  const { settings, pushNotification } = useOS();
  const isAr = settings.language === 'ar';

  const [items, setItems] = useState<MediaEntry[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [rotation, setRotation] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [brightness, setBrightness] = useState(100);
  const [contrast, setContrast] = useState(100);
  const [grayscale, setGrayscale] = useState(0);
  const fileRef = useRef<HTMLInputElement>(null);
  const itemsRef = useRef<MediaEntry[]>([]);

  useEffect(() => {
    itemsRef.current = items;
  }, [items]);

  useEffect(() => {
    return () => {
      itemsRef.current.forEach((m) => URL.revokeObjectURL(m.url));
    };
  }, []);

  const selected = items.find((i) => i.id === selectedId) ?? items[0] ?? null;

  const addFiles = (list: FileList) => {
    const next: MediaEntry[] = [];
    for (const file of Array.from(list)) {
      const kind: MediaEntry['kind'] | null = file.type.startsWith('image/')
        ? 'image'
        : file.type.startsWith('audio/')
          ? 'audio'
          : file.type.startsWith('video/')
            ? 'video'
            : null;
      if (!kind) continue;
      next.push({
        id: `m-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        name: file.name,
        kind,
        url: URL.createObjectURL(file),
        sizeBytes: file.size,
        mime: file.type,
      });
    }
    if (next.length === 0) {
      pushNotification(isAr ? 'اختر صوراً أو صوتيات أو فيديو مدعوماً' : 'Select supported image, audio, or video files', undefined, 'warning');
      return;
    }
    setItems((prev) => [...next, ...prev]);
    setSelectedId(next[0].id);
    setRotation(0);
    setFlipped(false);
    setBrightness(100);
    setContrast(100);
    setGrayscale(0);
  };

  const removeItem = (id: string) => {
    const target = items.find((i) => i.id === id);
    if (target) URL.revokeObjectURL(target.url);
    const next = items.filter((i) => i.id !== id);
    setItems(next);
    if (selectedId === id) setSelectedId(next[0]?.id ?? null);
  };

  const exportEditedImage = () => {
    if (!selected || selected.kind !== 'image') return;
    const img = new Image();
    img.onload = () => {
      const swap = rotation % 180 !== 0;
      const canvas = document.createElement('canvas');
      canvas.width = swap ? img.naturalHeight : img.naturalWidth;
      canvas.height = swap ? img.naturalWidth : img.naturalHeight;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      ctx.filter = `brightness(${brightness}%) contrast(${contrast}%) grayscale(${grayscale}%)`;
      ctx.translate(canvas.width / 2, canvas.height / 2);
      ctx.rotate((rotation * Math.PI) / 180);
      if (flipped) ctx.scale(-1, 1);
      ctx.drawImage(img, -img.naturalWidth / 2, -img.naturalHeight / 2);
      const a = document.createElement('a');
      a.href = canvas.toDataURL('image/png');
      a.download = `edited-${selected.name.replace(/\.[^.]+$/, '')}.png`;
      a.click();
    };
    img.src = selected.url;
  };

  return (
    <div className="flex-1 flex flex-col sm:flex-row overflow-hidden bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100">
      {/* Playlist / Gallery Sidebar */}
      <aside className="sm:w-60 shrink-0 border-b sm:border-b-0 sm:border-e border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/50 p-3 flex flex-col gap-2 overflow-hidden">
        <button
          type="button"
          onClick={() => fileRef.current?.click()}
          className="h-9 px-3 rounded-lg text-xs font-medium text-white flex items-center justify-center gap-1.5 cursor-pointer shrink-0"
          style={{ backgroundColor: 'var(--os-accent)' }}
        >
          <Upload className="w-3.5 h-3.5" />
          <span>{isAr ? 'إضافة وسائط محلية' : 'Add Local Media'}</span>
        </button>
        <input
          ref={fileRef}
          type="file"
          multiple
          accept="image/*,audio/*,video/*"
          className="hidden"
          onChange={(e) => {
            if (e.target.files) addFiles(e.target.files);
            e.target.value = '';
          }}
        />
        <p className="text-[10px] text-slate-500">
          {isAr
            ? 'تعمل جميع الملفات محلياً داخل الذاكرة دون رفع أي بيانات.'
            : 'Files stay strictly in browser memory — nothing is uploaded.'}
        </p>

        <div className="flex-1 overflow-y-auto os-scroll space-y-1">
          {items.length === 0 ? (
            <div className="py-8 text-center text-xs text-slate-400">
              {isAr ? 'لم يتم اختيار ملفات بعد' : 'No media added yet'}
            </div>
          ) : (
            items.map((item) => {
              const Icon = item.kind === 'image' ? ImageIcon : item.kind === 'audio' ? Music : Film;
              const active = selected?.id === item.id;
              return (
                <div
                  key={item.id}
                  onClick={() => setSelectedId(item.id)}
                  className={`flex items-center gap-2 px-2.5 py-2 rounded-lg text-xs cursor-pointer ${
                    active ? 'bg-blue-500/15 text-blue-700 dark:text-blue-300 font-medium' : 'hover:bg-slate-200/60 dark:hover:bg-slate-800'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate flex-1">{item.name}</span>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      removeItem(item.id);
                    }}
                    className="p-0.5 text-slate-400 hover:text-rose-500 cursor-pointer"
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                </div>
              );
            })
          )}
        </div>
      </aside>

      {/* Main Viewer */}
      <div className="flex-1 flex flex-col overflow-hidden">
        {!selected ? (
          <div className="flex-1 flex flex-col items-center justify-center p-8 text-center gap-3">
            <div className="w-12 h-12 rounded-2xl bg-purple-500/10 text-purple-600 flex items-center justify-center">
              <Film className="w-6 h-6" />
            </div>
            <h3 className="text-sm font-semibold">{isAr ? 'استوديو الصور والصوت والفيديو' : 'Local Media Studio'}</h3>
            <p className="text-xs text-slate-500 max-w-sm">
              {isAr
                ? 'استعرض الصور مع فلاتر وتدوير وتصدير PNG، أو شغّل ملفات الصوت والفيديو من جهازك مباشرة.'
                : 'View images with filters, rotate & export PNG, or play local audio/video files directly.'}
            </p>
          </div>
        ) : (
          <>
            <div className="px-4 py-2 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 text-xs shrink-0">
              <div className="min-w-0">
                <div className="font-semibold truncate">{selected.name}</div>
                <div className="text-[10px] text-slate-400 font-mono-tabular">
                  {selected.mime} · {(selected.sizeBytes / 1024).toFixed(1)} KB
                </div>
              </div>
              {selected.kind === 'image' && (
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setRotation((r) => (r + 90) % 360)}
                    className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                    title={isAr ? 'تدوير' : 'Rotate'}
                  >
                    <RotateCw className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setFlipped((f) => !f)}
                    className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                    title={isAr ? 'قلب أفقي' : 'Flip'}
                  >
                    <FlipHorizontal className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={exportEditedImage}
                    className="h-7 px-2.5 rounded-lg text-white flex items-center gap-1 cursor-pointer"
                    style={{ backgroundColor: 'var(--os-accent)' }}
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>PNG</span>
                  </button>
                </div>
              )}
            </div>

            <div className="flex-1 bg-slate-950/95 flex items-center justify-center p-4 overflow-hidden">
              {selected.kind === 'image' && (
                <img
                  src={selected.url}
                  alt={selected.name}
                  className="max-w-full max-h-full object-contain rounded-lg transition-transform duration-200"
                  style={{
                    transform: `rotate(${rotation}deg) scaleX(${flipped ? -1 : 1})`,
                    filter: `brightness(${brightness}%) contrast(${contrast}%) grayscale(${grayscale}%)`,
                  }}
                />
              )}
              {selected.kind === 'audio' && (
                <div className="w-full max-w-md p-6 rounded-2xl bg-slate-900 border border-slate-800 space-y-4 text-center">
                  <div className="w-14 h-14 rounded-2xl bg-purple-600/20 text-purple-300 mx-auto flex items-center justify-center">
                    <Music className="w-7 h-7" />
                  </div>
                  <div className="text-sm font-medium text-white truncate">{selected.name}</div>
                  <audio controls src={selected.url} className="w-full" />
                </div>
              )}
              {selected.kind === 'video' && (
                <video controls src={selected.url} className="max-w-full max-h-full rounded-lg shadow-2xl" />
              )}
            </div>

            {selected.kind === 'image' && (
              <div className="px-4 py-2.5 border-t border-slate-200 dark:border-slate-800 grid grid-cols-3 gap-3 text-[11px] shrink-0">
                <label className="space-y-1">
                  <span className="text-slate-500">{isAr ? 'السطوع' : 'Brightness'}: {brightness}%</span>
                  <input type="range" min={50} max={160} value={brightness} onChange={(e) => setBrightness(Number(e.target.value))} className="w-full accent-blue-600" />
                </label>
                <label className="space-y-1">
                  <span className="text-slate-500">{isAr ? 'التباين' : 'Contrast'}: {contrast}%</span>
                  <input type="range" min={50} max={160} value={contrast} onChange={(e) => setContrast(Number(e.target.value))} className="w-full accent-blue-600" />
                </label>
                <label className="space-y-1">
                  <span className="text-slate-500">{isAr ? 'رمادي' : 'Grayscale'}: {grayscale}%</span>
                  <input type="range" min={0} max={100} value={grayscale} onChange={(e) => setGrayscale(Number(e.target.value))} className="w-full accent-blue-600" />
                </label>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
};
