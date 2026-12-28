import React, { useMemo, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  FilePlus,
  FileText,
  Folder,
  FolderPlus,
  LayoutGrid,
  List,
  Pencil,
  Search,
  Trash2,
} from 'lucide-react';
import { FileNode } from '../../types';
import { useOS } from '../../context/OSContext';
import { useStrings } from '../../i18n';

export const FilesApp: React.FC = () => {
  const {
    settings,
    files,
    createFileNode,
    updateFileNode,
    deleteFileNode,
    getFolderPath,
    openApp,
  } = useOS();
  const s = useStrings(settings.language);
  const isRtl = settings.language === 'ar';

  const [currentFolderId, setCurrentFolderId] = useState<string | null>(null);
  const [viewMode, setViewMode] = useState<'list' | 'grid'>('list');
  const [search, setSearch] = useState('');
  const [creatingType, setCreatingType] = useState<'folder' | 'file' | null>(null);
  const [newName, setNewName] = useState('');
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameValue, setRenameValue] = useState('');

  const breadcrumbs = useMemo(() => getFolderPath(currentFolderId), [getFolderPath, currentFolderId]);

  const items = useMemo(() => {
    const q = search.trim().toLowerCase();
    return files
      .filter((f) => f.parentId === currentFolderId)
      .filter((f) => !q || f.name.toLowerCase().includes(q))
      .sort((a, b) => {
        if (a.type !== b.type) return a.type === 'folder' ? -1 : 1;
        return a.name.localeCompare(b.name, settings.language);
      });
  }, [files, currentFolderId, search, settings.language]);

  const handleOpenItem = (node: FileNode) => {
    if (node.type === 'folder') {
      setCurrentFolderId(node.id);
      setSearch('');
    } else {
      openApp('notes', { fileId: node.id });
    }
  };

  const handleCreateSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!creatingType) return;
    const trimmed = newName.trim();
    if (!trimmed) return;
    const finalName =
      creatingType === 'file' && !trimmed.includes('.') ? `${trimmed}.txt` : trimmed;
    createFileNode(finalName, creatingType, currentFolderId, '');
    setCreatingType(null);
    setNewName('');
  };

  const handleRenameSubmit = (e: React.FormEvent, id: string) => {
    e.preventDefault();
    const trimmed = renameValue.trim();
    if (trimmed) {
      updateFileNode(id, { name: trimmed });
    }
    setRenamingId(null);
    setRenameValue('');
  };

  const formatDate = (iso: string) => {
    const locale = settings.language === 'ar' ? 'ar-SA-u-nu-latn' : 'en-US';
    return new Date(iso).toLocaleDateString(locale, {
      month: 'short',
      day: 'numeric',
    });
  };

  const SepIcon = isRtl ? ChevronLeft : ChevronRight;

  return (
    <div className="flex flex-col h-full">
      {/* Toolbar */}
      <div className="px-4 py-2.5 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 bg-slate-50/70 dark:bg-slate-900/60">
        {/* Breadcrumbs */}
        <div className="flex items-center gap-1 min-w-0 text-sm">
          <button
            type="button"
            onClick={() => setCurrentFolderId(null)}
            className={`px-2 py-1 rounded-md hover:bg-slate-200/70 dark:hover:bg-slate-800 transition-colors cursor-pointer whitespace-nowrap ${
              currentFolderId === null ? 'font-semibold text-slate-900 dark:text-white' : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            {s.home}
          </button>
          {breadcrumbs.map((folder, idx) => (
            <React.Fragment key={folder.id}>
              <SepIcon className="w-3.5 h-3.5 text-slate-400 shrink-0" />
              <button
                type="button"
                onClick={() => setCurrentFolderId(folder.id)}
                className={`px-2 py-1 rounded-md hover:bg-slate-200/70 dark:hover:bg-slate-800 transition-colors cursor-pointer truncate max-w-[140px] ${
                  idx === breadcrumbs.length - 1
                    ? 'font-semibold text-slate-900 dark:text-white'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                {folder.name}
              </button>
            </React.Fragment>
          ))}
        </div>

        {/* Actions */}
        <div className="flex items-center gap-1.5 shrink-0">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute top-1/2 -translate-y-1/2 start-2.5 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={s.searchFiles}
              className="h-8 w-36 sm:w-44 ps-8 pe-2.5 rounded-lg text-xs bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 outline-none focus:border-blue-500"
            />
          </div>

          <button
            type="button"
            onClick={() => {
              setCreatingType('folder');
              setNewName('');
            }}
            title={s.newFolder}
            className="h-8 px-2.5 rounded-lg flex items-center gap-1.5 text-xs font-medium bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors cursor-pointer whitespace-nowrap"
          >
            <FolderPlus className="w-3.5 h-3.5" />
            <span className="hidden md:inline">{s.newFolder}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setCreatingType('file');
              setNewName('');
            }}
            title={s.newFile}
            className="h-8 px-2.5 rounded-lg flex items-center gap-1.5 text-xs font-medium text-white transition-colors cursor-pointer whitespace-nowrap"
            style={{ backgroundColor: 'var(--os-accent)' }}
          >
            <FilePlus className="w-3.5 h-3.5" />
            <span className="hidden md:inline">{s.newFile}</span>
          </button>

          <div className="flex items-center p-0.5 rounded-lg bg-slate-200/70 dark:bg-slate-800">
            <button
              type="button"
              onClick={() => setViewMode('list')}
              aria-label={s.listView}
              className={`p-1.5 rounded-md cursor-pointer transition-colors ${
                viewMode === 'list'
                  ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              <List className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setViewMode('grid')}
              aria-label={s.gridView}
              className={`p-1.5 rounded-md cursor-pointer transition-colors ${
                viewMode === 'grid'
                  ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              <LayoutGrid className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* Inline Create Bar */}
      {creatingType && (
        <form
          onSubmit={handleCreateSubmit}
          className="px-4 py-2.5 bg-slate-100/90 dark:bg-slate-800/80 border-b border-slate-200 dark:border-slate-700 flex items-center gap-2"
        >
          {creatingType === 'folder' ? (
            <Folder className="w-4 h-4 text-sky-500 shrink-0" />
          ) : (
            <FileText className="w-4 h-4 text-amber-500 shrink-0" />
          )}
          <input
            type="text"
            autoFocus
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            placeholder={creatingType === 'folder' ? s.newFolder : s.noteTitlePlaceholder}
            className="flex-1 h-8 px-2.5 rounded-md text-sm bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-600 outline-none focus:border-blue-500"
          />
          <button
            type="submit"
            className="h-8 px-3 rounded-md text-xs font-medium text-white cursor-pointer"
            style={{ backgroundColor: 'var(--os-accent)' }}
          >
            {s.create}
          </button>
          <button
            type="button"
            onClick={() => setCreatingType(null)}
            className="h-8 px-3 rounded-md text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700 cursor-pointer"
          >
            {s.cancel}
          </button>
        </form>
      )}

      {/* Main Content */}
      <div className="flex-1 overflow-y-auto os-scroll p-4">
        {items.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center text-center py-12">
            <Folder className="w-10 h-10 text-slate-300 dark:text-slate-600 mb-3" />
            <p className="text-sm font-medium text-slate-700 dark:text-slate-300">{s.emptyFolder}</p>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">{s.emptyFolderHint}</p>
          </div>
        ) : viewMode === 'list' ? (
          <table className="w-full text-sm border-collapse">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400">
                <th className="py-2 px-2 text-start font-medium">{s.name}</th>
                <th className="py-2 px-2 text-start font-medium hidden sm:table-cell">{s.type}</th>
                <th className="py-2 px-2 text-start font-medium hidden sm:table-cell">{s.updated}</th>
                <th className="py-2 px-2 w-24"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
              {items.map((item) => (
                <tr
                  key={item.id}
                  onDoubleClick={() => handleOpenItem(item)}
                  className="group hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors"
                >
                  <td className="py-2.5 px-2">
                    {renamingId === item.id ? (
                      <form onSubmit={(e) => handleRenameSubmit(e, item.id)} className="flex items-center gap-2">
                        <input
                          type="text"
                          autoFocus
                          value={renameValue}
                          onChange={(e) => setRenameValue(e.target.value)}
                          onBlur={() => setRenamingId(null)}
                          className="h-7 px-2 rounded text-sm bg-white dark:bg-slate-900 border border-blue-500 outline-none"
                        />
                      </form>
                    ) : (
                      <button
                        type="button"
                        onClick={() => handleOpenItem(item)}
                        className="flex items-center gap-2.5 text-start w-full cursor-pointer min-w-0"
                      >
                        {item.type === 'folder' ? (
                          <Folder className="w-4 h-4 text-sky-500 shrink-0" />
                        ) : (
                          <FileText className="w-4 h-4 text-amber-500 shrink-0" />
                        )}
                        <span className="truncate font-medium text-slate-800 dark:text-slate-100">
                          {item.name}
                        </span>
                      </button>
                    )}
                  </td>
                  <td className="py-2.5 px-2 text-xs text-slate-500 dark:text-slate-400 hidden sm:table-cell">
                    {item.type === 'folder' ? s.folder : s.textFile}
                  </td>
                  <td className="py-2.5 px-2 text-xs text-slate-500 dark:text-slate-400 tabular-nums hidden sm:table-cell">
                    {formatDate(item.updatedAt)}
                  </td>
                  <td className="py-2.5 px-2">
                    <div className="flex items-center justify-end gap-1 opacity-70 group-hover:opacity-100">
                      <button
                        type="button"
                        onClick={() => {
                          setRenamingId(item.id);
                          setRenameValue(item.name);
                        }}
                        title={s.rename}
                        className="p-1.5 rounded-md text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white hover:bg-slate-200 dark:hover:bg-slate-700 cursor-pointer"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteFileNode(item.id)}
                        title={s.delete}
                        className="p-1.5 rounded-md text-slate-500 hover:text-rose-600 dark:text-slate-400 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/50 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
            {items.map((item) => (
              <div
                key={item.id}
                className="group relative p-3 rounded-xl border border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/60 transition-colors flex flex-col items-center text-center gap-2"
              >
                <button
                  type="button"
                  onClick={() => handleOpenItem(item)}
                  className="flex flex-col items-center gap-2 w-full cursor-pointer"
                >
                  {item.type === 'folder' ? (
                    <Folder className="w-9 h-9 text-sky-500" />
                  ) : (
                    <FileText className="w-9 h-9 text-amber-500" />
                  )}
                  <span className="text-xs font-medium text-slate-800 dark:text-slate-100 line-clamp-2 w-full">
                    {item.name}
                  </span>
                </button>
                <span className="text-[11px] text-slate-400 tabular-nums">
                  {formatDate(item.updatedAt)}
                </span>
                <button
                  type="button"
                  onClick={() => deleteFileNode(item.id)}
                  title={s.delete}
                  className="absolute top-2 end-2 p-1 rounded-md text-slate-400 opacity-0 group-hover:opacity-100 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/50 cursor-pointer transition-opacity"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Subtle Footer Count */}
      <div className="px-4 py-2 border-t border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400 tabular-nums flex items-center justify-between">
        <span>
          {items.length} {s.itemsCount}
        </span>
      </div>
    </div>
  );
};
