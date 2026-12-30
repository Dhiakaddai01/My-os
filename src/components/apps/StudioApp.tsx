import React, { useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Columns,
  Download,
  FileText,
  History,
  Plus,
  Presentation,
  Save,
  Sparkles,
  Table,
  Trash2,
} from 'lucide-react';
import { useOS } from '../../context/OSContext';
import { useAI } from '../../context/AIContext';
import { buildPersonaSystemInstruction, estimateTokens, transformWithAI } from '../../engine/aiKernel';

type StudioMode = 'docs' | 'sheets' | 'slides';

interface DocSnapshot {
  id: string;
  label: string;
  content: string;
  createdAt: string;
}

interface SlideItem {
  id: string;
  title: string;
  body: string;
}

const DEFAULT_MD = `# خطة المشروع\n\n## الأهداف الأساسية\n- توحيد تجربة سطح المكتب داخل المتصفح\n- حفظ البيانات محلياً بدون خادم\n- دعم العربية والإنجليزية والفرنسية\n\n> ملاحظة: يمكنك تصدير هذا المستند أو حفظه مباشرة داخل مدير الملفات.\n`;

function renderSafeMarkdown(md: string): React.ReactNode[] {
  const lines = md.split('\n');
  return lines.map((line, i) => {
    const trimmed = line.trim();
    if (!trimmed) return <div key={i} className="h-2" />;
    if (trimmed.startsWith('### ')) {
      return (
        <h3 key={i} className="text-sm font-bold mt-3 mb-1">
          {trimmed.slice(4)}
        </h3>
      );
    }
    if (trimmed.startsWith('## ')) {
      return (
        <h2 key={i} className="text-base font-bold mt-4 mb-1.5 border-b border-slate-200 dark:border-slate-800 pb-1">
          {trimmed.slice(3)}
        </h2>
      );
    }
    if (trimmed.startsWith('# ')) {
      return (
        <h1 key={i} className="text-xl font-bold mt-2 mb-2">
          {trimmed.slice(2)}
        </h1>
      );
    }
    if (trimmed.startsWith('- ') || trimmed.startsWith('* ')) {
      return (
        <div key={i} className="flex items-start gap-2 ps-2 text-xs leading-relaxed">
          <span className="text-blue-500 mt-1">•</span>
          <span>{trimmed.slice(2)}</span>
        </div>
      );
    }
    if (trimmed.startsWith('> ')) {
      return (
        <blockquote
          key={i}
          className="border-s-2 border-blue-500 ps-3 py-1 my-1.5 bg-blue-500/5 text-xs italic text-slate-600 dark:text-slate-300"
        >
          {trimmed.slice(2)}
        </blockquote>
      );
    }
    return (
      <p key={i} className="text-xs leading-relaxed">
        {line}
      </p>
    );
  });
}

export const StudioApp: React.FC<{ windowId: string }> = () => {
  const { settings, createFileNode, pushNotification } = useOS();
  const ai = useAI();
  const isAr = settings.language === 'ar';

  const [mode, setMode] = useState<StudioMode>('docs');
  const [docTitle, setDocTitle] = useState('project-brief.md');
  const [markdown, setMarkdown] = useState(DEFAULT_MD);
  const [snapshots, setSnapshots] = useState<DocSnapshot[]>([]);
  const [showHistory, setShowHistory] = useState(false);
  const [aiBusy, setAiBusy] = useState(false);

  const runDocAI = async (taskPrompt: string, label: string) => {
    if (aiBusy || !markdown.trim()) return;
    if (ai.config.localOnly) {
      pushNotification(isAr ? 'وضع العمل المحلي مفعّل' : 'Local-Only mode is active', undefined, 'warning');
      return;
    }
    setAiBusy(true);
    try {
      saveDocSnapshot();
      const sys = buildPersonaSystemInstruction(ai.config, settings.language, 'transform');
      const res = await transformWithAI({
        text: markdown,
        task: taskPrompt,
        systemInstruction: sys,
        model: ai.config.model,
      });
      setMarkdown(res.output || markdown);
      ai.recordAuditAndUsage({
        model: res.model,
        endpoint: 'transform',
        contextSummary: `studio: ${label}`,
        actionsProposed: 0,
        actionsApproved: 1,
        approxTokens: estimateTokens(markdown + res.output),
        status: 'ok',
      });
      pushNotification(isAr ? 'تم تطبيق التعديل الذكي (حُفظت لقطة سابقة)' : 'AI edit applied (snapshot saved)', label, 'success');
    } catch (err) {
      pushNotification(err instanceof Error ? err.message : String(err), undefined, 'error');
    } finally {
      setAiBusy(false);
    }
  };

  // Sheet state
  const [headers, setHeaders] = useState<string[]>(['البند', 'الأولوية', 'الحالة']);
  const [rows, setRows] = useState<string[][]>([
    ['تصميم الواجهة', 'P0', 'مكتمل'],
    ['نظام الملفات', 'P0', 'مكتمل'],
    ['تطبيقات الوسائط', 'P1', 'قيد الاستخدام'],
  ]);
  const [sortCol, setSortCol] = useState<{ index: number; asc: boolean } | null>(null);

  // Slides state
  const [slides, setSlides] = useState<SlideItem[]>([
    {
      id: 'sl-1',
      title: isAr ? 'مرحباً بك في My-os' : 'Welcome to My-os',
      body: isAr ? 'بيئة عمل ويب شخصية محلية بالكامل.' : 'A local-first personal web workspace.',
    },
    {
      id: 'sl-2',
      title: isAr ? 'الميزات المدمجة' : 'Built-in Capabilities',
      body: isAr ? 'مستندات، جداول بيانات، شرائح، وسائط، وخزنة مشفّرة.' : 'Docs, tables, slides, media, and encrypted vault.',
    },
  ]);
  const [activeSlideIdx, setActiveSlideIdx] = useState(0);

  const sortedRows = useMemo(() => {
    if (!sortCol) return rows;
    return [...rows].sort((a, b) => {
      const av = (a[sortCol.index] ?? '').localeCompare(b[sortCol.index] ?? '', undefined, { numeric: true });
      return sortCol.asc ? av : -av;
    });
  }, [rows, sortCol]);

  const saveDocSnapshot = () => {
    setSnapshots((prev) => [
      {
        id: `ds-${Date.now()}`,
        label: `v${prev.length + 1}`,
        content: markdown,
        createdAt: new Date().toLocaleTimeString(),
      },
      ...prev.slice(0, 14),
    ]);
    pushNotification(isAr ? 'تم حفظ نسخة داخلية للمستند' : 'Document snapshot saved', docTitle, 'success');
  };

  const saveDocToVfs = () => {
    const safeName = docTitle.trim() || 'document.md';
    const res = createFileNode(safeName, 'file', null, markdown);
    if (res.error) {
      pushNotification(res.error, undefined, 'error');
    } else {
      pushNotification(isAr ? 'تم حفظ المستند في مدير الملفات' : 'Saved to File Explorer', safeName, 'success');
    }
  };

  const exportCsv = () => {
    const esc = (v: string) => `"${String(v).replace(/"/g, '""')}"`;
    const csv = [headers.map(esc).join(','), ...rows.map((r) => r.map(esc).join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `myos-sheet-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const activeSlide = slides[activeSlideIdx] ?? slides[0];

  return (
    <div className="flex-1 flex flex-col overflow-hidden bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100">
      {/* Mode Switcher */}
      <div className="px-3 py-2 border-b border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-900/60 flex flex-wrap items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-1 p-0.5 rounded-lg bg-slate-200/70 dark:bg-slate-800">
          {([
            ['docs', isAr ? 'مستندات' : 'Docs', FileText],
            ['sheets', isAr ? 'جداول' : 'Tables', Table],
            ['slides', isAr ? 'شرائح' : 'Slides', Presentation],
          ] as const).map(([id, label, Icon]) => (
            <button
              key={id}
              type="button"
              onClick={() => setMode(id)}
              className={`px-3 py-1 rounded-md text-xs font-medium flex items-center gap-1.5 cursor-pointer ${
                mode === id ? 'bg-white dark:bg-slate-950 text-slate-900 dark:text-white shadow-xs' : 'text-slate-500'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{label}</span>
            </button>
          ))}
        </div>

        {mode === 'docs' && (
          <div className="flex items-center gap-1.5">
            <input
              type="text"
              value={docTitle}
              onChange={(e) => setDocTitle(e.target.value)}
              className="h-7 w-36 px-2 rounded-md text-xs bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 outline-none"
            />
            <button
              type="button"
              disabled={aiBusy}
              onClick={() =>
                void runDocAI(
                  'Rewrite and organize this Markdown document cleanly in the user writing style, preserving all facts.',
                  'rewrite',
                )
              }
              className="h-7 px-2 rounded-md text-xs border border-indigo-400/50 text-indigo-600 dark:text-indigo-300 hover:bg-indigo-500/10 flex items-center gap-1 cursor-pointer disabled:opacity-50"
            >
              <Sparkles className="w-3 h-3" />
              <span className="hidden sm:inline">{aiBusy ? '...' : isAr ? 'بأسلوبي' : 'Rewrite'}</span>
            </button>
            <button
              type="button"
              disabled={aiBusy}
              onClick={() =>
                void runDocAI(
                  'Summarize this Markdown document into concise Arabic/matching-language bullet points and extract clear action items.',
                  'summarize',
                )
              }
              className="h-7 px-2 rounded-md text-xs border border-indigo-400/50 text-indigo-600 dark:text-indigo-300 hover:bg-indigo-500/10 flex items-center gap-1 cursor-pointer disabled:opacity-50"
            >
              <Sparkles className="w-3 h-3" />
              <span className="hidden sm:inline">{isAr ? 'تلخيص' : 'Summarize'}</span>
            </button>
            <button
              type="button"
              onClick={saveDocSnapshot}
              className="h-7 px-2.5 rounded-md text-xs border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-1 cursor-pointer"
            >
              <History className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">{isAr ? 'لقطة' : 'Snapshot'}</span>
            </button>
            <button
              type="button"
              onClick={() => setShowHistory((v) => !v)}
              className="h-7 px-2 rounded-md text-xs border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              {snapshots.length}
            </button>
            <button
              type="button"
              onClick={saveDocToVfs}
              className="h-7 px-2.5 rounded-md text-xs text-white flex items-center gap-1 cursor-pointer"
              style={{ backgroundColor: 'var(--os-accent)' }}
            >
              <Save className="w-3.5 h-3.5" />
              <span>{isAr ? 'حفظ' : 'Save'}</span>
            </button>
          </div>
        )}

        {mode === 'sheets' && (
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setRows((prev) => [...prev, headers.map(() => '')])}
              className="h-7 px-2.5 rounded-md text-xs border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-1 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{isAr ? 'صف' : 'Row'}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setHeaders((prev) => [...prev, `${isAr ? 'عمود' : 'Col'} ${prev.length + 1}`]);
                setRows((prev) => prev.map((r) => [...r, '']));
              }}
              className="h-7 px-2.5 rounded-md text-xs border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-1 cursor-pointer"
            >
              <Columns className="w-3.5 h-3.5" />
              <span>{isAr ? 'عمود' : 'Col'}</span>
            </button>
            <button
              type="button"
              onClick={exportCsv}
              className="h-7 px-2.5 rounded-md text-xs text-white flex items-center gap-1 cursor-pointer"
              style={{ backgroundColor: 'var(--os-accent)' }}
            >
              <Download className="w-3.5 h-3.5" />
              <span>CSV</span>
            </button>
          </div>
        )}

        {mode === 'slides' && (
          <button
            type="button"
            onClick={() => {
              const next = { id: `sl-${Date.now()}`, title: isAr ? 'شريحة جديدة' : 'New Slide', body: '' };
              setSlides((prev) => [...prev, next]);
              setActiveSlideIdx(slides.length);
            }}
            className="h-7 px-2.5 rounded-md text-xs text-white flex items-center gap-1 cursor-pointer"
            style={{ backgroundColor: 'var(--os-accent)' }}
          >
            <Plus className="w-3.5 h-3.5" />
            <span>{isAr ? 'شريحة جديدة' : 'New Slide'}</span>
          </button>
        )}
      </div>

      {/* DOCS MODE */}
      {mode === 'docs' && (
        <div className="flex-1 flex overflow-hidden">
          {showHistory && (
            <aside className="w-48 shrink-0 border-e border-slate-200 dark:border-slate-800 p-3 space-y-2 overflow-y-auto os-scroll text-xs">
              <div className="font-semibold">{isAr ? 'سجل الإصدارات' : 'Revisions'}</div>
              {snapshots.length === 0 ? (
                <p className="text-slate-400 text-[11px]">{isAr ? 'لا توجد لقطات بعد.' : 'No snapshots yet.'}</p>
              ) : (
                snapshots.map((snap) => (
                  <button
                    key={snap.id}
                    type="button"
                    onClick={() => setMarkdown(snap.content)}
                    className="w-full p-2 rounded-lg border border-slate-200 dark:border-slate-800 hover:border-blue-500 text-start cursor-pointer"
                  >
                    <div className="font-semibold">{snap.label}</div>
                    <div className="text-[10px] text-slate-400">{snap.createdAt}</div>
                  </button>
                ))
              )}
            </aside>
          )}
          <div className="flex-1 grid grid-cols-1 md:grid-cols-2 divide-y md:divide-y-0 md:divide-x md:rtl:divide-x-reverse divide-slate-200 dark:divide-slate-800 overflow-hidden">
            <textarea
              value={markdown}
              onChange={(e) => setMarkdown(e.target.value)}
              className="w-full h-full p-4 bg-transparent outline-none resize-none font-mono-tabular text-xs leading-relaxed os-scroll"
              placeholder={isAr ? 'اكتب بصيغة Markdown...' : 'Write Markdown...'}
            />
            <div className="h-full overflow-y-auto os-scroll p-5 bg-slate-50/40 dark:bg-slate-900/30">
              {renderSafeMarkdown(markdown)}
            </div>
          </div>
        </div>
      )}

      {/* SHEETS MODE */}
      {mode === 'sheets' && (
        <div className="flex-1 overflow-auto os-scroll p-4">
          <table className="w-full border-collapse text-xs">
            <thead>
              <tr>
                {headers.map((h, ci) => (
                  <th key={ci} className="border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-900 p-1.5 min-w-[130px]">
                    <div className="flex items-center gap-1">
                      <input
                        type="text"
                        value={h}
                        onChange={(e) =>
                          setHeaders((prev) => prev.map((x, idx) => (idx === ci ? e.target.value : x)))
                        }
                        className="flex-1 bg-transparent font-semibold outline-none text-xs"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          setSortCol((prev) =>
                            prev && prev.index === ci ? { index: ci, asc: !prev.asc } : { index: ci, asc: true },
                          )
                        }
                        className="p-0.5 text-slate-400 hover:text-blue-600 cursor-pointer"
                      >
                        {sortCol?.index === ci && !sortCol.asc ? (
                          <ArrowDown className="w-3 h-3" />
                        ) : (
                          <ArrowUp className="w-3 h-3" />
                        )}
                      </button>
                    </div>
                  </th>
                ))}
                <th className="w-10 border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-900" />
              </tr>
            </thead>
            <tbody>
              {sortedRows.map((row, ri) => (
                <tr key={ri}>
                  {headers.map((_, ci) => (
                    <td key={ci} className="border border-slate-200 dark:border-slate-800 p-1">
                      <input
                        type="text"
                        value={row[ci] ?? ''}
                        onChange={(e) =>
                          setRows((prev) =>
                            prev.map((r, idx) =>
                              idx === ri ? r.map((cell, cidx) => (cidx === ci ? e.target.value : cell)) : r,
                            ),
                          )
                        }
                        className="w-full px-1.5 py-1 bg-transparent outline-none focus:bg-blue-500/5 rounded"
                      />
                    </td>
                  ))}
                  <td className="border border-slate-200 dark:border-slate-800 text-center">
                    <button
                      type="button"
                      onClick={() => setRows((prev) => prev.filter((_, idx) => idx !== ri))}
                      className="p-1 text-slate-400 hover:text-rose-500 cursor-pointer"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* SLIDES MODE */}
      {mode === 'slides' && (
        <div className="flex-1 flex flex-col sm:flex-row overflow-hidden">
          <aside className="sm:w-48 shrink-0 border-b sm:border-b-0 sm:border-e border-slate-200 dark:border-slate-800 p-3 flex sm:flex-col gap-2 overflow-x-auto sm:overflow-y-auto os-scroll">
            {slides.map((sl, idx) => (
              <button
                key={sl.id}
                type="button"
                onClick={() => setActiveSlideIdx(idx)}
                className={`p-2.5 rounded-lg border text-start shrink-0 w-36 sm:w-full cursor-pointer ${
                  idx === activeSlideIdx
                    ? 'border-blue-500 bg-blue-500/10'
                    : 'border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-900'
                }`}
              >
                <div className="text-[10px] text-slate-400">#{idx + 1}</div>
                <div className="text-xs font-semibold truncate">{sl.title}</div>
              </button>
            ))}
          </aside>
          <div className="flex-1 p-5 sm:p-8 flex items-center justify-center bg-slate-100/70 dark:bg-slate-900/40 overflow-y-auto">
            {activeSlide && (
              <div className="w-full max-w-2xl aspect-video rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-lg p-6 sm:p-10 flex flex-col justify-center gap-4">
                <input
                  type="text"
                  value={activeSlide.title}
                  onChange={(e) =>
                    setSlides((prev) =>
                      prev.map((s, idx) => (idx === activeSlideIdx ? { ...s, title: e.target.value } : s)),
                    )
                  }
                  className="text-2xl font-bold bg-transparent outline-none text-slate-900 dark:text-white"
                />
                <textarea
                  value={activeSlide.body}
                  onChange={(e) =>
                    setSlides((prev) =>
                      prev.map((s, idx) => (idx === activeSlideIdx ? { ...s, body: e.target.value } : s)),
                    )
                  }
                  rows={4}
                  className="text-sm bg-transparent outline-none resize-none text-slate-600 dark:text-slate-300"
                />
                {slides.length > 1 && (
                  <div className="flex justify-end">
                    <button
                      type="button"
                      onClick={() => {
                        setSlides((prev) => prev.filter((_, idx) => idx !== activeSlideIdx));
                        setActiveSlideIdx(0);
                      }}
                      className="text-[11px] text-rose-500 hover:underline cursor-pointer"
                    >
                      {isAr ? 'حذف الشريحة' : 'Delete slide'}
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
