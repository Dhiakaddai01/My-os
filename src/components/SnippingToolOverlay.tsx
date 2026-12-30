import React, { useRef, useState } from 'react';
import { Camera, Check, X } from 'lucide-react';
import { useOS } from '../context/OSContext';
import { useWin11 } from '../context/Win11Context';

export const SnippingToolOverlay: React.FC = () => {
  const { settings, createFileNode, pushNotification } = useOS();
  const { snippingOpen, setSnippingOpen } = useWin11();
  const isAr = settings.language === 'ar';

  const startRef = useRef<{ x: number; y: number } | null>(null);
  const [rect, setRect] = useState<{ x: number; y: number; w: number; h: number } | null>(null);
  const [note, setNote] = useState('');

  if (!snippingOpen) return null;

  const saveRegionCard = () => {
    const r = rect ?? { x: 0, y: 0, w: window.innerWidth, h: window.innerHeight };
    const canvas = document.createElement('canvas');
    const w = Math.max(320, Math.min(1200, Math.round(r.w || 640)));
    const h = Math.max(180, Math.min(720, Math.round(r.h || 360)));
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      const grad = ctx.createLinearGradient(0, 0, w, h);
      grad.addColorStop(0, '#0f172a');
      grad.addColorStop(1, '#1e3a8a');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);

      ctx.strokeStyle = 'rgba(255,255,255,0.28)';
      ctx.lineWidth = 4;
      ctx.strokeRect(12, 12, w - 24, h - 24);

      ctx.fillStyle = '#38bdf8';
      ctx.font = 'bold 20px system-ui, sans-serif';
      ctx.fillText('My-os Snipping Tool', 28, 48);

      ctx.fillStyle = '#e2e8f0';
      ctx.font = '14px monospace';
      ctx.fillText(
        `Region: (${Math.round(r.x)}, ${Math.round(r.y)}) ${Math.round(r.w)}x${Math.round(r.h)}`,
        28,
        78
      );
      ctx.fillText(`Captured: ${new Date().toLocaleString()}`, 28, 102);

      if (note.trim()) {
        ctx.fillStyle = '#fde68a';
        ctx.font = '16px system-ui, sans-serif';
        ctx.fillText(note.trim().slice(0, 64), 28, 144);
      }

      const dataUrl = canvas.toDataURL('image/png');
      const fileName = `snip-${Date.now().toString(36)}.png.url`;
      const res = createFileNode(fileName, 'file', null, dataUrl);

      const a = document.createElement('a');
      a.href = dataUrl;
      a.download = `myos-snip-${new Date().toISOString().slice(0, 10)}.png`;
      a.click();

      if (res.node) {
        pushNotification(
          isAr ? 'تم حفظ اللقطة وتنزيلها' : 'Snip saved & downloaded',
          res.node.name,
          'success'
        );
      }
    }
    setRect(null);
    setNote('');
    setSnippingOpen(false);
  };

  return (
    <div
      className="fixed inset-0 z-[120] bg-slate-950/45 backdrop-blur-[1px] cursor-crosshair select-none"
      onPointerDown={(e) => {
        if ((e.target as HTMLElement).closest('button, input')) return;
        startRef.current = { x: e.clientX, y: e.clientY };
        setRect({ x: e.clientX, y: e.clientY, w: 0, h: 0 });
      }}
      onPointerMove={(e) => {
        if (!startRef.current) return;
        const x = Math.min(startRef.current.x, e.clientX);
        const y = Math.min(startRef.current.y, e.clientY);
        const w = Math.abs(e.clientX - startRef.current.x);
        const h = Math.abs(e.clientY - startRef.current.y);
        setRect({ x, y, w, h });
      }}
      onPointerUp={() => {
        startRef.current = null;
      }}
    >
      {/* Top Toolbar */}
      <div className="fixed top-4 left-1/2 -translate-x-1/2 z-10 px-3 py-2 rounded-full ios-glass border border-white/40 flex items-center gap-2 text-xs text-slate-900 dark:text-white cursor-default">
        <Camera className="w-4 h-4 text-sky-500" />
        <span className="font-semibold hidden sm:inline">
          {isAr ? 'اسحب لتحديد المنطقة' : 'Drag to select region'}
        </span>
        <input
          type="text"
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder={isAr ? 'تعليق اختياري...' : 'Optional annotation...'}
          className="h-7 px-2.5 rounded-full text-[11px] bg-white/80 dark:bg-slate-900/70 outline-none w-36"
        />
        <button
          type="button"
          onClick={saveRegionCard}
          className="h-7 px-3 rounded-full text-[11px] font-semibold bg-sky-600 hover:bg-sky-500 text-white flex items-center gap-1 cursor-pointer"
        >
          <Check className="w-3.5 h-3.5" />
          <span>{isAr ? 'حفظ' : 'Capture'}</span>
        </button>
        <button
          type="button"
          onClick={() => {
            setRect(null);
            setSnippingOpen(false);
          }}
          className="w-7 h-7 rounded-full flex items-center justify-center hover:bg-black/10 dark:hover:bg-white/10 cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Selected Region Box */}
      {rect && rect.w > 4 && rect.h > 4 && (
        <div
          style={{ left: rect.x, top: rect.y, width: rect.w, height: rect.h }}
          className="fixed border-2 border-sky-400 bg-sky-400/12 pointer-events-none shadow-lg"
        >
          <span className="absolute -bottom-6 end-0 px-1.5 py-0.5 rounded bg-slate-900/85 text-white text-[10px] font-mono">
            {Math.round(rect.w)} × {Math.round(rect.h)}
          </span>
        </div>
      )}
    </div>
  );
};
