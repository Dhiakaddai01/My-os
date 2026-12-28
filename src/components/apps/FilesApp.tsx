import React, { useMemo, useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Copy,
  FilePlus,
  FileText,
  Folder,
  FolderPlus,
  LayoutGrid,
  List,
  Pencil,
  Redo2,
  RotateCcw,
  Search,
  Trash2,
  Undo2,
  Upload,
} from 'lucide-react';
import { FileNode } from '../../types';
import { useOS } from '../../context/OSContext';
import { useStrings } from '../../i18n';

interface FilesAppProps {
  windowId: string;
  initialFolderId?: string | null;
}

const VIRTUAL_PAGE_SIZE = 80;

export const FilesApp: React.FC<FilesAppProps> = ({ initialFolderId = null }) => {
  const {
    settings,
    files,
    createFileNode,
    updateFileNode,
    duplicateFileNode,
    moveFileToTrash,
    restoreFromTrash,
    deletePermanently,
    emptyTrash,
    getFolderPath,
    openFileWithDefaultApp,
    importExternalFiles,
    undo,
    redo,
    canUndo,
    canRedo,
    pushNotification,
  } = useOS();
  const s = useStrings(settings.language);
  const isRtl = settings.language === 'ar';

  const [inTrash, setInTrash] = useState(false);
  const [currentFolderId, setCurrentFolderId] = useState<string | null>(initialFolderId);
  const [viewMode, setViewMode] = useState<'list' | 'grid'>('list');
  const [search, setSearch] = useState('');
  const [creatingType, setCreatingType] = useState<'folder' | 'file' | null>(null);
  const [newName, setNewName] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameValue, setRenameValue] = useState('');
  const [isDraggingExternal, setIsDraggingExternal] = useState(false);
  const [draggedNodeId, setDraggedNodeId] = useState<string | null>(null);
  const [visibleLimit, setVisibleLimit] = useState(VIRTUAL_PAGE_SIZE);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const breadcrumbs = useMemo(() => getFolderPath(currentFolderId), [getFolderPath, currentFolderId]);
  const trashedCount = useMemo(() => files.filter((f) => Boolean(f.trashedAt)).length, [files]);

  const items = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = inTrash
      ? files.filter((f) => {
          if (!f.trashedAt) return false;
          // Show top-level trashed items only
          if (f.parentId && files.some((p) => p.id === f.parentId && p.trashedAt && p.trashedAt === f.trashedAt)) {
            return false;
          }
          return true;
        })
      : files.filter((f) => !f.trashedAt && f.parentId === currentFolderId);

    return list
      .filter((f) => !q || f.name.toLowerCase().includes(q))
      .sort((a, b) => {
        if (a.type !== b.type) return a.type === 'folder' ? -1 : 1;
        return a.name.localeCompare(b.name, settings.language);
      });
  }, [files, inTrash, currentFolderId, search, settings.language]);

  const shownItems = items.slice(0, visibleLimit);

  const handleOpenItem = (node: FileNode) => {
    if (inTrash) return;
    if (node.type === 'folder') {
      setCurrentFolderId(node.id);
      setSearch('');
      setVisibleLimit(VIRTUAL_PAGE_SIZE);
    } else {
      openFileWithDefaultApp(node);
    }
  };

  const handleCreateSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!creatingType) return;
    const trimmed = newName.trim();
    if (!trimmed) return;
    const finalName =
      creatingType === 'file' && !trimmed.includes('.') ? `${trimmed}.txt` : trimmed;
    const res = createFileNode(finalName, creatingType, currentFolderId, '');
    if (res.error) {
      setFormError(res.error);
      return;
    }
    setFormError(null);
    setCreatingType(null);
    setNewName('');
  };

  const handleRenameSubmit = (e: React.FormEvent, id: string) => {
    e.preventDefault();
    const res = updateFileNode(id, { name: renameValue });
    if (!res.ok && res.error) {
      pushNotification(res.error, undefined, 'warning');
    }
    setRenamingId(null);
    setRenameValue('');
  };

  const handleDropOnContainer = async (e: React.DragEvent) => {
    e.preventDefault();
    setIsDraggingExternal(false);
    if (inTrash) return;
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      await importExternalFiles(e.dataTransfer.files, currentFolderId);
    }
  };

  const handleDropOnFolder = (e: React.DragEvent, targetFolderId: string) => {
    e.preventDefault();
    e.stopPropagation();
    if (draggedNodeId && draggedNodeId !== targetFolderId) {
      const res = updateFileNode(draggedNodeId, { parentId: targetFolderId });
      if (!res.ok && res.error) pushNotification(res.error, undefined, 'warning');
    }
    setDraggedNodeId(null);
  };

  const handleScroll = (e: React.UIEvent<HTMLDivElement>) => {
    const el = e.currentTarget;
    if (visibleLimit < items.length && el.scrollTop + el.clientHeight >= el.scrollHeight - 120) {
      setVisibleLimit((prev) => prev + VIRTUAL_PAGE_SIZE);
    }
  };

  const formatDate = (iso: string) => {
    const locale = settings.language === 'ar' ? 'ar-SA-u-nu-latn' : 'en-US';
    return new Date(iso).toLocaleDateString(locale, { month: 'short', day: 'numeric' });
  };

  const SepIcon = isRtl ? ChevronLeft : ChevronRight;

  return (
    <div
      className="relative flex flex-col h-full"
      onDragOver={(e) => {
        if (!inTrash && e.dataTransfer.types.includes('Files')) {
          e.preventDefault();
          setIsDraggingExternal(true);
        }
      }}
      onDragLeave={(e) => {
        if (e.currentTarget === e.target) setIsDraggingExternal(false);
      }}
      onDrop={handleDropOnContainer}
    >
      {/* Hidden external import picker */}
      <input
        ref={fileInputRef}
        type="file"
        multiple
        accept=".txt,.md,.json,.csv,.js,.ts,.css,.html,.sh,.log"
        className="hidden"
        onChange={async (e) => {
          if (e.target.files && e.target.files.length > 0) {
            await importExternalFiles(e.target.files, currentFolderId);
            e.target.value = '';
          }
        }}
      />

      {/* Toolbar */}
      <div className="px-4 py-2.5 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 bg-slate-50/70 dark:bg-slate-900/60">
        {/* Location switch & breadcrumbs */}
        <div className="flex items-center gap-1 min-w-0 text-sm">
          <button
            type="button"
            onClick={() => {
              setInTrash(false);
              setCurrentFolderId(null);
            }}
            className={`px-2 py-1 rounded-md hover:bg-slate-200/70 dark:hover:bg-slate-800 transition-colors cursor-pointer whitespace-nowrap ${
              !inTrash && currentFolderId === null
                ? 'font-semibold text-slate-900 dark:text-white'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            {s.home}
          </button>

          {!inTrash &&
            breadcrumbs.map((folder, idx) => (
              <React.Fragment key={folder.id}>
                <SepIcon className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                <button
                  type="button"
                  onClick={() => setCurrentFolderId(folder.id)}
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={(e) => handleDropOnFolder(e, folder.id)}
                  className={`px-2 py-1 rounded-md hover:bg-slate-200/70 dark:hover:bg-slate-800 transition-colors cursor-pointer truncate max-w-[130px] ${
                    idx === breadcrumbs.length - 1
                      ? 'font-semibold text-slate-900 dark:text-white'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  {folder.name}
                </button>
              </React.Fragment>
            ))}

          <span className="h-4 w-px bg-slate-300 dark:bg-slate-700 mx-1 shrink-0" aria-hidden="true" />
          <button
            type="button"
            onClick={() => setInTrash(true)}
            className={`px-2 py-1 rounded-md flex items-center gap-1 text-xs hover:bg-slate-200/70 dark:hover:bg-slate-800 transition-colors cursor-pointer whitespace-nowrap ${
              inTrash
                ? 'font-semibold text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/40'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>{s.trash}</span>
            {trashedCount > 0 && <span className="font-mono-tabular">({trashedCount})</span>}
          </button>
        </div>

        {/* Actions */}
        <div className="flex items-center gap-1.5 shrink-0 flex-wrap">
          <button
            type="button"
            onClick={() => undo()}
            disabled={!canUndo}
            title={s.undo}
            className="h-8 w-8 rounded-lg flex items-center justify-center border border-slate-200 dark:border-slate-700 disabled:opacity-35 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <Undo2 className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => redo()}
            disabled={!canRedo}
            title={s.redo}
            className="h-8 w-8 rounded-lg flex items-center justify-center border border-slate-200 dark:border-slate-700 disabled:opacity-35 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <Redo2 className="w-3.5 h-3.5" />
          </button>

          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute top-1/2 -translate-y-1/2 start-2.5 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={s.searchFiles}
              className="h-8 w-32 sm:w-40 ps-8 pe-2.5 rounded-lg text-xs bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 outline-none focus:border-blue-500"
            />
          </div>

          {inTrash ? (
            trashedCount > 0 && (
              <button
                type="button"
                onClick={emptyTrash}
                className="h-8 px-2.5 rounded-lg text-xs font-medium bg-rose-600 text-white hover:bg-rose-700 cursor-pointer whitespace-nowrap"
              >
                {s.emptyTrash}
              </button>
            )
          ) : (
            <>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                title={s.importFiles}
                className="h-8 w-8 rounded-lg flex items-center justify-center bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700 cursor-pointer"
              >
                <Upload className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => {
                  setCreatingType('folder');
                  setNewName('');
                  setFormError(null);
                }}
                title={s.newFolder}
                className="h-8 px-2.5 rounded-lg flex items-center gap-1.5 text-xs font-medium bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors cursor-pointer whitespace-nowrap"
              >
                <FolderPlus className="w-3.5 h-3.5" />
                <span className="hidden lg:inline">{s.newFolder}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setCreatingType('file');
                  setNewName('');
                  setFormError(null);
                }}
                title={s.newFile}
                className="h-8 px-2.5 rounded-lg flex items-center gap-1.5 text-xs font-medium text-white transition-colors cursor-pointer whitespace-nowrap"
                style={{ backgroundColor: 'var(--os-accent)' }}
              >
                <FilePlus className="w-3.5 h-3.5" />
                <span className="hidden lg:inline">{s.newFile}</span>
              </button>
            </>
          )}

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
      {creatingType && !inTrash && (
        <form
          onSubmit={handleCreateSubmit}
          className="px-4 py-2.5 bg-slate-100/90 dark:bg-slate-800/80 border-b border-slate-200 dark:border-slate-700 space-y-1.5"
        >
          <div className="flex items-center gap-2">
            {creatingType === 'folder' ? (
              <Folder className="w-4 h-4 text-sky-500 shrink-0" />
            ) : (
              <FileText className="w-4 h-4 text-amber-500 shrink-0" />
            )}
            <input
              type="text"
              autoFocus
              value={newName}
              onChange={(e) => {
                setNewName(e.target.value);
                setFormError(null);
              }}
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
              onClick={() => {
                setCreatingType(null);
                setFormError(null);
              }}
              className="h-8 px-3 rounded-md text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700 cursor-pointer"
            >
              {s.cancel}
            </button>
          </div>
          {formError && <p className="text-xs text-rose-600 dark:text-rose-400">{formError}</p>}
        </form>
      )}

      {/* Main Content */}
      <div className="flex-1 overflow-y-auto os-scroll p-4" onScroll={handleScroll}>
        {shownItems.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center text-center py-12">
            {inTrash ? (
              <Trash2 className="w-10 h-10 text-slate-300 dark:text-slate-600 mb-3" />
            ) : (
              <Folder className="w-10 h-10 text-slate-300 dark:text-slate-600 mb-3" />
            )}
            <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
              {inTrash ? s.trash : s.emptyFolder}
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              {inTrash ? s.emptyTrashHint : s.emptyFolderHint}
            </p>
          </div>
        ) : viewMode === 'list' ? (
          <table className="w-full text-sm border-collapse">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400">
                <th className="py-2 px-2 text-start font-medium">{s.name}</th>
                <th className="py-2 px-2 text-start font-medium hidden sm:table-cell">{s.type}</th>
                <th className="py-2 px-2 text-start font-medium hidden sm:table-cell">{s.updated}</th>
                <th className="py-2 px-2 w-32"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
              {shownItems.map((item) => (
                <tr
                  key={item.id}
                  draggable={!inTrash}
                  onDragStart={() => setDraggedNodeId(item.id)}
                  onDragOver={item.type === 'folder' && !inTrash ? (e) => e.preventDefault() : undefined}
                  onDrop={item.type === 'folder' && !inTrash ? (e) => handleDropOnFolder(e, item.id) : undefined}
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
                      {inTrash ? (
                        <>
                          <button
                            type="button"
                            onClick={() => restoreFromTrash(item.id)}
                            title={s.restoreItem}
                            className="p-1.5 rounded-md text-slate-500 hover:text-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-950/50 cursor-pointer"
                          >
                            <RotateCcw className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => deletePermanently(item.id)}
                            title={s.deletePermanently}
                            className="p-1.5 rounded-md text-slate-500 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/50 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </>
                      ) : (
                        <>
                          {item.type === 'file' && (
                            <button
                              type="button"
                              onClick={() => duplicateFileNode(item.id)}
                              title="Duplicate"
                              className="p-1.5 rounded-md text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200 dark:hover:bg-slate-700 cursor-pointer"
                            >
                              <Copy className="w-3.5 h-3.5" />
                            </button>
                          )}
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
                            onClick={() => moveFileToTrash(item.id)}
                            title={s.moveToTrash}
                            className="p-1.5 rounded-md text-slate-500 hover:text-rose-600 dark:text-slate-400 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/50 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
            {shownItems.map((item) => (
              <div
                key={item.id}
                draggable={!inTrash}
                onDragStart={() => setDraggedNodeId(item.id)}
                onDragOver={item.type === 'folder' && !inTrash ? (e) => e.preventDefault() : undefined}
                onDrop={item.type === 'folder' && !inTrash ? (e) => handleDropOnFolder(e, item.id) : undefined}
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
                <div className="absolute top-2 end-2 flex gap-0.5 opacity-0 group-hover:opacity-100 transition-opacity">
                  {inTrash ? (
                    <>
                      <button
                        type="button"
                        onClick={() => restoreFromTrash(item.id)}
                        title={s.restoreItem}
                        className="p-1 rounded-md text-slate-500 hover:text-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-950/50 cursor-pointer"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => deletePermanently(item.id)}
                        title={s.deletePermanently}
                        className="p-1 rounded-md text-slate-500 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/50 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      onClick={() => moveFileToTrash(item.id)}
                      title={s.moveToTrash}
                      className="p-1 rounded-md text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/50 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Drop Overlay */}
      {isDraggingExternal && (
        <div className="absolute inset-0 z-30 bg-blue-600/15 backdrop-blur-xs border-2 border-dashed border-blue-500 flex items-center justify-center pointer-events-none">
          <div className="px-5 py-3 rounded-xl bg-white dark:bg-slate-900 shadow-xl text-sm font-semibold text-blue-600 dark:text-blue-400">
            {s.dropHere}
          </div>
        </div>
      )}

      {/* Footer */}
      <div className="px-4 py-2 border-t border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400 tabular-nums flex items-center justify-between">
        <span>
          {items.length} {s.itemsCount}
        </span>
        {shownItems.length < items.length && (
          <span>
            {shownItems.length} / {items.length}
          </span>
        )}
      </div>
    </div>
  );
};
