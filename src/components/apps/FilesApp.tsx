import React, { useMemo, useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Clock,
  ClipboardPaste,
  Copy,
  Download,
  FilePlus,
  FileText,
  Folder,
  FolderPlus,
  Home,
  Info,
  LayoutGrid,
  List,
  Pencil,
  Redo2,
  RotateCcw,
  Scissors,
  Search,
  Trash2,
  Undo2,
  Upload,
  X,
} from 'lucide-react';
import { FileNode } from '../../types';
import { useOS } from '../../context/OSContext';
import { useStrings } from '../../i18n';

interface FilesAppProps {
  windowId: string;
  initialFolderId?: string | null;
}

type NavMode = 'folder' | 'recent' | 'trash';
type SortKey = 'name' | 'updated' | 'type';

const VIRTUAL_PAGE_SIZE = 80;

export const FilesApp: React.FC<FilesAppProps> = ({ initialFolderId = null }) => {
  const {
    settings,
    files,
    recentFileIds,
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
    copyTextToClipboard,
    undo,
    redo,
    canUndo,
    canRedo,
    pushNotification,
  } = useOS();
  const s = useStrings(settings.language);
  const isRtl = settings.language === 'ar';

  const [navMode, setNavMode] = useState<NavMode>('folder');
  const [currentFolderId, setCurrentFolderId] = useState<string | null>(initialFolderId);
  const [viewMode, setViewMode] = useState<'list' | 'grid'>('list');
  const [sortBy, setSortBy] = useState<SortKey>('name');
  const [search, setSearch] = useState('');
  const [creatingType, setCreatingType] = useState<'folder' | 'file' | null>(null);
  const [newName, setNewName] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameValue, setRenameValue] = useState('');
  const [isDraggingExternal, setIsDraggingExternal] = useState(false);
  const [draggedNodeId, setDraggedNodeId] = useState<string | null>(null);
  const [visibleLimit, setVisibleLimit] = useState(VIRTUAL_PAGE_SIZE);
  const [clipboardNode, setClipboardNode] = useState<{ id: string; mode: 'copy' | 'cut' } | null>(
    null,
  );
  const [propsNode, setPropsNode] = useState<FileNode | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const inTrash = navMode === 'trash';
  const inRecent = navMode === 'recent';

  const breadcrumbs = useMemo(() => getFolderPath(currentFolderId), [getFolderPath, currentFolderId]);
  const trashedCount = useMemo(() => files.filter((f) => Boolean(f.trashedAt)).length, [files]);
  const rootFolders = useMemo(
    () =>
      files
        .filter((f) => !f.trashedAt && f.type === 'folder' && f.parentId === null)
        .sort((a, b) => a.name.localeCompare(b.name, settings.language)),
    [files, settings.language],
  );

  const items = useMemo(() => {
    const q = search.trim().toLowerCase();
    let list: FileNode[];
    if (inTrash) {
      list = files.filter((f) => {
        if (!f.trashedAt) return false;
        if (
          f.parentId &&
          files.some((p) => p.id === f.parentId && p.trashedAt && p.trashedAt === f.trashedAt)
        ) {
          return false;
        }
        return true;
      });
    } else if (inRecent) {
      list = recentFileIds
        .map((id) => files.find((f) => f.id === id && !f.trashedAt))
        .filter((f): f is FileNode => Boolean(f));
    } else {
      list = files.filter((f) => !f.trashedAt && f.parentId === currentFolderId);
    }

    return list
      .filter((f) => !q || f.name.toLowerCase().includes(q))
      .sort((a, b) => {
        if (a.type !== b.type && sortBy !== 'updated') {
          return a.type === 'folder' ? -1 : 1;
        }
        if (sortBy === 'updated') {
          return b.updatedAt.localeCompare(a.updatedAt);
        }
        if (sortBy === 'type') {
          const extA = a.name.split('.').pop() || '';
          const extB = b.name.split('.').pop() || '';
          return extA.localeCompare(extB) || a.name.localeCompare(b.name, settings.language);
        }
        return a.name.localeCompare(b.name, settings.language);
      });
  }, [files, inTrash, inRecent, recentFileIds, currentFolderId, search, sortBy, settings.language]);

  const shownItems = items.slice(0, visibleLimit);

  const handleOpenItem = (node: FileNode) => {
    if (inTrash) return;
    if (node.type === 'folder') {
      setNavMode('folder');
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

  const handlePaste = () => {
    if (!clipboardNode || inTrash || inRecent) return;
    const target = files.find((f) => f.id === clipboardNode.id && !f.trashedAt);
    if (!target) {
      setClipboardNode(null);
      return;
    }
    if (clipboardNode.mode === 'cut') {
      const res = updateFileNode(target.id, { parentId: currentFolderId });
      if (!res.ok && res.error) {
        pushNotification(res.error, undefined, 'warning');
      } else {
        setClipboardNode(null);
      }
    } else if (target.type === 'file') {
      const dot = target.name.lastIndexOf('.');
      const base = dot > 0 ? target.name.slice(0, dot) : target.name;
      const ext = dot > 0 ? target.name.slice(dot) : '';
      let name = target.name;
      const siblings = files.filter((f) => f.parentId === currentFolderId && !f.trashedAt);
      let idx = 1;
      while (siblings.some((sib) => sib.name.toLowerCase() === name.toLowerCase())) {
        name = `${base} (${idx++})${ext}`;
      }
      const res = createFileNode(name, 'file', currentFolderId, target.content ?? '');
      if (res.error) pushNotification(res.error, undefined, 'warning');
    }
  };

  const handleDownload = (node: FileNode) => {
    if (node.type !== 'file') return;
    const blob = new Blob([node.content ?? ''], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = node.name;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleDropOnContainer = async (e: React.DragEvent) => {
    e.preventDefault();
    setIsDraggingExternal(false);
    if (inTrash || inRecent) return;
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
    const locale =
      settings.language === 'ar'
        ? 'ar-SA-u-nu-latn'
        : settings.language === 'fr'
          ? 'fr-FR'
          : 'en-US';
    return new Date(iso).toLocaleDateString(locale, { month: 'short', day: 'numeric' });
  };

  const formatBytes = (text = '') => {
    const bytes = new TextEncoder().encode(text).length;
    return bytes >= 1024 ? `${(bytes / 1024).toFixed(1)} KB` : `${bytes} B`;
  };

  const SepIcon = isRtl ? ChevronLeft : ChevronRight;

  return (
    <div
      className="relative flex flex-col h-full"
      onDragOver={(e) => {
        if (!inTrash && !inRecent && e.dataTransfer.types.includes('Files')) {
          e.preventDefault();
          setIsDraggingExternal(true);
        }
      }}
      onDragLeave={(e) => {
        if (e.currentTarget === e.target) setIsDraggingExternal(false);
      }}
      onDrop={handleDropOnContainer}
    >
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

      {/* Command Toolbar */}
      <div className="px-3 py-2 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 bg-slate-50/75 dark:bg-slate-900/60">
        <div className="flex items-center gap-1 min-w-0 text-xs sm:text-sm">
          <button
            type="button"
            onClick={() => {
              setNavMode('folder');
              setCurrentFolderId(null);
            }}
            className={`px-2 py-1 rounded-md hover:bg-slate-200/70 dark:hover:bg-slate-800 transition-colors cursor-pointer whitespace-nowrap ${
              navMode === 'folder' && currentFolderId === null
                ? 'font-semibold text-slate-900 dark:text-white'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            {s.home}
          </button>
          {navMode === 'recent' && (
            <>
              <SepIcon className="w-3.5 h-3.5 text-slate-400 shrink-0" />
              <span className="font-semibold text-slate-900 dark:text-white">{s.recent}</span>
            </>
          )}
          {navMode === 'trash' && (
            <>
              <SepIcon className="w-3.5 h-3.5 text-slate-400 shrink-0" />
              <span className="font-semibold text-rose-600 dark:text-rose-400">{s.trash}</span>
            </>
          )}
          {navMode === 'folder' &&
            breadcrumbs.map((folder, idx) => (
              <React.Fragment key={folder.id}>
                <SepIcon className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                <button
                  type="button"
                  onClick={() => setCurrentFolderId(folder.id)}
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={(e) => handleDropOnFolder(e, folder.id)}
                  className={`px-2 py-1 rounded-md hover:bg-slate-200/70 dark:hover:bg-slate-800 transition-colors cursor-pointer truncate max-w-[120px] ${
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

          {clipboardNode && navMode === 'folder' && (
            <button
              type="button"
              onClick={handlePaste}
              title={s.paste}
              className="h-8 px-2.5 rounded-lg text-xs font-medium bg-blue-50 dark:bg-blue-950/50 text-blue-600 dark:text-blue-400 border border-blue-200 dark:border-blue-800 flex items-center gap-1 cursor-pointer"
            >
              <ClipboardPaste className="w-3.5 h-3.5" />
              <span>{s.paste}</span>
            </button>
          )}

          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as SortKey)}
            aria-label={s.sortBy}
            className="h-8 px-2 rounded-lg text-xs bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 outline-none cursor-pointer"
          >
            <option value="name">{s.name}</option>
            <option value="updated">{s.updated}</option>
            <option value="type">{s.type}</option>
          </select>

          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute top-1/2 -translate-y-1/2 start-2.5 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={s.searchFiles}
              className="h-8 w-28 sm:w-36 ps-8 pe-2 rounded-lg text-xs bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 outline-none focus:border-blue-500"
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
            navMode === 'folder' && (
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
                  className="h-8 px-2.5 rounded-lg flex items-center gap-1.5 text-xs font-medium bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700 cursor-pointer"
                >
                  <FolderPlus className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setCreatingType('file');
                    setNewName('');
                    setFormError(null);
                  }}
                  title={s.newFile}
                  className="h-8 px-2.5 rounded-lg flex items-center gap-1.5 text-xs font-medium text-white cursor-pointer"
                  style={{ backgroundColor: 'var(--os-accent)' }}
                >
                  <FilePlus className="w-3.5 h-3.5" />
                </button>
              </>
            )
          )}

          <div className="flex items-center p-0.5 rounded-lg bg-slate-200/70 dark:bg-slate-800">
            <button
              type="button"
              onClick={() => setViewMode('list')}
              aria-label={s.listView}
              className={`p-1.5 rounded-md cursor-pointer ${
                viewMode === 'list'
                  ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-500'
              }`}
            >
              <List className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setViewMode('grid')}
              aria-label={s.gridView}
              className={`p-1.5 rounded-md cursor-pointer ${
                viewMode === 'grid'
                  ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-500'
              }`}
            >
              <LayoutGrid className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* Inline Create Bar */}
      {creatingType && navMode === 'folder' && (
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

      {/* Body with Quick Access Sidebar */}
      <div className="flex-1 flex overflow-hidden">
        <aside className="hidden md:flex w-44 shrink-0 flex-col border-e border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/40 p-2 space-y-0.5 overflow-y-auto os-scroll text-xs">
          <button
            type="button"
            onClick={() => {
              setNavMode('folder');
              setCurrentFolderId(null);
            }}
            className={`px-2.5 py-2 rounded-lg flex items-center gap-2 cursor-pointer text-start ${
              navMode === 'folder' && currentFolderId === null
                ? 'bg-slate-200/80 dark:bg-slate-800 font-semibold text-slate-900 dark:text-white'
                : 'text-slate-600 dark:text-slate-400 hover:bg-slate-200/45 dark:hover:bg-slate-800/50'
            }`}
          >
            <Home className="w-3.5 h-3.5 text-sky-500 shrink-0" />
            <span className="truncate">{s.home}</span>
          </button>
          <button
            type="button"
            onClick={() => setNavMode('recent')}
            className={`px-2.5 py-2 rounded-lg flex items-center gap-2 cursor-pointer text-start ${
              navMode === 'recent'
                ? 'bg-slate-200/80 dark:bg-slate-800 font-semibold text-slate-900 dark:text-white'
                : 'text-slate-600 dark:text-slate-400 hover:bg-slate-200/45 dark:hover:bg-slate-800/50'
            }`}
          >
            <Clock className="w-3.5 h-3.5 text-indigo-500 shrink-0" />
            <span className="truncate">{s.recent}</span>
          </button>

          {rootFolders.length > 0 && (
            <div className="my-1.5 border-t border-slate-200 dark:border-slate-800" />
          )}

          {rootFolders.map((folder) => (
            <button
              key={folder.id}
              type="button"
              onClick={() => {
                setNavMode('folder');
                setCurrentFolderId(folder.id);
              }}
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => handleDropOnFolder(e, folder.id)}
              className={`px-2.5 py-2 rounded-lg flex items-center gap-2 cursor-pointer text-start ${
                navMode === 'folder' && currentFolderId === folder.id
                  ? 'bg-slate-200/80 dark:bg-slate-800 font-semibold text-slate-900 dark:text-white'
                  : 'text-slate-600 dark:text-slate-400 hover:bg-slate-200/45 dark:hover:bg-slate-800/50'
              }`}
            >
              <Folder className="w-3.5 h-3.5 text-sky-500 shrink-0" />
              <span className="truncate">{folder.name}</span>
            </button>
          ))}

          <div className="my-1.5 border-t border-slate-200 dark:border-slate-800" />

          <button
            type="button"
            onClick={() => setNavMode('trash')}
            className={`px-2.5 py-2 rounded-lg flex items-center justify-between gap-2 cursor-pointer text-start ${
              inTrash
                ? 'bg-rose-50 dark:bg-rose-950/40 font-semibold text-rose-600 dark:text-rose-400'
                : 'text-slate-600 dark:text-slate-400 hover:bg-slate-200/45 dark:hover:bg-slate-800/50'
            }`}
          >
            <span className="flex items-center gap-2 min-w-0">
              <Trash2 className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">{s.trash}</span>
            </span>
            {trashedCount > 0 && <span className="font-mono-tabular text-[10px]">{trashedCount}</span>}
          </button>
        </aside>

        {/* Main Listing */}
        <div className="flex-1 overflow-y-auto os-scroll p-3 sm:p-4" onScroll={handleScroll}>
          {shownItems.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center py-12">
              {inTrash ? (
                <Trash2 className="w-10 h-10 text-slate-300 dark:text-slate-600 mb-3" />
              ) : (
                <Folder className="w-10 h-10 text-slate-300 dark:text-slate-600 mb-3" />
              )}
              <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
                {inTrash ? s.trash : inRecent ? s.noRecent : s.emptyFolder}
              </p>
              {!inRecent && (
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                  {inTrash ? s.emptyTrashHint : s.emptyFolderHint}
                </p>
              )}
            </div>
          ) : viewMode === 'list' ? (
            <table className="w-full text-sm border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400">
                  <th className="py-2 px-2 text-start font-medium">{s.name}</th>
                  <th className="py-2 px-2 text-start font-medium hidden sm:table-cell">{s.type}</th>
                  <th className="py-2 px-2 text-start font-medium hidden lg:table-cell">{s.size}</th>
                  <th className="py-2 px-2 text-start font-medium hidden sm:table-cell">
                    {s.updated}
                  </th>
                  <th className="py-2 px-2 w-40"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
                {shownItems.map((item) => (
                  <tr
                    key={item.id}
                    draggable={!inTrash}
                    onDragStart={() => setDraggedNodeId(item.id)}
                    onDragOver={
                      item.type === 'folder' && !inTrash ? (e) => e.preventDefault() : undefined
                    }
                    onDrop={
                      item.type === 'folder' && !inTrash
                        ? (e) => handleDropOnFolder(e, item.id)
                        : undefined
                    }
                    onDoubleClick={() => handleOpenItem(item)}
                    className="group hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors"
                  >
                    <td className="py-2 px-2">
                      {renamingId === item.id ? (
                        <form onSubmit={(e) => handleRenameSubmit(e, item.id)}>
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
                    <td className="py-2 px-2 text-xs text-slate-500 dark:text-slate-400 hidden sm:table-cell">
                      {item.type === 'folder' ? s.folder : s.textFile}
                    </td>
                    <td className="py-2 px-2 text-xs text-slate-500 dark:text-slate-400 font-mono-tabular hidden lg:table-cell">
                      {item.type === 'file' ? formatBytes(item.content) : '—'}
                    </td>
                    <td className="py-2 px-2 text-xs text-slate-500 dark:text-slate-400 tabular-nums hidden sm:table-cell">
                      {formatDate(item.updatedAt)}
                    </td>
                    <td className="py-2 px-2">
                      <div className="flex items-center justify-end gap-0.5 opacity-75 group-hover:opacity-100">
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
                              <>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setClipboardNode({ id: item.id, mode: 'copy' });
                                    if (item.content) copyTextToClipboard(item.content);
                                    pushNotification(s.copy, item.name, 'info');
                                  }}
                                  title={s.copy}
                                  className="p-1.5 rounded-md text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200 dark:hover:bg-slate-700 cursor-pointer"
                                >
                                  <Copy className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleDownload(item)}
                                  title={s.downloadFile}
                                  className="p-1.5 rounded-md text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200 dark:hover:bg-slate-700 cursor-pointer"
                                >
                                  <Download className="w-3.5 h-3.5" />
                                </button>
                              </>
                            )}
                            <button
                              type="button"
                              onClick={() => {
                                setClipboardNode({ id: item.id, mode: 'cut' });
                                pushNotification(s.cut, item.name, 'info');
                              }}
                              title={s.cut}
                              className="p-1.5 rounded-md text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200 dark:hover:bg-slate-700 cursor-pointer"
                            >
                              <Scissors className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setPropsNode(item)}
                              title={s.properties}
                              className="p-1.5 rounded-md text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200 dark:hover:bg-slate-700 cursor-pointer"
                            >
                              <Info className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setRenamingId(item.id);
                                setRenameValue(item.name);
                              }}
                              title={s.rename}
                              className="p-1.5 rounded-md text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200 dark:hover:bg-slate-700 cursor-pointer"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => moveFileToTrash(item.id)}
                              title={s.moveToTrash}
                              className="p-1.5 rounded-md text-slate-500 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/50 cursor-pointer"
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
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
              {shownItems.map((item) => (
                <div
                  key={item.id}
                  draggable={!inTrash}
                  onDragStart={() => setDraggedNodeId(item.id)}
                  onDragOver={
                    item.type === 'folder' && !inTrash ? (e) => e.preventDefault() : undefined
                  }
                  onDrop={
                    item.type === 'folder' && !inTrash
                      ? (e) => handleDropOnFolder(e, item.id)
                      : undefined
                  }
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
                      <>
                        {item.type === 'file' && (
                          <button
                            type="button"
                            onClick={() => duplicateFileNode(item.id)}
                            title={s.copy}
                            className="p-1 rounded-md text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200 dark:hover:bg-slate-700 cursor-pointer"
                          >
                            <Copy className="w-3.5 h-3.5" />
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => moveFileToTrash(item.id)}
                          title={s.moveToTrash}
                          className="p-1 rounded-md text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/50 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Properties Modal */}
      {propsNode && (
        <div
          onClick={() => setPropsNode(null)}
          className="absolute inset-0 z-40 bg-slate-950/35 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-xs rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 shadow-2xl overflow-hidden text-xs"
          >
            <div className="px-4 py-2.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between font-semibold">
              <span>{s.properties}</span>
              <button
                type="button"
                onClick={() => setPropsNode(null)}
                className="p-1 rounded hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
            <div className="p-4 space-y-2.5">
              <div className="flex items-center gap-2 font-medium text-sm">
                {propsNode.type === 'folder' ? (
                  <Folder className="w-5 h-5 text-sky-500 shrink-0" />
                ) : (
                  <FileText className="w-5 h-5 text-amber-500 shrink-0" />
                )}
                <span className="truncate">{propsNode.name}</span>
              </div>
              <div className="grid grid-cols-2 gap-y-1.5 pt-2 border-t border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300">
                <span className="text-slate-400">{s.type}</span>
                <span>{propsNode.type === 'folder' ? s.folder : s.textFile}</span>
                {propsNode.type === 'file' && (
                  <>
                    <span className="text-slate-400">{s.size}</span>
                    <span className="font-mono-tabular">{formatBytes(propsNode.content)}</span>
                  </>
                )}
                <span className="text-slate-400">{s.updated}</span>
                <span className="font-mono-tabular">{formatDate(propsNode.updatedAt)}</span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Drop Overlay */}
      {isDraggingExternal && (
        <div className="absolute inset-0 z-30 bg-blue-600/15 backdrop-blur-xs border-2 border-dashed border-blue-500 flex items-center justify-center pointer-events-none">
          <div className="px-5 py-3 rounded-xl bg-white dark:bg-slate-900 shadow-xl text-sm font-semibold text-blue-600 dark:text-blue-400">
            {s.dropHere}
          </div>
        </div>
      )}

      {/* Footer */}
      <div className="px-4 py-1.5 border-t border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400 tabular-nums flex items-center justify-between">
        <span>
          {items.length} {s.itemsCount}
        </span>
        {clipboardNode && (
          <span className="text-[11px] text-blue-600 dark:text-blue-400">
            {clipboardNode.mode === 'cut' ? s.cut : s.copy}
          </span>
        )}
      </div>
    </div>
  );
};
