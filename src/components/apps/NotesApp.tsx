import React, { useEffect, useMemo, useState } from 'react';
import { CheckCheck, Copy, Download, FileCode, FilePlus, Search, Sparkles, Trash2, WrapText, X, ZoomIn, ZoomOut } from 'lucide-react';
import { useOS } from '../../context/OSContext';
import { useAI } from '../../context/AIContext';
import { buildPersonaSystemInstruction, estimateTokens, transformWithAI } from '../../engine/aiKernel';
import { useStrings } from '../../i18n';

interface NotesAppProps {
  windowId: string;
  fileId?: string;
}

export const NotesApp: React.FC<NotesAppProps> = ({ fileId }) => {
  const {
    settings,
    files,
    createFileNode,
    updateFileNode,
    moveFileToTrash,
    copyTextToClipboard,
    pushNotification,
  } = useOS();
  const ai = useAI();
  const s = useStrings(settings.language);
  const [aiBusy, setAiBusy] = useState(false);

  const activeFiles = useMemo(
    () => files.filter((f) => f.type === 'file' && !f.trashedAt),
    [files],
  );

  const [tabIds, setTabIds] = useState<string[]>(() => {
    const first = fileId ?? activeFiles[0]?.id;
    return first ? [first] : [];
  });
  const [selectedId, setSelectedId] = useState<string | null>(
    fileId ?? activeFiles[0]?.id ?? null,
  );
  const [fontSize, setFontSize] = useState(15);
  const [wordWrap, setWordWrap] = useState(true);
  const [showFind, setShowFind] = useState(false);
  const [findQuery, setFindQuery] = useState('');
  const [replaceQuery, setReplaceQuery] = useState('');

  useEffect(() => {
    if (fileId && activeFiles.some((f) => f.id === fileId)) {
      setSelectedId(fileId);
      setTabIds((prev) => (prev.includes(fileId) ? prev : [...prev, fileId]));
    }
  }, [fileId, activeFiles]);

  const selectedFile = activeFiles.find((f) => f.id === selectedId) ?? null;

  const handleNewNote = () => {
    const base = activeFiles.length + 1;
    let candidate = settings.language === 'ar' ? `ملاحظة ${base}.txt` : `note-${base}.txt`;
    let res = createFileNode(candidate, 'file', null, '');
    if (res.error) {
      candidate = `note-${Date.now().toString(36)}.txt`;
      res = createFileNode(candidate, 'file', null, '');
    }
    if (res.node) {
      setTabIds((prev) => [...prev, res.node!.id]);
      setSelectedId(res.node.id);
    }
  };

  const closeTab = (id: string) => {
    const next = tabIds.filter((t) => t !== id);
    setTabIds(next);
    if (selectedId === id) {
      setSelectedId(next[next.length - 1] ?? null);
    }
  };

  const handleReplaceAll = () => {
    if (!selectedFile || !findQuery) return;
    const content = selectedFile.content ?? '';
    const updated = content.split(findQuery).join(replaceQuery);
    updateFileNode(selectedFile.id, { content: updated });
    pushNotification(s.replaceAll, findQuery, 'success');
  };

  const handleDownload = () => {
    if (!selectedFile) return;
    const blob = new Blob([selectedFile.content ?? ''], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = selectedFile.name;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleExportStyledHtml = () => {
    if (!selectedFile) return;
    const esc = (str: string) =>
      str
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');
    const dir = settings.language === 'ar' ? 'rtl' : 'ltr';
    const doc = `<!doctype html>
<html lang="${settings.language}" dir="${dir}">
<head>
<meta charset="utf-8" />
<title>${esc(selectedFile.name)}</title>
<style>
  body { font-family: system-ui, -apple-system, "Segoe UI", sans-serif; max-width: 780px; margin: 40px auto; padding: 0 24px; color: #0f172a; line-height: 1.7; }
  h1 { font-size: 22px; border-bottom: 2px solid #0284c7; padding-bottom: 10px; }
  pre { white-space: pre-wrap; font-family: inherit; font-size: 15px; }
  footer { margin-top: 32px; font-size: 11px; color: #64748b; }
</style>
</head>
<body>
  <h1>${esc(selectedFile.name)}</h1>
  <pre>${esc(selectedFile.content ?? '')}</pre>
  <footer>Exported from My-os · ${esc(new Date().toLocaleString())}</footer>
</body>
</html>`;
    const blob = new Blob([doc], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${selectedFile.name.replace(/\.[^.]+$/, '') || 'note'}.html`;
    a.click();
    URL.revokeObjectURL(url);
    pushNotification(
      settings.language === 'ar' ? 'تم تصدير HTML جاهز للطباعة كـ PDF' : 'Exported printable HTML (PDF-ready)',
      selectedFile.name,
      'success'
    );
  };

  const handleAIProofread = async () => {
    if (!selectedFile || aiBusy || ai.config.localOnly) return;
    const text = selectedFile.content ?? '';
    if (!text.trim()) return;
    setAiBusy(true);
    try {
      const res = await transformWithAI({
        text,
        task: 'Proofread and fix spelling/grammar errors in this text while keeping the exact meaning and language.',
        systemInstruction: buildPersonaSystemInstruction(ai.config, settings.language, 'transform'),
        model: 'gemini-3.5-flash-lite',
      });
      if (res.output) updateFileNode(selectedFile.id, { content: res.output });
      pushNotification(
        settings.language === 'ar' ? 'تم التدقيق الإملائي واللغوي' : 'Proofread complete',
        selectedFile.name,
        'success'
      );
    } catch (err) {
      pushNotification(err instanceof Error ? err.message : String(err), undefined, 'error');
    } finally {
      setAiBusy(false);
    }
  };

  const handleAIRefine = async () => {
    if (!selectedFile || aiBusy) return;
    if (ai.config.localOnly) {
      pushNotification(settings.language === 'ar' ? 'وضع العمل المحلي مفعّل' : 'Local-Only mode is active', undefined, 'warning');
      return;
    }
    if (ai.config.privateFileIds.includes(selectedFile.id)) {
      pushNotification(
        settings.language === 'ar' ? 'هذا الملف معزول كملف خاص' : 'This file is isolated as private',
        selectedFile.name,
        'warning',
      );
      return;
    }
    const text = selectedFile.content ?? '';
    if (!text.trim()) return;
    setAiBusy(true);
    try {
      const sys = buildPersonaSystemInstruction(ai.config, settings.language, 'transform');
      const res = await transformWithAI({
        text,
        task: 'Polish and organize this note in the user writing style, keeping all facts and language intact.',
        systemInstruction: sys,
        model: ai.config.model,
      });
      if (res.output) updateFileNode(selectedFile.id, { content: res.output });
      ai.recordAuditAndUsage({
        model: res.model,
        endpoint: 'transform',
        contextSummary: `notes: ${selectedFile.name}`,
        actionsProposed: 0,
        actionsApproved: 1,
        approxTokens: estimateTokens(text + res.output),
        status: 'ok',
      });
      pushNotification(settings.language === 'ar' ? 'تم تحسين الملاحظة بأسلوبك' : 'Note refined in your style', selectedFile.name, 'success');
    } catch (err) {
      pushNotification(err instanceof Error ? err.message : String(err), undefined, 'error');
    } finally {
      setAiBusy(false);
    }
  };

  const content = selectedFile?.content ?? '';
  const wordCount = content.trim() ? content.trim().split(/\s+/).length : 0;
  const charCount = content.length;

  return (
    <div className="flex flex-col flex-1 min-h-0 overflow-hidden">
      {/* Windows 11 Notepad Tab Strip */}
      <div className="px-2 pt-1.5 bg-slate-100/90 dark:bg-slate-950/75 border-b border-slate-200 dark:border-slate-800 flex items-center gap-1 overflow-x-auto">
        {tabIds.map((id) => {
          const f = activeFiles.find((item) => item.id === id);
          if (!f) return null;
          const active = f.id === selectedId;
          return (
            <div
              key={f.id}
              onClick={() => setSelectedId(f.id)}
              className={`group flex items-center gap-2 px-3 py-1.5 rounded-t-lg text-xs cursor-pointer max-w-[180px] shrink-0 transition-colors ${
                active
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white font-medium border border-b-0 border-slate-200 dark:border-slate-800'
                  : 'text-slate-600 dark:text-slate-400 hover:bg-slate-200/70 dark:hover:bg-slate-800/70'
              }`}
            >
              <span className="truncate">{f.name}</span>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  closeTab(f.id);
                }}
                className="p-0.5 rounded hover:bg-slate-200 dark:hover:bg-slate-700 cursor-pointer shrink-0"
              >
                <X className="w-3 h-3" />
              </button>
            </div>
          );
        })}

        <button
          type="button"
          onClick={handleNewNote}
          title={s.newTab}
          className="mb-1 ms-1 w-7 h-7 rounded-md flex items-center justify-center hover:bg-slate-200 dark:hover:bg-slate-800 cursor-pointer shrink-0"
        >
          <FilePlus className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Action Toolbar */}
      {selectedFile && (
        <div className="px-3 py-1.5 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 bg-white dark:bg-slate-900">
          <input
            type="text"
            value={selectedFile.name}
            onChange={(e) => updateFileNode(selectedFile.id, { name: e.target.value })}
            placeholder={s.noteTitlePlaceholder}
            className="flex-1 min-w-[140px] bg-transparent text-xs font-semibold text-slate-900 dark:text-white outline-none"
          />

          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              disabled={aiBusy}
              onClick={() => void handleAIRefine()}
              title={settings.language === 'ar' ? 'تحسين الملاحظة بأسلوبك' : 'Refine with AI Twin'}
              className="p-1.5 rounded-md text-indigo-600 dark:text-indigo-300 hover:bg-indigo-500/10 cursor-pointer disabled:opacity-50"
            >
              <Sparkles className={`w-3.5 h-3.5 ${aiBusy ? 'animate-pulse' : ''}`} />
            </button>
            <button
              type="button"
              onClick={() => setShowFind((p) => !p)}
              title={s.findPlaceholder}
              className={`p-1.5 rounded-md cursor-pointer ${showFind ? 'bg-blue-500/15 text-blue-600 dark:text-blue-400' : 'hover:bg-slate-100 dark:hover:bg-slate-800'}`}
            >
              <Search className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setWordWrap((p) => !p)}
              title={s.wordWrap}
              className={`p-1.5 rounded-md cursor-pointer ${wordWrap ? 'bg-slate-100 dark:bg-slate-800' : 'opacity-60 hover:opacity-100'}`}
            >
              <WrapText className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setFontSize((p) => Math.max(11, p - 1))}
              className="p-1.5 rounded-md hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              aria-label="Zoom out"
            >
              <ZoomOut className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setFontSize((p) => Math.min(26, p + 1))}
              className="p-1.5 rounded-md hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              aria-label="Zoom in"
            >
              <ZoomIn className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => {
                copyTextToClipboard(content);
                pushNotification(s.copy, selectedFile.name, 'success');
              }}
              title={s.copy}
              className="p-1.5 rounded-md hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              <Copy className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              disabled={aiBusy}
              onClick={() => void handleAIProofread()}
              title={settings.language === 'ar' ? 'تدقيق إملائي ولغوي بالذكاء' : 'AI Proofread'}
              className="p-1.5 rounded-md text-emerald-600 dark:text-emerald-400 hover:bg-emerald-500/10 cursor-pointer disabled:opacity-50"
            >
              <CheckCheck className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={handleExportStyledHtml}
              title={settings.language === 'ar' ? 'تصدير HTML / PDF' : 'Export HTML / PDF'}
              className="p-1.5 rounded-md hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              <FileCode className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={handleDownload}
              title={s.downloadFile}
              className="p-1.5 rounded-md hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => {
                moveFileToTrash(selectedFile.id);
                closeTab(selectedFile.id);
              }}
              title={s.moveToTrash}
              className="p-1.5 rounded-md text-slate-500 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/50 cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* Find & Replace Bar */}
      {showFind && selectedFile && (
        <div className="px-3 py-2 bg-slate-50 dark:bg-slate-950/50 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center gap-2 text-xs">
          <input
            type="text"
            value={findQuery}
            onChange={(e) => setFindQuery(e.target.value)}
            placeholder={s.findPlaceholder}
            className="h-7 px-2.5 rounded-md bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 outline-none"
          />
          <input
            type="text"
            value={replaceQuery}
            onChange={(e) => setReplaceQuery(e.target.value)}
            placeholder={s.replacePlaceholder}
            className="h-7 px-2.5 rounded-md bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 outline-none"
          />
          <button
            type="button"
            onClick={handleReplaceAll}
            className="h-7 px-3 rounded-md text-white font-medium cursor-pointer"
            style={{ backgroundColor: 'var(--os-accent)' }}
          >
            {s.replaceAll}
          </button>
        </div>
      )}

      {/* Editor Body */}
      {selectedFile ? (
        <>
          <textarea
            value={content}
            onChange={(e) => updateFileNode(selectedFile.id, { content: e.target.value })}
            placeholder={s.noteBodyPlaceholder}
            style={{ fontSize }}
            className={`flex-1 w-full p-5 bg-transparent resize-none outline-none leading-relaxed text-slate-800 dark:text-slate-100 os-scroll ${
              wordWrap ? 'whitespace-pre-wrap' : 'whitespace-pre overflow-x-auto'
            }`}
          />
          <div className="px-4 py-1.5 border-t border-slate-200 dark:border-slate-800 text-[11px] text-slate-500 dark:text-slate-400 flex items-center justify-between tabular-nums">
            <span>
              {wordCount} {s.words} · {charCount} {s.characters} · {fontSize}px
            </span>
            <span>{s.saved}</span>
          </div>
        </>
      ) : (
        <div className="flex-1 flex flex-col items-center justify-center text-center p-6 gap-3">
          <p className="text-sm text-slate-500 dark:text-slate-400">{s.selectNote}</p>
          <div className="flex flex-wrap justify-center gap-2">
            <button
              type="button"
              onClick={handleNewNote}
              className="px-4 py-2 rounded-lg text-xs font-medium text-white cursor-pointer"
              style={{ backgroundColor: 'var(--os-accent)' }}
            >
              {s.newTab}
            </button>
            {activeFiles.slice(0, 4).map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => {
                  setTabIds((p) => (p.includes(f.id) ? p : [...p, f.id]));
                  setSelectedId(f.id);
                }}
                className="px-3 py-2 rounded-lg text-xs border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                {f.name}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
