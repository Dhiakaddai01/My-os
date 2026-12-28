import React, { useEffect, useMemo, useState } from 'react';
import { FilePlus, Search, Trash2 } from 'lucide-react';
import { useOS } from '../../context/OSContext';
import { useStrings } from '../../i18n';

interface NotesAppProps {
  windowId: string;
  fileId?: string;
}

export const NotesApp: React.FC<NotesAppProps> = ({ fileId }) => {
  const { settings, files, createFileNode, updateFileNode, moveFileToTrash } = useOS();
  const s = useStrings(settings.language);
  const [search, setSearch] = useState('');

  const textFiles = useMemo(() => {
    const q = search.trim().toLowerCase();
    return files
      .filter((f) => f.type === 'file' && !f.trashedAt)
      .filter(
        (f) =>
          !q ||
          f.name.toLowerCase().includes(q) ||
          (f.content ?? '').toLowerCase().includes(q),
      )
      .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());
  }, [files, search]);

  const [selectedId, setSelectedId] = useState<string | null>(
    fileId ?? textFiles[0]?.id ?? null,
  );

  useEffect(() => {
    if (fileId && files.some((f) => f.id === fileId && f.type === 'file' && !f.trashedAt)) {
      setSelectedId(fileId);
    }
  }, [fileId, files]);

  const selectedFile =
    files.find((f) => f.id === selectedId && f.type === 'file' && !f.trashedAt) ?? null;

  const handleNewNote = () => {
    const base = files.filter((f) => f.type === 'file' && !f.trashedAt).length + 1;
    let candidate = settings.language === 'ar' ? `ملاحظة ${base}.txt` : `note-${base}.txt`;
    let res = createFileNode(candidate, 'file', null, '');
    if (res.error) {
      candidate = `note-${Date.now().toString(36)}.txt`;
      res = createFileNode(candidate, 'file', null, '');
    }
    if (res.node) {
      setSelectedId(res.node.id);
      setSearch('');
    }
  };

  const handleDelete = (id: string) => {
    moveFileToTrash(id);
    if (selectedId === id) {
      const remaining = files.filter((f) => f.type === 'file' && !f.trashedAt && f.id !== id);
      setSelectedId(remaining[0]?.id ?? null);
    }
  };

  const content = selectedFile?.content ?? '';
  const wordCount = content.trim() ? content.trim().split(/\s+/).length : 0;
  const charCount = content.length;

  return (
    <div className="flex flex-1 min-h-0 overflow-hidden">
      {/* Sidebar list */}
      <aside className="w-56 sm:w-64 shrink-0 border-e border-slate-200 dark:border-slate-800 flex flex-col bg-slate-50/70 dark:bg-slate-950/40">
        <div className="p-3 border-b border-slate-200 dark:border-slate-800 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">
              {s.allNotes}
            </span>
            <button
              type="button"
              onClick={handleNewNote}
              title={s.newNote}
              className="h-7 px-2.5 rounded-md flex items-center gap-1 text-xs font-medium text-white cursor-pointer"
              style={{ backgroundColor: 'var(--os-accent)' }}
            >
              <FilePlus className="w-3.5 h-3.5" />
              <span>{s.newNote}</span>
            </button>
          </div>
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute top-1/2 -translate-y-1/2 start-2.5 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={s.searchFiles}
              className="w-full h-8 ps-8 pe-2.5 rounded-lg text-xs bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 outline-none focus:border-blue-500"
            />
          </div>
        </div>

        <div className="flex-1 overflow-y-auto os-scroll divide-y divide-slate-200/60 dark:divide-slate-800/60">
          {textFiles.length === 0 ? (
            <div className="p-4 text-center text-xs text-slate-500 dark:text-slate-400">
              {s.noNotes}
            </div>
          ) : (
            textFiles.map((file) => {
              const active = file.id === selectedFile?.id;
              const preview = (file.content ?? '').replace(/\s+/g, ' ').trim();
              return (
                <button
                  key={file.id}
                  type="button"
                  onClick={() => setSelectedId(file.id)}
                  className={`w-full p-3 text-start transition-colors cursor-pointer ${
                    active
                      ? 'bg-white dark:bg-slate-800/90'
                      : 'hover:bg-slate-100/80 dark:hover:bg-slate-800/40'
                  }`}
                >
                  <div className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                    {file.name}
                  </div>
                  <div className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5">
                    {preview || s.noteBodyPlaceholder}
                  </div>
                </button>
              );
            })
          )}
        </div>
      </aside>

      {/* Editor pane */}
      <div className="flex-1 min-w-0 flex flex-col">
        {selectedFile ? (
          <>
            <div className="px-4 py-2.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
              <input
                type="text"
                value={selectedFile.name}
                onChange={(e) => updateFileNode(selectedFile.id, { name: e.target.value })}
                placeholder={s.noteTitlePlaceholder}
                className="flex-1 min-w-0 bg-transparent text-base font-semibold text-slate-900 dark:text-white outline-none"
              />
              <button
                type="button"
                onClick={() => handleDelete(selectedFile.id)}
                title={s.moveToTrash}
                className="p-1.5 rounded-md text-slate-500 hover:text-rose-600 hover:bg-rose-50 dark:text-slate-400 dark:hover:text-rose-400 dark:hover:bg-rose-950/50 transition-colors cursor-pointer shrink-0"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
            <textarea
              value={content}
              onChange={(e) => updateFileNode(selectedFile.id, { content: e.target.value })}
              placeholder={s.noteBodyPlaceholder}
              className="flex-1 w-full p-5 bg-transparent resize-none outline-none text-[15px] leading-relaxed text-slate-800 dark:text-slate-100 os-scroll"
            />
            <div className="px-4 py-2 border-t border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400 flex items-center justify-between tabular-nums">
              <span>
                {wordCount} {s.words} · {charCount} {s.characters}
              </span>
              <span>{s.saved}</span>
            </div>
          </>
        ) : (
          <div className="flex-1 flex flex-col items-center justify-center text-center p-6">
            <p className="text-sm text-slate-600 dark:text-slate-300">{s.selectNote}</p>
            <button
              type="button"
              onClick={handleNewNote}
              className="mt-4 px-4 py-2 rounded-lg text-xs font-medium text-white cursor-pointer"
              style={{ backgroundColor: 'var(--os-accent)' }}
            >
              {s.newNote}
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
