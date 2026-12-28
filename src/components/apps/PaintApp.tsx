import React, { useEffect, useRef, useState } from 'react';
import { Circle, Download, Eraser, Minus, Paintbrush, Square, Trash2, Undo2 } from 'lucide-react';
import { useOS } from '../../context/OSContext';
import { useStrings } from '../../i18n';

type Tool = 'brush' | 'eraser' | 'line' | 'rect' | 'circle';

const COLORS = [
  '#0f172a',
  '#475569',
  '#dc2626',
  '#ea580c',
  '#ca8a04',
  '#16a34a',
  '#0284c7',
  '#4f46e5',
  '#c026d3',
  '#ffffff',
];

export const PaintApp: React.FC<{ windowId: string }> = () => {
  const { settings, pushNotification } = useOS();
  const s = useStrings(settings.language);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [tool, setTool] = useState<Tool>('brush');
  const [color, setColor] = useState('#0f172a');
  const [size, setSize] = useState(4);
  const [history, setHistory] = useState<string[]>([]);

  const drawingRef = useRef<{
    active: boolean;
    startX: number;
    startY: number;
    snapshot: ImageData | null;
  }>({ active: false, startX: 0, startY: 0, snapshot: null });

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  }, []);

  const getPos = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current!;
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * canvas.width,
      y: ((e.clientY - rect.top) / rect.height) * canvas.height,
    };
  };

  const pushUndo = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    setHistory((prev) => [...prev.slice(-14), canvas.toDataURL()]);
  };

  const handleUndo = () => {
    const canvas = canvasRef.current;
    if (!canvas || history.length === 0) return;
    const last = history[history.length - 1];
    setHistory((prev) => prev.slice(0, -1));
    const img = new Image();
    img.onload = () => {
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(img, 0, 0);
    };
    img.src = last;
  };

  const handleClear = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    pushUndo();
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  };

  const handleDownload = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const link = document.createElement('a');
    link.download = `my-os-paint-${new Date().toISOString().slice(0, 10)}.png`;
    link.href = canvas.toDataURL('image/png');
    link.click();
    pushNotification(s.paintDownload, link.download, 'success');
  };

  const onPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    pushUndo();
    const { x, y } = getPos(e);
    drawingRef.current = {
      active: true,
      startX: x,
      startY: y,
      snapshot: ctx.getImageData(0, 0, canvas.width, canvas.height),
    };
    if (tool === 'brush' || tool === 'eraser') {
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.strokeStyle = tool === 'eraser' ? '#ffffff' : color;
      ctx.lineWidth = tool === 'eraser' ? size * 2.5 : size;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.lineTo(x + 0.1, y + 0.1);
      ctx.stroke();
    }
  };

  const onPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!drawingRef.current.active) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const { x, y } = getPos(e);

    if (tool === 'brush' || tool === 'eraser') {
      ctx.lineTo(x, y);
      ctx.stroke();
    } else if (drawingRef.current.snapshot) {
      ctx.putImageData(drawingRef.current.snapshot, 0, 0);
      ctx.strokeStyle = color;
      ctx.lineWidth = size;
      ctx.beginPath();
      const { startX, startY } = drawingRef.current;
      if (tool === 'line') {
        ctx.moveTo(startX, startY);
        ctx.lineTo(x, y);
      } else if (tool === 'rect') {
        ctx.strokeRect(startX, startY, x - startX, y - startY);
      } else if (tool === 'circle') {
        const r = Math.hypot(x - startX, y - startY);
        ctx.arc(startX, startY, r, 0, Math.PI * 2);
      }
      ctx.stroke();
    }
  };

  const onPointerUp = () => {
    drawingRef.current.active = false;
    drawingRef.current.snapshot = null;
  };

  const toolBtn = (id: Tool, icon: React.ReactNode, label: string) => (
    <button
      key={id}
      type="button"
      onClick={() => setTool(id)}
      title={label}
      className={`h-8 px-2.5 rounded-lg flex items-center gap-1.5 text-xs font-medium transition-colors cursor-pointer ${
        tool === id
          ? 'text-white'
          : 'bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700'
      }`}
      style={tool === id ? { backgroundColor: 'var(--os-accent)' } : undefined}
    >
      {icon}
      <span className="hidden md:inline">{label}</span>
    </button>
  );

  return (
    <div className="flex flex-col h-full bg-slate-100 dark:bg-slate-950">
      {/* Toolbar */}
      <div className="px-3 py-2 bg-slate-50 dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1 flex-wrap">
          {toolBtn('brush', <Paintbrush className="w-3.5 h-3.5" />, s.paintToolBrush)}
          {toolBtn('eraser', <Eraser className="w-3.5 h-3.5" />, s.paintToolEraser)}
          {toolBtn('line', <Minus className="w-3.5 h-3.5" />, s.paintToolLine)}
          {toolBtn('rect', <Square className="w-3.5 h-3.5" />, s.paintToolRect)}
          {toolBtn('circle', <Circle className="w-3.5 h-3.5" />, s.paintToolCircle)}

          <span className="h-5 w-px bg-slate-300 dark:bg-slate-700 mx-1" aria-hidden="true" />

          <div className="flex items-center gap-1">
            {COLORS.map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => {
                  setColor(c);
                  if (tool === 'eraser') setTool('brush');
                }}
                aria-label={c}
                className={`w-5 h-5 rounded-full border cursor-pointer transition-transform ${
                  color === c ? 'scale-115 ring-2 ring-blue-500 border-white' : 'border-slate-300 dark:border-slate-600'
                }`}
                style={{ backgroundColor: c }}
              />
            ))}
          </div>

          <input
            type="range"
            min={1}
            max={22}
            value={size}
            onChange={(e) => setSize(Number(e.target.value))}
            className="w-16 ms-2 accent-blue-600 cursor-pointer"
          />
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={handleUndo}
            disabled={history.length === 0}
            title={s.undo}
            className="h-8 w-8 rounded-lg flex items-center justify-center border border-slate-200 dark:border-slate-700 disabled:opacity-35 hover:bg-slate-200 dark:hover:bg-slate-800 cursor-pointer"
          >
            <Undo2 className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={handleClear}
            title={s.clear}
            className="h-8 w-8 rounded-lg flex items-center justify-center border border-slate-200 dark:border-slate-700 hover:bg-rose-50 dark:hover:bg-rose-950/50 hover:text-rose-600 cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={handleDownload}
            className="h-8 px-3 rounded-lg flex items-center gap-1.5 text-xs font-medium text-white cursor-pointer"
            style={{ backgroundColor: 'var(--os-accent)' }}
          >
            <Download className="w-3.5 h-3.5" />
            <span>{s.paintDownload}</span>
          </button>
        </div>
      </div>

      {/* Canvas Area */}
      <div className="flex-1 overflow-auto os-scroll p-4 flex items-center justify-center">
        <canvas
          ref={canvasRef}
          width={1000}
          height={620}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerLeave={onPointerUp}
          className="max-w-full max-h-full bg-white rounded-lg shadow-md border border-slate-200 dark:border-slate-700 touch-none cursor-crosshair"
        />
      </div>
    </div>
  );
};
