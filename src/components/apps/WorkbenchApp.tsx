import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Download, FileText, Image as ImageIcon, Plus, RotateCw, Save, Table, Upload } from 'lucide-react';
import { useOS } from '../../context/OSContext';

type WorkbenchTab = 'csv' | 'markdown' | 'image' | 'pdf';

function parseCsv(text: string): string[][] {
  return text
    .split(/\r?\n/)
    .filter((l) => l.trim().length > 0)
    .map((line) => line.split(',').map((cell) => cell.trim()));
}

function toCsv(rows: string[][]): string {
  return rows.map((r) => r.map((c) => (c.includes(',') ? `"${c.replace(/"/g, '""')}"` : c)).join(',')).join('\n');
}

function renderInlineMarkdown(line: string): React.ReactNode[] {
  const parts = line.split(/(\*\*[^*]+\*\*|`[^`]+`)/g);
  return parts.map((p, idx) => {
    if (p.startsWith('**') && p.endsWith('**')) {
      return <strong key={idx}>{p.slice(2, -2)}</strong>;
    }
    if (p.startsWith('`') && p.endsWith('`')) {
      return (
        <code key={idx} className="px-1 py-0.5 rounded bg-slate-200 dark:bg-slate-800 font-mono-tabular text-[12px]">
          {p.slice(1, -1)}
        </code>
      );
    }
    return <React.Fragment key={idx}>{p}</React.Fragment>;
  });
}

function SafeMarkdownView({ source }: { source: string }) {
  const lines = source.split('\n');
  return (
    <div className="space-y-2 text-sm leading-relaxed text-slate-800 dark:text-slate-100">
      {lines.map((raw, i) => {
        const line = raw.trimEnd();
        if (line.startsWith('### ')) return <h3 key={i} className="text-base font-semibold pt-2">{renderInlineMarkdown(line.slice(4))}</h3>;
        if (line.startsWith('## ')) return <h2 key={i} className="text-lg font-bold pt-2">{renderInlineMarkdown(line.slice(3))}</h2>;
        if (line.startsWith('# ')) return <h1 key={i} className="text-xl font-bold pt-1">{renderInlineMarkdown(line.slice(2))}</h1>;
        if (line.startsWith('> ')) return <blockquote key={i} className="border-s-4 border-sky-500 ps-3 italic text-slate-600 dark:text-slate-300">{renderInlineMarkdown(line.slice(2))}</blockquote>;
        if (line.startsWith('- ') || line.startsWith('* ')) return <div key={i} className="flex gap-2 ps-2"><span>•</span><span>{renderInlineMarkdown(line.slice(2))}</span></div>;
        if (!line.trim()) return <div key={i} className="h-2" />;
        return <p key={i}>{renderInlineMarkdown(line)}</p>;
      })}
    </div>
  );
}

export const WorkbenchApp: React.FC<{ windowId: string; fileId?: string }> = ({ fileId }) => {
  const os = useOS();
  const isAr = os.settings.language === 'ar';
  const label = (ar: string, en: string) => (isAr ? ar : en);

  const initialFile = os.files.find((f) => f.id === fileId);
  const [tab, setTab] = useState<WorkbenchTab>(() => {
    if (initialFile?.name.toLowerCase().endsWith('.csv')) return 'csv';
    return 'markdown';
  });

  // CSV state
  const [rows, setRows] = useState<string[][]>(() => {
    if (initialFile?.name.toLowerCase().endsWith('.csv') && initialFile.content) {
      return parseCsv(initialFile.content);
    }
    return [
      ['Name', 'Category', 'Status'],
      ['MyKernel 6.12', 'System', 'Active'],
      ['App Factory', 'AI', 'Ready'],
      ['Code IDE', 'Dev', 'Ready'],
    ];
  });
  const [csvFilter, setCsvFilter] = useState('');

  // Markdown state
  const [mdText, setMdText] = useState(() => {
    if (initialFile?.name.toLowerCase().endsWith('.md') && initialFile.content) return initialFile.content;
    return '# My-os Workbench\n\nاكتب **Markdown** هنا وشاهد المعاينة المباشرة فوراً.\n\n- يدعم `code` والعناوين والاقتباسات\n- آمن 100% بدون حقن HTML\n\n> كل العمل يتم محلياً داخل المتصفح.';
  });

  // Image editor state
  const [imgSrc, setImgSrc] = useState<string | null>(null);
  const [rotation, setRotation] = useState(0);
  const [brightness, setBrightness] = useState(100);
  const [contrast, setContrast] = useState(100);
  const [grayscale, setGrayscale] = useState(0);
  const [quality, setQuality] = useState(85);
  const imgRef = useRef<HTMLImageElement | null>(null);

  // PDF state
  const [pdfUrl, setPdfUrl] = useState<string | null>(null);
  const [pdfName, setPdfName] = useState('');

  useEffect(() => {
    return () => {
      if (pdfUrl) URL.revokeObjectURL(pdfUrl);
    };
  }, [pdfUrl]);

  const filteredRows = useMemo(() => {
    const q = csvFilter.trim().toLowerCase();
    if (!q || rows.length <= 1) return rows;
    return [rows[0], ...rows.slice(1).filter((r) => r.some((c) => c.toLowerCase().includes(q)))];
  }, [rows, csvFilter]);

  const handleSaveCsvToVfs = () => {
    const content = toCsv(rows);
    os.createFileNode(`sheet-${Date.now().toString(36).slice(-4)}.csv`, 'file', null, content);
    os.pushNotification('Workbench', label('تم حفظ ملف CSV في المستكشف.', 'Saved CSV to File Explorer.'), 'success');
  };

  const handleSaveMdToVfs = () => {
    os.createFileNode(`doc-${Date.now().toString(36).slice(-4)}.md`, 'file', null, mdText);
    os.pushNotification('Workbench', label('تم حفظ ملف Markdown في المستكشف.', 'Saved Markdown to File Explorer.'), 'success');
  };

  const handleExportEditedImage = () => {
    if (!imgRef.current) return;
    const img = imgRef.current;
    const canvas = document.createElement('canvas');
    const swapped = rotation % 180 !== 0;
    canvas.width = swapped ? img.naturalHeight : img.naturalWidth;
    canvas.height = swapped ? img.naturalWidth : img.naturalHeight;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.filter = `brightness(${brightness}%) contrast(${contrast}%) grayscale(${grayscale}%)`;
    ctx.translate(canvas.width / 2, canvas.height / 2);
    ctx.rotate((rotation * Math.PI) / 180);
    ctx.drawImage(img, -img.naturalWidth / 2, -img.naturalHeight / 2);
    const dataUrl = canvas.toDataURL('image/jpeg', quality / 100);
    const a = document.createElement('a');
    a.href = dataUrl;
    a.download = `edited-${Date.now().toString(36)}.jpg`;
    a.click();
  };

  return (
    <div className="flex-1 flex flex-col overflow-hidden bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100">
      <div className="px-3 py-2 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex flex-wrap items-center gap-1.5 shrink-0">
        {(
          [
            { id: 'markdown' as WorkbenchTab, icon: <FileText className="w-3.5 h-3.5" />, label: 'Markdown' },
            { id: 'csv' as WorkbenchTab, icon: <Table className="w-3.5 h-3.5" />, label: 'CSV' },
            { id: 'image' as WorkbenchTab, icon: <ImageIcon className="w-3.5 h-3.5" />, label: label('محرر الصور', 'Image Editor') },
            { id: 'pdf' as WorkbenchTab, icon: <FileText className="w-3.5 h-3.5" />, label: 'PDF' },
          ]
        ).map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setTab(item.id)}
            className={`h-8 px-3 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer ${
              tab === item.id
                ? 'bg-blue-600 text-white'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
            }`}
          >
            {item.icon}
            <span>{item.label}</span>
          </button>
        ))}
      </div>

      {tab === 'markdown' && (
        <div className="flex-1 flex flex-col overflow-hidden">
          <div className="px-3 py-1.5 border-b border-slate-200 dark:border-slate-800 flex justify-end bg-slate-100/60 dark:bg-slate-900/40">
            <button
              type="button"
              onClick={handleSaveMdToVfs}
              className="h-7 px-2.5 rounded-md bg-blue-600 text-white text-xs font-medium inline-flex items-center gap-1 cursor-pointer"
            >
              <Save className="w-3 h-3" />
              <span>{label('حفظ كملف .md', 'Save .md')}</span>
            </button>
          </div>
          <div className="flex-1 grid grid-cols-1 md:grid-cols-2 overflow-hidden">
            <textarea
              value={mdText}
              onChange={(e) => setMdText(e.target.value)}
              className="p-4 bg-white dark:bg-slate-950 border-e border-slate-200 dark:border-slate-800 font-mono-tabular text-xs outline-none resize-none"
            />
            <div className="p-4 overflow-y-auto os-scroll bg-slate-50 dark:bg-slate-900/40">
              <SafeMarkdownView source={mdText} />
            </div>
          </div>
        </div>
      )}

      {tab === 'csv' && (
        <div className="flex-1 flex flex-col overflow-hidden p-3 gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <input
              type="text"
              value={csvFilter}
              onChange={(e) => setCsvFilter(e.target.value)}
              placeholder={label('تصفية الصفوف...', 'Filter rows...')}
              className="h-8 px-3 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs outline-none"
            />
            <button
              type="button"
              onClick={() => setRows((prev) => [...prev, prev[0].map(() => '')])}
              className="h-8 px-2.5 rounded-lg border border-slate-300 dark:border-slate-700 text-xs inline-flex items-center gap-1 cursor-pointer"
            >
              <Plus className="w-3 h-3" />
              <span>{label('صف', 'Row')}</span>
            </button>
            <button
              type="button"
              onClick={handleSaveCsvToVfs}
              className="h-8 px-3 rounded-lg bg-blue-600 text-white text-xs font-medium inline-flex items-center gap-1 cursor-pointer"
            >
              <Save className="w-3 h-3" />
              <span>{label('حفظ CSV', 'Save CSV')}</span>
            </button>
          </div>
          <div className="flex-1 overflow-auto os-scroll rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
            <table className="w-full text-xs border-collapse">
              <tbody>
                {filteredRows.map((row, ri) => (
                  <tr key={ri} className={ri === 0 ? 'bg-slate-100 dark:bg-slate-800 font-semibold' : 'border-t border-slate-200 dark:border-slate-800'}>
                    {row.map((cell, ci) => (
                      <td key={ci} className="p-0 border-e border-slate-200 dark:border-slate-800">
                        <input
                          type="text"
                          value={cell}
                          onChange={(e) => {
                            const val = e.target.value;
                            const realIndex = rows.indexOf(row);
                            if (realIndex < 0) return;
                            setRows((prev) =>
                              prev.map((r, idx) =>
                                idx === realIndex ? r.map((c, j) => (j === ci ? val : c)) : r
                              )
                            );
                          }}
                          className="w-full px-2.5 py-2 bg-transparent outline-none focus:bg-blue-500/10"
                        />
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'image' && (
        <div className="flex-1 flex flex-col overflow-hidden p-3 gap-3">
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <label className="h-8 px-3 rounded-lg bg-blue-600 text-white font-medium inline-flex items-center gap-1.5 cursor-pointer">
              <Upload className="w-3.5 h-3.5" />
              <span>{label('اختر صورة', 'Open Image')}</span>
              <input
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (!f) return;
                  const reader = new FileReader();
                  reader.onload = () => setImgSrc(String(reader.result));
                  reader.readAsDataURL(f);
                }}
              />
            </label>
            <button
              type="button"
              onClick={() => setRotation((r) => (r + 90) % 360)}
              className="h-8 px-2.5 rounded-lg border border-slate-300 dark:border-slate-700 inline-flex items-center gap-1 cursor-pointer"
            >
              <RotateCw className="w-3.5 h-3.5" />
              <span>90°</span>
            </button>
            <button
              type="button"
              disabled={!imgSrc}
              onClick={handleExportEditedImage}
              className="h-8 px-3 rounded-lg bg-emerald-600 text-white font-medium inline-flex items-center gap-1 disabled:opacity-40 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>{label('تصدير JPEG', 'Export JPEG')}</span>
            </button>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-[11px]">
            <label className="space-y-1">
              <span>{label('السطوع', 'Brightness')}: {brightness}%</span>
              <input type="range" min={40} max={180} value={brightness} onChange={(e) => setBrightness(Number(e.target.value))} className="w-full" />
            </label>
            <label className="space-y-1">
              <span>{label('التباين', 'Contrast')}: {contrast}%</span>
              <input type="range" min={40} max={180} value={contrast} onChange={(e) => setContrast(Number(e.target.value))} className="w-full" />
            </label>
            <label className="space-y-1">
              <span>{label('أبيض وأسود', 'Grayscale')}: {grayscale}%</span>
              <input type="range" min={0} max={100} value={grayscale} onChange={(e) => setGrayscale(Number(e.target.value))} className="w-full" />
            </label>
            <label className="space-y-1">
              <span>{label('الجودة', 'Quality')}: {quality}%</span>
              <input type="range" min={20} max={100} value={quality} onChange={(e) => setQuality(Number(e.target.value))} className="w-full" />
            </label>
          </div>
          <div className="flex-1 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-200/40 dark:bg-slate-900/60 flex items-center justify-center overflow-hidden p-3">
            {imgSrc ? (
              <img
                ref={imgRef}
                src={imgSrc}
                alt="Workbench Preview"
                className="max-h-full max-w-full object-contain rounded-lg transition-transform"
                style={{
                  transform: `rotate(${rotation}deg)`,
                  filter: `brightness(${brightness}%) contrast(${contrast}%) grayscale(${grayscale}%)`,
                }}
              />
            ) : (
              <span className="text-xs text-slate-500">
                {label('ارفع صورة لتدويرها وتعديل فلاترها وضغطها محلياً.', 'Load an image to rotate, filter, and compress locally.')}
              </span>
            )}
          </div>
        </div>
      )}

      {tab === 'pdf' && (
        <div className="flex-1 flex flex-col overflow-hidden p-3 gap-2">
          <div className="flex items-center gap-2 text-xs">
            <label className="h-8 px-3 rounded-lg bg-blue-600 text-white font-medium inline-flex items-center gap-1.5 cursor-pointer">
              <Upload className="w-3.5 h-3.5" />
              <span>{label('فتح ملف PDF محلي', 'Open Local PDF')}</span>
              <input
                type="file"
                accept="application/pdf,.pdf"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (!f) return;
                  if (pdfUrl) URL.revokeObjectURL(pdfUrl);
                  setPdfUrl(URL.createObjectURL(f));
                  setPdfName(f.name);
                }}
              />
            </label>
            {pdfName && <span className="text-slate-500 truncate">{pdfName}</span>}
          </div>
          <div className="flex-1 rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden bg-white dark:bg-slate-900 flex items-center justify-center">
            {pdfUrl ? (
              <iframe title="PDF Viewer" src={pdfUrl} className="w-full h-full border-0" />
            ) : (
              <span className="text-xs text-slate-500">
                {label('اختر ملف PDF من جهازك لعرضه داخل النظام.', 'Choose a local PDF file to preview inside My-os.')}
              </span>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
