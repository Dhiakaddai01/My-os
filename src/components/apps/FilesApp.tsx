import React, { useMemo, useRef, useState } from 'react';
import {
  Archive,
  ChevronLeft,
  ChevronRight,
  Clock,
  ClipboardPaste,
  Copy,
  Download,
  Eye,
  FilePlus,
  FileText,
  Folder,
  FolderKanban,
  FolderPlus,
  Home,
  Images,
  Info,
  LayoutGrid,
  List,
  Pencil,
  Plus,
  Redo2,
  RotateCcw,
  Scissors,
  Search,
  Star,
  Tag,
  Trash2,
  Undo2,
  Upload,
  X,
} from 'lucide-react';
import { FileNode } from '../../types';
import { useOS } from '../../context/OSContext';
import { FileTagColor, useWin11 } from '../../context/Win11Context';
import { deterministicInode, kernel } from '../../engine/kernel';
import { useStrings } from '../../i18n';

interface FilesAppProps {
  windowId: string;
  initialFolderId?: string | null;
}

type NavMode = 'folder' | 'recent' | 'trash';
type SortKey = 'name' | 'updated' | 'type' | 'size';
type ViewMode = 'list' | 'grid' | 'gallery';

interface ExplorerTab {
  id: string;
  navMode: NavMode;
  folderId: string | null;
}

const TAG_COLORS: Array<{ id: FileTagColor; dot: string; ar: string; en: string }> = [
  { id: 'red', dot: 'bg-rose-500', ar: 'أحمر', en: 'Red' },
  { id: 'orange', dot: 'bg-orange-500', ar: 'برتقالي', en: 'Orange' },
  { id: 'green', dot: 'bg-emerald-500', ar: 'أخضر', en: 'Green' },
  { id: 'blue', dot: 'bg-sky-500', ar: 'أزرق', en: 'Blue' },
  { id: 'purple', dot: 'bg-violet-500', ar: 'بنفسجي', en: 'Purple' },
];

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
    addTask,
    addEvent,
    undo,
    redo,
    canUndo,
    canRedo,
    pushNotification,
  } = useOS();
  const win11 = useWin11();
  const s = useStrings(settings.language);
  const isAr = settings.language === 'ar';
  const isRtl = isAr;

  // Multi-Tab state (#11)
  const [tabs, setTabs] = useState<ExplorerTab[]>([
    { id: 'tab-1', navMode: 'folder', folderId: initialFolderId },
  ]);
  const [activeTabId, setActiveTabId] = useState('tab-1');
  const currentTab = tabs.find((t) => t.id === activeTabId) || tabs[0];
  const navMode = currentTab.navMode;
  const currentFolderId = currentTab.folderId;

  const setTabLocation = (nextMode: NavMode, nextFolderId: string | null) => {
    setTabs((prev) =>
      prev.map((t) =>
        t.id === currentTab.id ? { ...t, navMode: nextMode, folderId: nextFolderId } : t
      )
    );
  };

  const addTab = () => {
    const id = `tab-${Date.now().toString(36)}`;
    setTabs((prev) => [...prev, { id, navMode: 'folder', folderId: null }]);
    setActiveTabId(id);
  };

  const closeTab = (id: string) => {
    if (tabs.length <= 1) return;
    const next = tabs.filter((t) => t.id !== id);
    setTabs(next);
    if (activeTabId === id) setActiveTabId(next[next.length - 1].id);
  };

  const [viewMode, setViewMode] = useState<ViewMode>('list');
  const [sortBy, setSortBy] = useState<SortKey>('name');
  const [groupByType, setGroupByType] = useState(false);
  const [tagFilter, setTagFilter] = useState<FileTagColor | 'all'>('all');
  const [search, setSearch] = useState('');
  const [creatingType, setCreatingType] = useState<'folder' | 'file' | null>(null);
  const [newName, setNewName] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameValue, setRenameValue] = useState('');
  const [isDraggingExternal, setIsDraggingExternal] = useState(false);
  const [draggedNodeId, setDraggedNodeId] = useState<string | null>(null);
  const [visibleLimit, setVisibleLimit] = useState(VIRTUAL_PAGE_SIZE);
  const [clipboardNode, setClipboardNode] = useState<{ id: string; mode: 'copy' | 'cut' } | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [showSidePane, setShowSidePane] = useState<'none' | 'preview' | 'details'>('none');
  const [batchSelectedIds, setBatchSelectedIds] = useState<string[]>([]);
  const [batchPrefix, setBatchPrefix] = useState('item-');
  const [ctxMenu, setCtxMenu] = useState<{ x: number; y: number; node: FileNode } | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const archiveInputRef = useRef<HTMLInputElement>(null);

  const inTrash = navMode === 'trash';
  const inRecent = navMode === 'recent';

  const breadcrumbs = useMemo(() => getFolderPath(currentFolderId), [getFolderPath, currentFolderId]);
  const trashedCount = useMemo(() => files.filter((f) => Boolean(f.trashedAt)).length, [files]);
  const rootFolders = useMemo(
    () =>
      files
        .filter((f) => !f.trashedAt && f.type === 'folder' && f.parentId === null)
        .sort((a, b) => a.name.localeCompare(b.name, settings.language)),
    [files, settings.language]
  );

  const favoriteFolders = useMemo(
    () =>
      win11.favoriteFolderIds
        .map((id) => files.find((f) => f.id === id && f.type === 'folder' && !f.trashedAt))
        .filter((f): f is FileNode => Boolean(f)),
    [files, win11.favoriteFolderIds]
  );

  const selectedNode = useMemo(
    () => (selectedId ? files.find((f) => f.id === selectedId) ?? null : null),
    [files, selectedId]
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
      .filter((f) => tagFilter === 'all' || (win11.fileTags[f.id] || []).includes(tagFilter))
      .sort((a, b) => {
        if (groupByType && a.type !== b.type) {
          return a.type === 'folder' ? -1 : 1;
        }
        if (sortBy === 'updated') return b.updatedAt.localeCompare(a.updatedAt);
        if (sortBy === 'size') return (b.content?.length ?? 0) - (a.content?.length ?? 0);
        if (sortBy === 'type') {
          const extA = a.name.split('.').pop() || '';
          const extB = b.name.split('.').pop() || '';
          return extA.localeCompare(extB) || a.name.localeCompare(b.name, settings.language);
        }
        if (a.type !== b.type) return a.type === 'folder' ? -1 : 1;
        return a.name.localeCompare(b.name, settings.language);
      });
  }, [
    files,
    inTrash,
    inRecent,
    recentFileIds,
    currentFolderId,
    search,
    sortBy,
    groupByType,
    tagFilter,
    win11.fileTags,
    settings.language,
  ]);

  const shownItems = items.slice(0, visibleLimit);

  const handleOpenItem = (node: FileNode) => {
    setSelectedId(node.id);
    if (inTrash) return;
    if (node.type === 'folder') {
      setTabLocation('folder', node.id);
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
    const finalName = creatingType === 'file' && !trimmed.includes('.') ? `${trimmed}.txt` : trimmed;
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
    if (!res.ok && res.error) pushNotification(res.error, undefined, 'warning');
    setRenamingId(null);
    setRenameValue('');
  };

  const handleBatchRename = () => {
    const targets = batchSelectedIds.filter((id) => files.some((f) => f.id === id && !f.trashedAt));
    if (targets.length === 0) return;
    const prefix = batchPrefix.trim() || 'file-';
    targets.forEach((id, idx) => {
      const f = files.find((n) => n.id === id);
      if (!f) return;
      const dot = f.name.lastIndexOf('.');
      const ext = f.type === 'file' && dot > 0 ? f.name.slice(dot) : '';
      updateFileNode(id, { name: `${prefix}${idx + 1}${ext}` });
    });
    pushNotification(
      isAr ? 'تمت إعادة التسمية الجماعية' : 'Batch rename complete',
      `${targets.length}`,
      'success'
    );
    setBatchSelectedIds([]);
  };

  const handleExportArchive = () => {
    const targets =
      batchSelectedIds.length > 0
        ? files.filter((f) => batchSelectedIds.includes(f.id) && !f.trashedAt)
        : items.filter((f) => !f.trashedAt);
    const payload = {
      format: 'myos-archive',
      version: 1,
      exportedAt: new Date().toISOString(),
      items: targets.map((t) => ({ name: t.name, type: t.type, content: t.content ?? '' })),
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `myos-archive-${new Date().toISOString().slice(0, 10)}.tar.json`;
    a.click();
    URL.revokeObjectURL(url);
    pushNotification(isAr ? 'تم إنشاء الأرشيف' : 'Archive exported', `${targets.length} items`, 'success');
  };

  const handleImportArchive = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const parsed = JSON.parse(await file.text()) as {
        format?: string;
        items?: Array<{ name: string; type: 'file' | 'folder'; content?: string }>;
      };
      if (parsed.format !== 'myos-archive' || !Array.isArray(parsed.items)) {
        pushNotification(isAr ? 'تنسيق أرشيف غير صالح' : 'Invalid archive format', undefined, 'error');
        return;
      }
      let added = 0;
      for (const it of parsed.items.slice(0, 50)) {
        const res = createFileNode(it.name, it.type === 'folder' ? 'folder' : 'file', currentFolderId, it.content ?? '');
        if (res.node) added++;
      }
      pushNotification(isAr ? 'تم استخراج الأرشيف' : 'Archive extracted', `${added} items`, 'success');
    } catch {
      pushNotification(isAr ? 'تعذر فك الأرشيف' : 'Failed to extract archive', undefined, 'error');
    }
  };

  const handleCreateProjectTemplate = () => {
    const folderName = isAr ? `مشروع-${Date.now().toString(36).slice(-3)}` : `Project-${Date.now().toString(36).slice(-3)}`;
    const fRes = createFileNode(folderName, 'folder', currentFolderId);
    if (fRes.node) {
      createFileNode(
        'README.md',
        'file',
        fRes.node.id,
        `# ${folderName}\n\n${isAr ? 'تم إنشاؤه من قوالب المشاريع في My-os.' : 'Created from My-os project templates.'}\n\n- [ ] ${isAr ? 'تحديد الأهداف' : 'Define goals'}\n- [ ] ${isAr ? 'إنجاز النسخة الأولى' : 'Build first milestone'}\n`
      );
      addTask(`${folderName}: ${isAr ? 'مراجعة الخطة' : 'Review project plan'}`, 'high', new Date().toISOString().slice(0, 10));
      addEvent(`${folderName} Kickoff`, new Date().toISOString().slice(0, 10), '10:00', 'Auto-created template');
      setTabLocation('folder', fRes.node.id);
      pushNotification(isAr ? 'تم إنشاء قالب المشروع' : 'Project template created', folderName, 'success');
    }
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
      if (!res.ok && res.error) pushNotification(res.error, undefined, 'warning');
      else setClipboardNode(null);
    } else if (target.type === 'file') {
      createFileNode(`copy-${target.name}`, 'file', currentFolderId, target.content ?? '');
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

  const formatDate = (iso: string) =>
    new Date(iso).toLocaleDateString(isAr ? 'ar-SA-u-nu-latn' : 'en-US', {
      month: 'short',
      day: 'numeric',
    });

  const formatBytes = (text = '') => {
    const bytes = new TextEncoder().encode(text).length;
    return bytes >= 1024 ? `${(bytes / 1024).toFixed(1)} KB` : `${bytes} B`;
  };

  const toggleBatch = (id: string) => {
    setBatchSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const getTabTitle = (t: ExplorerTab) => {
    if (t.navMode === 'trash') return s.trash;
    if (t.navMode === 'recent') return s.recent;
    if (!t.folderId) return s.home;
    return files.find((f) => f.id === t.folderId)?.name || s.home;
  };

  const SepIcon = isRtl ? ChevronLeft : ChevronRight;

  return (
    <div
      className="relative flex flex-col h-full"
      onClick={() => setCtxMenu(null)}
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
      <input
        ref={archiveInputRef}
        type="file"
        accept=".json,.tar.json,application/json"
        className="hidden"
        onChange={handleImportArchive}
      />

      {/* Multi-Tab Strip (#11) */}
      <div className="px-2 pt-1.5 bg-slate-100/90 dark:bg-slate-950/75 border-b border-slate-200 dark:border-slate-800 flex items-center gap-1 overflow-x-auto">
        {tabs.map((tab) => {
          const active = tab.id === currentTab.id;
          return (
            <div
              key={tab.id}
              onClick={() => setActiveTabId(tab.id)}
              className={`flex items-center gap-2 px-3 py-1 rounded-t-lg text-xs cursor-pointer max-w-[160px] shrink-0 ${
                active
                  ? 'bg-white dark:bg-slate-900 font-semibold border border-b-0 border-slate-200 dark:border-slate-800'
                  : 'text-slate-600 dark:text-slate-400 hover:bg-slate-200/70 dark:hover:bg-slate-800/70'
              }`}
            >
              <Folder className="w-3.5 h-3.5 text-sky-500 shrink-0" />
              <span className="truncate">{getTabTitle(tab)}</span>
              {tabs.length > 1 && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    closeTab(tab.id);
                  }}
                  className="p-0.5 rounded hover:bg-slate-200 dark:hover:bg-slate-700 cursor-pointer"
                >
                  <X className="w-3 h-3" />
                </button>
              )}
            </div>
          );
        })}
        <button
          type="button"
          onClick={addTab}
          title={isAr ? 'تبويب جديد' : 'New Tab'}
          className="mb-1 ms-1 w-6 h-6 rounded-md flex items-center justify-center hover:bg-slate-200 dark:hover:bg-slate-800 cursor-pointer shrink-0"
        >
          <Plus className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Command Toolbar */}
      <div className="px-3 py-2 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 bg-slate-50/75 dark:bg-slate-900/60">
        <div className="flex items-center gap-1 min-w-0 text-xs">
          <button
            type="button"
            onClick={() => setTabLocation('folder', null)}
            className={`px-2 py-1 rounded-md hover:bg-slate-200/70 dark:hover:bg-slate-800 cursor-pointer ${
              navMode === 'folder' && currentFolderId === null ? 'font-semibold' : 'text-slate-500'
            }`}
          >
            {s.home}
          </button>
          {navMode === 'folder' &&
            breadcrumbs.map((folder) => (
              <React.Fragment key={folder.id}>
                <SepIcon className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                <button
                  type="button"
                  onClick={() => setTabLocation('folder', folder.id)}
                  className="px-2 py-1 rounded-md hover:bg-slate-200/70 dark:hover:bg-slate-800 truncate max-w-[110px] cursor-pointer"
                >
                  {folder.name}
                </button>
              </React.Fragment>
            ))}
        </div>

        <div className="flex items-center gap-1 shrink-0 flex-wrap">
          <button type="button" onClick={() => undo()} disabled={!canUndo} className="h-7 w-7 rounded-lg flex items-center justify-center border border-slate-200 dark:border-slate-700 disabled:opacity-35 cursor-pointer">
            <Undo2 className="w-3.5 h-3.5" />
          </button>
          <button type="button" onClick={() => redo()} disabled={!canRedo} className="h-7 w-7 rounded-lg flex items-center justify-center border border-slate-200 dark:border-slate-700 disabled:opacity-35 cursor-pointer">
            <Redo2 className="w-3.5 h-3.5" />
          </button>

          {clipboardNode && navMode === 'folder' && (
            <button type="button" onClick={handlePaste} className="h-7 px-2 rounded-lg text-[11px] bg-blue-500/15 text-blue-600 dark:text-blue-300 flex items-center gap-1 cursor-pointer">
              <ClipboardPaste className="w-3 h-3" />
              <span>{s.paste}</span>
            </button>
          )}

          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as SortKey)}
            className="h-7 px-1.5 rounded-lg text-[11px] bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 cursor-pointer"
          >
            <option value="name">{s.name}</option>
            <option value="updated">{s.updated}</option>
            <option value="type">{s.type}</option>
            <option value="size">{s.size}</option>
          </select>

          <button
            type="button"
            onClick={() => setGroupByType((p) => !p)}
            title={isAr ? 'تجميع حسب النوع' : 'Group by Type'}
            className={`h-7 px-2 rounded-lg text-[10px] font-medium border cursor-pointer ${
              groupByType
                ? 'bg-sky-500/15 border-sky-500/35 text-sky-700 dark:text-sky-300'
                : 'border-slate-200 dark:border-slate-700'
            }`}
          >
            {isAr ? 'تجميع' : 'Group'}
          </button>

          <div className="relative">
            <Search className="w-3 h-3 text-slate-400 absolute top-1/2 -translate-y-1/2 start-2 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={s.searchFiles}
              className="h-7 w-24 sm:w-32 ps-7 pe-2 rounded-lg text-[11px] bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 outline-none"
            />
          </div>

          {!inTrash && navMode === 'folder' && (
            <>
              <button type="button" onClick={handleCreateProjectTemplate} title={isAr ? 'قالب مشروع جاهز (#29)' : 'Project Template'} className="h-7 w-7 rounded-lg flex items-center justify-center bg-indigo-500/12 text-indigo-600 dark:text-indigo-300 cursor-pointer">
                <FolderKanban className="w-3.5 h-3.5" />
              </button>
              <button type="button" onClick={handleExportArchive} title={isAr ? 'ضغط أرشيف .tar.json' : 'Export Archive'} className="h-7 w-7 rounded-lg flex items-center justify-center border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer">
                <Archive className="w-3.5 h-3.5" />
              </button>
              <button type="button" onClick={() => archiveInputRef.current?.click()} title={isAr ? 'فك أرشيف .tar.json' : 'Extract Archive'} className="h-7 w-7 rounded-lg flex items-center justify-center border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer">
                <Upload className="w-3.5 h-3.5" />
              </button>
              <button type="button" onClick={() => { setCreatingType('folder'); setNewName(''); setFormError(null); }} title={s.newFolder} className="h-7 w-7 rounded-lg flex items-center justify-center border border-slate-200 dark:border-slate-700 cursor-pointer">
                <FolderPlus className="w-3.5 h-3.5" />
              </button>
              <button type="button" onClick={() => { setCreatingType('file'); setNewName(''); setFormError(null); }} title={s.newFile} className="h-7 w-7 rounded-lg flex items-center justify-center text-white cursor-pointer" style={{ backgroundColor: 'var(--os-accent)' }}>
                <FilePlus className="w-3.5 h-3.5" />
              </button>
            </>
          )}

          {inTrash && trashedCount > 0 && (
            <button type="button" onClick={emptyTrash} className="h-7 px-2.5 rounded-lg text-[11px] bg-rose-600 text-white cursor-pointer">
              {s.emptyTrash}
            </button>
          )}

          {/* View Mode Switcher: List / Grid / Gallery (#19) */}
          <div className="flex items-center p-0.5 rounded-lg bg-slate-200/70 dark:bg-slate-800">
            <button type="button" onClick={() => setViewMode('list')} className={`p-1 rounded cursor-pointer ${viewMode === 'list' ? 'bg-white dark:bg-slate-700' : 'text-slate-500'}`}>
              <List className="w-3.5 h-3.5" />
            </button>
            <button type="button" onClick={() => setViewMode('grid')} className={`p-1 rounded cursor-pointer ${viewMode === 'grid' ? 'bg-white dark:bg-slate-700' : 'text-slate-500'}`}>
              <LayoutGrid className="w-3.5 h-3.5" />
            </button>
            <button type="button" onClick={() => setViewMode('gallery')} title={isAr ? 'معرض' : 'Gallery'} className={`p-1 rounded cursor-pointer ${viewMode === 'gallery' ? 'bg-white dark:bg-slate-700' : 'text-slate-500'}`}>
              <Images className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Preview / Details Pane Toggle (#12, #13) */}
          <button
            type="button"
            onClick={() => setShowSidePane((p) => (p === 'preview' ? 'none' : 'preview'))}
            title={isAr ? 'لوحة المعاينة' : 'Preview Pane'}
            className={`h-7 w-7 rounded-lg flex items-center justify-center border cursor-pointer ${
              showSidePane === 'preview' ? 'bg-sky-500/15 border-sky-500/35 text-sky-600' : 'border-slate-200 dark:border-slate-700'
            }`}
          >
            <Eye className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setShowSidePane((p) => (p === 'details' ? 'none' : 'details'))}
            title={isAr ? 'لوحة التفاصيل' : 'Details Pane'}
            className={`h-7 w-7 rounded-lg flex items-center justify-center border cursor-pointer ${
              showSidePane === 'details' ? 'bg-indigo-500/15 border-indigo-500/35 text-indigo-600' : 'border-slate-200 dark:border-slate-700'
            }`}
          >
            <Info className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Inline Create Bar */}
      {creatingType && navMode === 'folder' && (
        <form onSubmit={handleCreateSubmit} className="px-4 py-2 bg-slate-100/90 dark:bg-slate-800/80 border-b border-slate-200 dark:border-slate-700 flex items-center gap-2 text-xs">
          <input
            type="text"
            autoFocus
            value={newName}
            onChange={(e) => { setNewName(e.target.value); setFormError(null); }}
            placeholder={creatingType === 'folder' ? s.newFolder : s.noteTitlePlaceholder}
            className="flex-1 h-7 px-2.5 rounded-md bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-600 outline-none"
          />
          <button type="submit" className="h-7 px-3 rounded-md text-white cursor-pointer" style={{ backgroundColor: 'var(--os-accent)' }}>
            {s.create}
          </button>
          <button type="button" onClick={() => setCreatingType(null)} className="h-7 px-2 cursor-pointer">
            {s.cancel}
          </button>
          {formError && <span className="text-rose-500">{formError}</span>}
        </form>
      )}

      {/* Batch Rename Bar (#16) */}
      {batchSelectedIds.length > 0 && (
        <div className="px-4 py-1.5 bg-indigo-500/10 border-b border-indigo-500/20 flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="font-semibold text-indigo-700 dark:text-indigo-300">
            {batchSelectedIds.length} {isAr ? 'عنصر محدد' : 'selected'}
          </span>
          <div className="flex items-center gap-1.5">
            <input
              type="text"
              value={batchPrefix}
              onChange={(e) => setBatchPrefix(e.target.value)}
              placeholder="prefix-"
              className="h-6 w-28 px-2 rounded bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-[11px]"
            />
            <button type="button" onClick={handleBatchRename} className="h-6 px-2.5 rounded bg-indigo-600 text-white text-[11px] font-medium cursor-pointer">
              {isAr ? 'إعادة تسمية جماعية' : 'Batch Rename'}
            </button>
            <button type="button" onClick={() => setBatchSelectedIds([])} className="h-6 px-2 text-[11px] text-slate-600 dark:text-slate-300 cursor-pointer">
              {isAr ? 'إلغاء' : 'Clear'}
            </button>
          </div>
        </div>
      )}

      {/* Body: Sidebar + Main Area + Optional Preview/Details Pane */}
      <div className="flex-1 flex overflow-hidden">
        {/* Sidebar: Quick Access / Favorites / Tags / Folders / Trash */}
        <aside className="hidden md:flex w-44 shrink-0 flex-col border-e border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/40 p-2 space-y-0.5 overflow-y-auto os-scroll text-xs">
          <button type="button" onClick={() => setTabLocation('folder', null)} className={`px-2.5 py-1.5 rounded-lg flex items-center gap-2 cursor-pointer ${navMode === 'folder' && currentFolderId === null ? 'bg-slate-200/80 dark:bg-slate-800 font-semibold' : 'text-slate-600 dark:text-slate-400'}`}>
            <Home className="w-3.5 h-3.5 text-sky-500" />
            <span className="truncate">{s.home}</span>
          </button>
          <button type="button" onClick={() => setTabLocation('recent', null)} className={`px-2.5 py-1.5 rounded-lg flex items-center gap-2 cursor-pointer ${inRecent ? 'bg-slate-200/80 dark:bg-slate-800 font-semibold' : 'text-slate-600 dark:text-slate-400'}`}>
            <Clock className="w-3.5 h-3.5 text-indigo-500" />
            <span className="truncate">{s.recent}</span>
          </button>

          {/* Favorites (#14) */}
          {favoriteFolders.length > 0 && (
            <>
              <div className="pt-2 pb-0.5 px-2 text-[10px] font-semibold uppercase text-slate-400">
                {isAr ? 'المفضلة' : 'Favorites'}
              </div>
              {favoriteFolders.map((folder) => (
                <button
                  key={`fav-${folder.id}`}
                  type="button"
                  onClick={() => setTabLocation('folder', folder.id)}
                  className="px-2.5 py-1.5 rounded-lg flex items-center gap-2 text-slate-700 dark:text-slate-300 hover:bg-slate-200/50 dark:hover:bg-slate-800/50 cursor-pointer"
                >
                  <Star className="w-3 h-3 text-amber-500 fill-amber-500 shrink-0" />
                  <span className="truncate">{folder.name}</span>
                </button>
              ))}
            </>
          )}

          {/* Root Folders */}
          {rootFolders.length > 0 && <div className="my-1 border-t border-slate-200 dark:border-slate-800" />}
          {rootFolders.map((folder) => (
            <button
              key={folder.id}
              type="button"
              onClick={() => setTabLocation('folder', folder.id)}
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => handleDropOnFolder(e, folder.id)}
              className={`px-2.5 py-1.5 rounded-lg flex items-center gap-2 cursor-pointer ${
                navMode === 'folder' && currentFolderId === folder.id ? 'bg-slate-200/80 dark:bg-slate-800 font-semibold' : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              <Folder className="w-3.5 h-3.5 text-sky-500 shrink-0" />
              <span className="truncate">{folder.name}</span>
            </button>
          ))}

          {/* Tags Filter (#17) */}
          <div className="my-1 border-t border-slate-200 dark:border-slate-800" />
          <div className="px-2 py-1 flex items-center gap-1 flex-wrap">
            <button
              type="button"
              onClick={() => setTagFilter('all')}
              className={`px-1.5 py-0.5 rounded text-[9px] font-semibold cursor-pointer ${
                tagFilter === 'all' ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900' : 'text-slate-500'
              }`}
            >
              {isAr ? 'الكل' : 'All'}
            </button>
            {TAG_COLORS.map((tc) => (
              <button
                key={tc.id}
                type="button"
                onClick={() => setTagFilter(tagFilter === tc.id ? 'all' : tc.id)}
                title={isAr ? tc.ar : tc.en}
                className={`w-3.5 h-3.5 rounded-full ${tc.dot} cursor-pointer ${tagFilter === tc.id ? 'ring-2 ring-offset-1 ring-slate-500' : 'opacity-70 hover:opacity-100'}`}
              />
            ))}
          </div>

          <div className="my-1 border-t border-slate-200 dark:border-slate-800" />
          <button type="button" onClick={() => setTabLocation('trash', null)} className={`px-2.5 py-1.5 rounded-lg flex items-center justify-between cursor-pointer ${inTrash ? 'bg-rose-50 dark:bg-rose-950/40 text-rose-600 font-semibold' : 'text-slate-600 dark:text-slate-400'}`}>
            <span className="flex items-center gap-2">
              <Trash2 className="w-3.5 h-3.5" />
              <span>{s.trash}</span>
            </span>
            {trashedCount > 0 && <span className="text-[10px] font-mono">{trashedCount}</span>}
          </button>
        </aside>

        {/* Main Listing */}
        <div
          className="flex-1 overflow-y-auto os-scroll p-3"
          onScroll={(e) => {
            const el = e.currentTarget;
            if (visibleLimit < items.length && el.scrollTop + el.clientHeight >= el.scrollHeight - 120) {
              setVisibleLimit((p) => p + VIRTUAL_PAGE_SIZE);
            }
          }}
        >
          {shownItems.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center py-12 text-slate-400 text-sm">
              <Folder className="w-10 h-10 mb-2 opacity-40" />
              <span>{inTrash ? s.trash : s.emptyFolder}</span>
            </div>
          ) : viewMode === 'list' ? (
            <table className="w-full text-xs border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500">
                  <th className="w-7 py-2 px-1"></th>
                  <th className="py-2 px-2 text-start font-medium">{s.name}</th>
                  <th className="py-2 px-2 text-start font-medium hidden sm:table-cell">{isAr ? 'الوسوم' : 'Tags'}</th>
                  <th className="py-2 px-2 text-start font-medium hidden lg:table-cell">{s.size}</th>
                  <th className="py-2 px-2 text-start font-medium hidden sm:table-cell">{s.updated}</th>
                  <th className="py-2 px-2 w-28"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
                {shownItems.map((item) => {
                  const tags = win11.fileTags[item.id] || [];
                  const isFav = win11.favoriteFolderIds.includes(item.id);
                  return (
                    <tr
                      key={item.id}
                      draggable={!inTrash}
                      onDragStart={() => setDraggedNodeId(item.id)}
                      onDragOver={item.type === 'folder' && !inTrash ? (e) => e.preventDefault() : undefined}
                      onDrop={item.type === 'folder' && !inTrash ? (e) => handleDropOnFolder(e, item.id) : undefined}
                      onClick={() => setSelectedId(item.id)}
                      onDoubleClick={() => handleOpenItem(item)}
                      onContextMenu={(e) => {
                        e.preventDefault();
                        setSelectedId(item.id);
                        setCtxMenu({ x: Math.min(e.clientX, window.innerWidth - 200), y: Math.min(e.clientY, window.innerHeight - 260), node: item });
                      }}
                      className={`group cursor-pointer ${selectedId === item.id ? 'bg-sky-500/10' : 'hover:bg-slate-50 dark:hover:bg-slate-800/50'}`}
                    >
                      <td className="py-2 px-1">
                        {!inTrash && (
                          <input
                            type="checkbox"
                            checked={batchSelectedIds.includes(item.id)}
                            onChange={() => toggleBatch(item.id)}
                            onClick={(e) => e.stopPropagation()}
                            className="cursor-pointer"
                          />
                        )}
                      </td>
                      <td className="py-2 px-2">
                        {renamingId === item.id ? (
                          <form onSubmit={(e) => handleRenameSubmit(e, item.id)}>
                            <input
                              type="text"
                              autoFocus
                              value={renameValue}
                              onChange={(e) => setRenameValue(e.target.value)}
                              onBlur={() => setRenamingId(null)}
                              className="h-6 px-2 rounded bg-white dark:bg-slate-900 border border-blue-500 outline-none"
                            />
                          </form>
                        ) : (
                          <div className="flex items-center gap-2 min-w-0">
                            {item.type === 'folder' ? (
                              <Folder className="w-4 h-4 text-sky-500 shrink-0" />
                            ) : (
                              <FileText className="w-4 h-4 text-amber-500 shrink-0" />
                            )}
                            <span className="truncate font-medium">{item.name}</span>
                            {isFav && <Star className="w-3 h-3 text-amber-500 fill-amber-500 shrink-0" />}
                          </div>
                        )}
                      </td>
                      <td className="py-2 px-2 hidden sm:table-cell">
                        <div className="flex items-center gap-1">
                          {tags.map((t) => (
                            <span key={t} className={`w-2.5 h-2.5 rounded-full ${TAG_COLORS.find((c) => c.id === t)?.dot}`} />
                          ))}
                        </div>
                      </td>
                      <td className="py-2 px-2 font-mono-tabular text-slate-500 hidden lg:table-cell">
                        {item.type === 'file' ? formatBytes(item.content) : '—'}
                      </td>
                      <td className="py-2 px-2 text-slate-500 hidden sm:table-cell">
                        {formatDate(item.updatedAt)}
                      </td>
                      <td className="py-2 px-2 text-end">
                        <div className="flex items-center justify-end gap-0.5 opacity-70 group-hover:opacity-100">
                          {inTrash ? (
                            <>
                              <button type="button" onClick={() => restoreFromTrash(item.id)} className="p-1 rounded hover:bg-emerald-500/15 text-emerald-600 cursor-pointer"><RotateCcw className="w-3.5 h-3.5" /></button>
                              <button type="button" onClick={() => deletePermanently(item.id)} className="p-1 rounded hover:bg-rose-500/15 text-rose-600 cursor-pointer"><Trash2 className="w-3.5 h-3.5" /></button>
                            </>
                          ) : (
                            <>
                              {item.type === 'folder' && (
                                <button type="button" onClick={(e) => { e.stopPropagation(); win11.toggleFavoriteFolder(item.id); }} className="p-1 rounded hover:bg-amber-500/15 text-amber-500 cursor-pointer">
                                  <Star className={`w-3.5 h-3.5 ${isFav ? 'fill-amber-500' : ''}`} />
                                </button>
                              )}
                              <button type="button" onClick={(e) => { e.stopPropagation(); setRenamingId(item.id); setRenameValue(item.name); }} className="p-1 rounded hover:bg-slate-200 dark:hover:bg-slate-700 cursor-pointer"><Pencil className="w-3.5 h-3.5" /></button>
                              <button type="button" onClick={(e) => { e.stopPropagation(); moveFileToTrash(item.id); }} className="p-1 rounded hover:bg-rose-500/15 text-rose-500 cursor-pointer"><Trash2 className="w-3.5 h-3.5" /></button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          ) : viewMode === 'gallery' ? (
            /* Gallery Timeline Cards (#19) */
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {shownItems.map((item) => {
                const isImgData = item.content?.startsWith('data:image/');
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setSelectedId(item.id)}
                    onDoubleClick={() => handleOpenItem(item)}
                    className={`rounded-2xl border overflow-hidden text-start transition-all cursor-pointer ${
                      selectedId === item.id ? 'border-sky-500 ring-2 ring-sky-500/20' : 'border-slate-200 dark:border-slate-800'
                    }`}
                  >
                    <div className="h-28 bg-slate-100 dark:bg-slate-900 flex items-center justify-center overflow-hidden p-2">
                      {isImgData ? (
                        <img src={item.content} alt={item.name} className="w-full h-full object-cover rounded-lg" />
                      ) : item.type === 'folder' ? (
                        <Folder className="w-10 h-10 text-sky-500" />
                      ) : (
                        <pre className="text-[10px] text-slate-500 whitespace-pre-wrap line-clamp-5 w-full font-mono">
                          {(item.content || '(empty)').slice(0, 220)}
                        </pre>
                      )}
                    </div>
                    <div className="px-3 py-2 flex items-center justify-between gap-2 text-xs">
                      <span className="font-semibold truncate">{item.name}</span>
                      <span className="text-[10px] text-slate-400 shrink-0">{formatDate(item.updatedAt)}</span>
                    </div>
                  </button>
                );
              })}
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
              {shownItems.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setSelectedId(item.id)}
                  onDoubleClick={() => handleOpenItem(item)}
                  className={`p-3 rounded-xl border flex flex-col items-center text-center gap-2 cursor-pointer ${
                    selectedId === item.id ? 'border-sky-500 bg-sky-500/10' : 'border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/50'
                  }`}
                >
                  {item.type === 'folder' ? (
                    <Folder className="w-9 h-9 text-sky-500" />
                  ) : (
                    <FileText className="w-9 h-9 text-amber-500" />
                  )}
                  <span className="text-xs font-medium line-clamp-2 w-full">{item.name}</span>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Side Preview / Details Pane (#12, #13) */}
        {showSidePane !== 'none' && selectedNode && (
          <aside className="hidden lg:flex w-64 shrink-0 border-s border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/50 flex-col p-3.5 text-xs space-y-3 overflow-y-auto os-scroll">
            <div className="flex items-center justify-between">
              <span className="font-bold">
                {showSidePane === 'preview' ? (isAr ? 'معاينة سريعة' : 'Preview') : isAr ? 'التفاصيل' : 'Details'}
              </span>
              <button type="button" onClick={() => setShowSidePane('none')} className="p-1 rounded hover:bg-slate-200 dark:hover:bg-slate-800 cursor-pointer">
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
            <div className="font-semibold truncate">{selectedNode.name}</div>

            {showSidePane === 'preview' ? (
              selectedNode.type === 'folder' ? (
                <div className="text-slate-500">{isAr ? 'مجلد — انقر مرتين لفتحه.' : 'Folder — double click to open.'}</div>
              ) : selectedNode.content?.startsWith('data:image/') ? (
                <img src={selectedNode.content} alt={selectedNode.name} className="w-full rounded-xl border border-slate-200 dark:border-slate-700" />
              ) : (
                <pre className="p-2.5 rounded-xl bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-[11px] whitespace-pre-wrap break-words font-mono max-h-72 overflow-y-auto">
                  {selectedNode.content || '(empty)'}
                </pre>
              )
            ) : (
              <div className="space-y-2 text-[11px]">
                <div className="flex justify-between"><span className="text-slate-500">{s.type}</span><span>{selectedNode.type}</span></div>
                <div className="flex justify-between"><span className="text-slate-500">{s.size}</span><span className="font-mono">{formatBytes(selectedNode.content)}</span></div>
                <div className="flex justify-between"><span className="text-slate-500">Inode</span><span className="font-mono">{deterministicInode(selectedNode.id)}</span></div>
                <div className="flex justify-between"><span className="text-slate-500">POSIX Mode</span><span className="font-mono">{kernel.getNodeMeta(selectedNode).mode}</span></div>
                <div className="flex justify-between"><span className="text-slate-500">Owner</span><span className="font-mono">{kernel.getNodeMeta(selectedNode).owner}</span></div>
                <div className="pt-2 border-t border-slate-200 dark:border-slate-800 space-y-1.5">
                  <div className="text-slate-500 flex items-center gap-1"><Tag className="w-3 h-3" /> {isAr ? 'وسوم اللون' : 'Color Tags'}</div>
                  <div className="flex gap-1.5">
                    {TAG_COLORS.map((tc) => {
                      const active = (win11.fileTags[selectedNode.id] || []).includes(tc.id);
                      return (
                        <button
                          key={tc.id}
                          type="button"
                          onClick={() => win11.toggleFileTag(selectedNode.id, tc.id)}
                          className={`w-5 h-5 rounded-full ${tc.dot} cursor-pointer ${active ? 'ring-2 ring-offset-1 ring-slate-700 dark:ring-white' : 'opacity-45 hover:opacity-100'}`}
                        />
                      );
                    })}
                  </div>
                </div>
              </div>
            )}
          </aside>
        )}
      </div>

      {/* Modern Rounded Context Menu (#20) */}
      {ctxMenu && (
        <div
          style={{ left: ctxMenu.x, top: ctxMenu.y }}
          onClick={(e) => e.stopPropagation()}
          className="fixed z-[110] w-48 py-1.5 rounded-2xl ios-glass border border-white/40 dark:border-white/14 shadow-2xl text-xs text-slate-900 dark:text-slate-100"
        >
          <button type="button" onClick={() => { handleOpenItem(ctxMenu.node); setCtxMenu(null); }} className="w-full px-3 py-1.5 flex items-center gap-2 hover:bg-slate-900/10 dark:hover:bg-white/10 cursor-pointer"><Folder className="w-3.5 h-3.5" /><span>{isAr ? 'فتح' : 'Open'}</span></button>
          <button type="button" onClick={() => { setShowSidePane('preview'); setCtxMenu(null); }} className="w-full px-3 py-1.5 flex items-center gap-2 hover:bg-slate-900/10 dark:hover:bg-white/10 cursor-pointer"><Eye className="w-3.5 h-3.5" /><span>{isAr ? 'معاينة' : 'Preview'}</span></button>
          <button type="button" onClick={() => { setClipboardNode({ id: ctxMenu.node.id, mode: 'copy' }); if (ctxMenu.node.content) copyTextToClipboard(ctxMenu.node.content); setCtxMenu(null); }} className="w-full px-3 py-1.5 flex items-center gap-2 hover:bg-slate-900/10 dark:hover:bg-white/10 cursor-pointer"><Copy className="w-3.5 h-3.5" /><span>{s.copy}</span></button>
          <button type="button" onClick={() => { setClipboardNode({ id: ctxMenu.node.id, mode: 'cut' }); setCtxMenu(null); }} className="w-full px-3 py-1.5 flex items-center gap-2 hover:bg-slate-900/10 dark:hover:bg-white/10 cursor-pointer"><Scissors className="w-3.5 h-3.5" /><span>{s.cut}</span></button>
          {ctxMenu.node.type === 'file' && (
            <button type="button" onClick={() => { handleDownload(ctxMenu.node); setCtxMenu(null); }} className="w-full px-3 py-1.5 flex items-center gap-2 hover:bg-slate-900/10 dark:hover:bg-white/10 cursor-pointer"><Download className="w-3.5 h-3.5" /><span>{s.downloadFile}</span></button>
          )}
          <button type="button" onClick={() => { duplicateFileNode(ctxMenu.node.id); setCtxMenu(null); }} className="w-full px-3 py-1.5 flex items-center gap-2 hover:bg-slate-900/10 dark:hover:bg-white/10 cursor-pointer"><Plus className="w-3.5 h-3.5" /><span>{isAr ? 'تكرار' : 'Duplicate'}</span></button>
          <button type="button" onClick={() => { setRenamingId(ctxMenu.node.id); setRenameValue(ctxMenu.node.name); setCtxMenu(null); }} className="w-full px-3 py-1.5 flex items-center gap-2 hover:bg-slate-900/10 dark:hover:bg-white/10 cursor-pointer"><Pencil className="w-3.5 h-3.5" /><span>{s.rename}</span></button>
          <div className="my-1 border-t border-slate-900/10 dark:border-white/10" />
          <div className="px-3 py-1 flex items-center gap-1.5">
            {TAG_COLORS.map((tc) => (
              <button key={tc.id} type="button" onClick={() => win11.toggleFileTag(ctxMenu.node.id, tc.id)} className={`w-4 h-4 rounded-full ${tc.dot} cursor-pointer`} />
            ))}
          </div>
          <div className="my-1 border-t border-slate-900/10 dark:border-white/10" />
          <button type="button" onClick={() => { moveFileToTrash(ctxMenu.node.id); setCtxMenu(null); }} className="w-full px-3 py-1.5 flex items-center gap-2 text-rose-500 hover:bg-rose-500/10 cursor-pointer"><Trash2 className="w-3.5 h-3.5" /><span>{s.moveToTrash}</span></button>
        </div>
      )}

      {/* Drop Overlay */}
      {isDraggingExternal && (
        <div className="absolute inset-0 z-30 bg-blue-600/15 backdrop-blur-xs border-2 border-dashed border-blue-500 flex items-center justify-center pointer-events-none">
          <div className="px-5 py-3 rounded-xl bg-white dark:bg-slate-900 shadow-xl text-sm font-semibold text-blue-600">
            {s.dropHere}
          </div>
        </div>
      )}

      {/* Footer */}
      <div className="px-4 py-1.5 border-t border-slate-200 dark:border-slate-800 text-[11px] text-slate-500 flex items-center justify-between">
        <span>{items.length} {s.itemsCount}</span>
        {clipboardNode && <span className="text-sky-600">{clipboardNode.mode === 'cut' ? s.cut : s.copy}</span>}
      </div>
    </div>
  );
};
