import React, { useMemo, useState } from 'react';
import {
  Code2,
  Eye,
  FilePlus,
  GitBranch,
  GitCommitHorizontal,
  History,
  Play,
  RotateCcw,
  Save,
  Search,
  Sparkles,
  X,
} from 'lucide-react';
import { useOS } from '../../context/OSContext';
import { useCustomApps } from '../../context/CustomAppsContext';
import { localGit } from '../../engine/localGit';

type SideTab = 'files' | 'search' | 'git' | 'apps';

export const CodeIDEApp: React.FC<{ windowId: string; fileId?: string }> = ({ fileId }) => {
  const os = useOS();
  const customApps = useCustomApps();
  const isAr = os.settings.language === 'ar';
  const label = (ar: string, en: string) => (isAr ? ar : en);

  const activeFiles = useMemo(
    () => os.files.filter((f) => f.type === 'file' && !f.trashedAt),
    [os.files]
  );

  const [sideTab, setSideTab] = useState<SideTab>('files');
  const [openTabs, setOpenTabs] = useState<string[]>(() => {
    if (fileId && activeFiles.some((f) => f.id === fileId)) return [fileId];
    return activeFiles[0] ? [activeFiles[0].id] : [];
  });
  const [activeFileId, setActiveFileId] = useState<string | null>(() => {
    if (fileId && activeFiles.some((f) => f.id === fileId)) return fileId;
    return activeFiles[0]?.id ?? null;
  });
  const [activeCustomAppId, setActiveCustomAppId] = useState<string | null>(null);
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [searchQuery, setSearchQuery] = useState('');
  const [showPreview, setShowPreview] = useState(false);
  const [newFileName, setNewFileName] = useState('');
  const [commitMsg, setCommitMsg] = useState('');
  const [branchName, setBranchName] = useState('');
  const [gitTick, setGitTick] = useState(0);
  const [showDiff, setShowDiff] = useState(false);

  const selectedFile = activeCustomAppId
    ? null
    : activeFiles.find((f) => f.id === activeFileId) ?? null;
  const selectedCustomApp = activeCustomAppId
    ? customApps.apps.find((a) => a.id === activeCustomAppId) ?? null
    : null;

  const editorKey = selectedCustomApp ? `app:${selectedCustomApp.id}` : selectedFile?.id ?? '';
  const editorValue = selectedCustomApp
    ? drafts[editorKey] ?? selectedCustomApp.html
    : selectedFile
      ? drafts[editorKey] ?? selectedFile.content ?? ''
      : '';
  const isDirty = selectedCustomApp
    ? drafts[editorKey] !== undefined && drafts[editorKey] !== selectedCustomApp.html
    : selectedFile
      ? drafts[editorKey] !== undefined && drafts[editorKey] !== (selectedFile.content ?? '')
      : false;

  const lineCount = Math.max(1, editorValue.split('\n').length);

  const gitStatus = useMemo(() => {
    void gitTick;
    return localGit.status(os.files);
  }, [os.files, gitTick]);

  const gitState = useMemo(() => {
    void gitTick;
    return localGit.getState();
  }, [gitTick]);

  const fileDiff = useMemo(() => {
    void gitTick;
    if (!selectedFile) return [];
    return localGit.diffFile({ ...selectedFile, content: editorValue });
  }, [selectedFile, editorValue, gitTick]);

  const searchHits = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return [];
    const results: Array<{ fileId: string; name: string; line: number; text: string }> = [];
    for (const f of activeFiles) {
      const lines = (drafts[f.id] ?? f.content ?? '').split('\n');
      for (let i = 0; i < lines.length; i++) {
        if (lines[i].toLowerCase().includes(q)) {
          results.push({ fileId: f.id, name: f.name, line: i + 1, text: lines[i].trim().slice(0, 80) });
          if (results.length >= 40) return results;
        }
      }
    }
    return results;
  }, [searchQuery, activeFiles, drafts]);

  const openFileTab = (id: string) => {
    setActiveCustomAppId(null);
    setActiveFileId(id);
    setOpenTabs((prev) => (prev.includes(id) ? prev : [...prev, id]));
  };

  const closeTab = (id: string) => {
    setOpenTabs((prev) => {
      const next = prev.filter((x) => x !== id);
      if (activeFileId === id) {
        setActiveFileId(next[next.length - 1] ?? null);
      }
      return next;
    });
  };

  const handleSave = () => {
    if (selectedCustomApp) {
      customApps.installOrUpdateApp(
        {
          id: selectedCustomApp.id,
          nameAr: selectedCustomApp.nameAr,
          nameEn: selectedCustomApp.nameEn,
          descriptionAr: selectedCustomApp.descriptionAr,
          descriptionEn: selectedCustomApp.descriptionEn,
          icon: selectedCustomApp.icon,
          color: selectedCustomApp.color,
          permissions: selectedCustomApp.permissions,
          html: editorValue,
          changelog: 'Edited in Code IDE',
        },
        { targetId: selectedCustomApp.id, changelog: 'Edited in Code IDE' }
      );
      setDrafts((prev) => {
        const next = { ...prev };
        delete next[editorKey];
        return next;
      });
      const displayName = isAr ? selectedCustomApp.nameAr : selectedCustomApp.nameEn;
      os.pushNotification('Code IDE', label(`تم حفظ التطبيق: ${displayName}`, `Saved app: ${displayName}`), 'success');
      return;
    }
    if (!selectedFile) return;
    os.updateFileNode(selectedFile.id, { content: editorValue });
    setDrafts((prev) => {
      const next = { ...prev };
      delete next[editorKey];
      return next;
    });
    os.pushNotification('Code IDE', label(`تم حفظ الملف: ${selectedFile.name}`, `Saved: ${selectedFile.name}`), 'success');
  };

  const handleCreateFile = (e: React.FormEvent) => {
    e.preventDefault();
    const name = newFileName.trim();
    if (!name) return;
    const starter = name.endsWith('.html')
      ? '<!DOCTYPE html>\n<html lang="ar">\n<body style="font-family:sans-serif;padding:24px">\n  <h1>Hello My-os!</h1>\n</body>\n</html>'
      : '';
    const res = os.createFileNode(name, 'file', null, starter);
    if (res.node) {
      openFileTab(res.node.id);
      setNewFileName('');
    }
  };

  const handleGitCommit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!commitMsg.trim()) return;
    const res = localGit.commit(os.files, commitMsg, os.settings.userName);
    if (res.ok) {
      setCommitMsg('');
      setGitTick((t) => t + 1);
      os.pushNotification('Local Git', `Commit ${res.commit?.id}: ${res.commit?.message}`, 'success');
    }
  };

  const handleRollback = (commitId: string) => {
    const commit = localGit.getCommit(commitId);
    if (!commit) return;
    let restored = 0;
    for (const [id, entry] of Object.entries(commit.snapshot)) {
      const exists = os.files.find((f) => f.id === id);
      if (exists) {
        os.updateFileNode(id, { name: entry.name, content: entry.content });
        restored++;
      } else {
        os.createFileNode(entry.name, 'file', entry.parentId, entry.content);
        restored++;
      }
    }
    setDrafts({});
    setGitTick((t) => t + 1);
    os.pushNotification(
      'Local Git',
      label(`تم التراجع إلى ${commit.id} (${restored} ملف)`, `Rolled back to ${commit.id} (${restored} files)`),
      'info'
    );
  };

  const canPreview =
    Boolean(selectedCustomApp) ||
    Boolean(selectedFile && /\.(html?|svg)$/i.test(selectedFile.name));

  return (
    <div className="flex-1 flex flex-col overflow-hidden bg-slate-950 text-slate-100">
      {/* Top IDE Toolbar */}
      <div className="h-10 px-3 border-b border-slate-800 bg-slate-900 flex items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          <Code2 className="w-4 h-4 text-sky-400 shrink-0" />
          <span className="text-xs font-semibold truncate">My-os Code IDE</span>
          <span className="text-[10px] font-mono-tabular px-1.5 py-0.5 rounded bg-slate-800 text-sky-300 shrink-0">
            {gitState.branch}
          </span>
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          {selectedFile && (
            <button
              type="button"
              onClick={() => setShowDiff((v) => !v)}
              className={`h-7 px-2.5 rounded-md text-[11px] font-medium cursor-pointer ${
                showDiff ? 'bg-amber-600 text-white' : 'bg-slate-800 hover:bg-slate-700 text-slate-200'
              }`}
            >
              Diff
            </button>
          )}
          <button
            type="button"
            onClick={() => setShowPreview((v) => !v)}
            className={`h-7 px-2.5 rounded-md text-[11px] font-medium inline-flex items-center gap-1 cursor-pointer ${
              showPreview ? 'bg-indigo-600 text-white' : 'bg-slate-800 hover:bg-slate-700 text-slate-200'
            }`}
          >
            <Eye className="w-3.5 h-3.5" />
            <span>{label('معاينة', 'Preview')}</span>
          </button>
          <button
            type="button"
            onClick={handleSave}
            disabled={!editorKey || !isDirty}
            className="h-7 px-2.5 rounded-md text-[11px] font-semibold bg-sky-600 hover:bg-sky-500 disabled:opacity-40 text-white inline-flex items-center gap-1 cursor-pointer"
          >
            <Save className="w-3.5 h-3.5" />
            <span>{label('حفظ', 'Save')}</span>
          </button>
        </div>
      </div>

      <div className="flex-1 flex overflow-hidden">
        {/* Activity Strip */}
        <div className="w-10 border-e border-slate-800 bg-slate-900/90 flex flex-col items-center py-2 gap-1.5 shrink-0">
          {(
            [
              { id: 'files' as SideTab, icon: <FilePlus className="w-4 h-4" />, title: label('الملفات', 'Files') },
              { id: 'search' as SideTab, icon: <Search className="w-4 h-4" />, title: label('بحث', 'Search') },
              { id: 'git' as SideTab, icon: <GitBranch className="w-4 h-4" />, title: 'Local Git' },
              { id: 'apps' as SideTab, icon: <Sparkles className="w-4 h-4" />, title: label('تطبيقاتي', 'Custom Apps') },
            ]
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              title={item.title}
              onClick={() => setSideTab(item.id)}
              className={`w-7 h-7 rounded-md flex items-center justify-center cursor-pointer transition-colors ${
                sideTab === item.id
                  ? 'bg-sky-600 text-white'
                  : 'text-slate-400 hover:text-white hover:bg-slate-800'
              }`}
            >
              {item.icon}
            </button>
          ))}
        </div>

        {/* Side Panel */}
        <aside className="hidden md:flex w-56 border-e border-slate-800 bg-slate-900/60 flex-col overflow-hidden shrink-0">
          {sideTab === 'files' && (
            <div className="flex-1 flex flex-col overflow-hidden p-2 gap-2">
              <form onSubmit={handleCreateFile} className="flex gap-1">
                <input
                  type="text"
                  value={newFileName}
                  onChange={(e) => setNewFileName(e.target.value)}
                  placeholder="index.html"
                  dir="ltr"
                  className="flex-1 min-w-0 h-7 px-2 rounded bg-slate-950 border border-slate-700 text-[11px] outline-none focus:border-sky-500"
                />
                <button
                  type="submit"
                  className="h-7 px-2 rounded bg-slate-800 hover:bg-sky-600 text-[11px] cursor-pointer"
                >
                  +
                </button>
              </form>
              <div className="flex-1 overflow-y-auto os-scroll space-y-0.5">
                {activeFiles.map((f) => {
                  const active = !activeCustomAppId && f.id === activeFileId;
                  return (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => openFileTab(f.id)}
                      className={`w-full px-2 py-1.5 rounded text-start text-[11px] truncate cursor-pointer flex items-center justify-between gap-1 ${
                        active ? 'bg-sky-600/25 text-sky-200' : 'text-slate-300 hover:bg-slate-800'
                      }`}
                    >
                      <span className="truncate">{f.name}</span>
                      {drafts[f.id] !== undefined && (
                        <span className="w-1.5 h-1.5 rounded-full bg-amber-400 shrink-0" />
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {sideTab === 'search' && (
            <div className="flex-1 flex flex-col overflow-hidden p-2 gap-2">
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={label('بحث في محتوى كل الملفات...', 'Find across all files...')}
                className="h-7 px-2 rounded bg-slate-950 border border-slate-700 text-[11px] outline-none focus:border-sky-500"
              />
              <div className="flex-1 overflow-y-auto os-scroll space-y-1 text-[11px]">
                {searchHits.map((hit, idx) => (
                  <button
                    key={`${hit.fileId}-${hit.line}-${idx}`}
                    type="button"
                    onClick={() => openFileTab(hit.fileId)}
                    className="w-full p-1.5 rounded bg-slate-950/70 hover:bg-slate-800 text-start cursor-pointer"
                  >
                    <div className="text-sky-300 font-medium truncate">
                      {hit.name}:{hit.line}
                    </div>
                    <div className="text-slate-400 truncate font-mono-tabular">{hit.text}</div>
                  </button>
                ))}
                {searchQuery.trim() && searchHits.length === 0 && (
                  <div className="text-slate-500 text-center py-4">{label('لا نتائج', 'No matches')}</div>
                )}
              </div>
            </div>
          )}

          {sideTab === 'git' && (
            <div className="flex-1 flex flex-col overflow-y-auto os-scroll p-2.5 gap-3 text-[11px]">
              {!gitStatus.initialized ? (
                <button
                  type="button"
                  onClick={() => {
                    localGit.init();
                    setGitTick((t) => t + 1);
                  }}
                  className="h-8 rounded-lg bg-sky-600 hover:bg-sky-500 text-white font-semibold cursor-pointer"
                >
                  git init
                </button>
              ) : (
                <>
                  <div className="space-y-1">
                    <div className="font-semibold text-slate-300">
                      {label('التغييرات', 'Changes')} ({gitStatus.added.length + gitStatus.modified.length + gitStatus.deleted.length})
                    </div>
                    <div className="flex gap-2 font-mono-tabular text-[10px]">
                      <span className="text-emerald-400">+{gitStatus.added.length}</span>
                      <span className="text-amber-400">~{gitStatus.modified.length}</span>
                      <span className="text-rose-400">-{gitStatus.deleted.length}</span>
                    </div>
                  </div>
                  <form onSubmit={handleGitCommit} className="space-y-1.5">
                    <input
                      type="text"
                      value={commitMsg}
                      onChange={(e) => setCommitMsg(e.target.value)}
                      placeholder={label('رسالة الحفظ (commit)...', 'Commit message...')}
                      className="w-full h-7 px-2 rounded bg-slate-950 border border-slate-700 outline-none focus:border-sky-500"
                    />
                    <button
                      type="submit"
                      className="w-full h-7 rounded bg-emerald-600 hover:bg-emerald-500 text-white font-medium inline-flex items-center justify-center gap-1 cursor-pointer"
                    >
                      <GitCommitHorizontal className="w-3.5 h-3.5" />
                      <span>Commit</span>
                    </button>
                  </form>
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      if (!branchName.trim()) return;
                      localGit.createBranch(branchName);
                      setBranchName('');
                      setGitTick((t) => t + 1);
                    }}
                    className="flex gap-1"
                  >
                    <input
                      type="text"
                      value={branchName}
                      onChange={(e) => setBranchName(e.target.value)}
                      placeholder={label('فرع جديد...', 'New branch...')}
                      dir="ltr"
                      className="flex-1 min-w-0 h-7 px-2 rounded bg-slate-950 border border-slate-700 outline-none"
                    />
                    <button type="submit" className="h-7 px-2 rounded bg-slate-800 hover:bg-slate-700 cursor-pointer">
                      <GitBranch className="w-3 h-3" />
                    </button>
                  </form>
                  <div className="space-y-1">
                    <div className="font-semibold text-slate-300 flex items-center gap-1">
                      <History className="w-3 h-3" />
                      <span>Log</span>
                    </div>
                    {gitState.commits.slice(0, 12).map((c) => (
                      <div key={c.id} className="p-2 rounded bg-slate-950/80 border border-slate-800 space-y-1">
                        <div className="flex items-center justify-between gap-1">
                          <span className="font-mono-tabular text-sky-400">{c.id}</span>
                          <button
                            type="button"
                            onClick={() => handleRollback(c.id)}
                            title={label('استرجاع هذه النسخة', 'Rollback to this commit')}
                            className="text-amber-400 hover:text-amber-300 inline-flex items-center gap-0.5 cursor-pointer"
                          >
                            <RotateCcw className="w-3 h-3" />
                            <span>{label('رجوع', 'Undo')}</span>
                          </button>
                        </div>
                        <div className="text-slate-200 truncate">{c.message}</div>
                      </div>
                    ))}
                  </div>
                </>
              )}
            </div>
          )}

          {sideTab === 'apps' && (
            <div className="flex-1 overflow-y-auto os-scroll p-2 space-y-1 text-[11px]">
              <div className="px-1 text-slate-400 font-medium mb-1">
                {label('تطبيقات مصنع التطبيقات', 'App Factory Sources')}
              </div>
              {customApps.apps.length === 0 ? (
                <div className="text-slate-500 text-center py-4">
                  {label('لا توجد تطبيقات مخصصة بعد.', 'No custom apps yet.')}
                </div>
              ) : (
                customApps.apps.map((app) => (
                  <button
                    key={app.id}
                    type="button"
                    onClick={() => setActiveCustomAppId(app.id)}
                    className={`w-full px-2 py-1.5 rounded text-start truncate cursor-pointer ${
                      activeCustomAppId === app.id
                        ? 'bg-indigo-600/30 text-indigo-200'
                        : 'text-slate-300 hover:bg-slate-800'
                    }`}
                  >
                    {isAr ? app.nameAr : app.nameEn}
                  </button>
                ))
              )}
            </div>
          )}
        </aside>

        {/* Main Editor & Preview Split */}
        <div className="flex-1 flex flex-col overflow-hidden">
          {/* Open Tabs */}
          {!activeCustomAppId && openTabs.length > 0 && (
            <div className="h-8 flex items-center bg-slate-900 border-b border-slate-800 overflow-x-auto os-scroll shrink-0">
              {openTabs.map((tid) => {
                const f = activeFiles.find((x) => x.id === tid);
                if (!f) return null;
                const active = tid === activeFileId;
                return (
                  <div
                    key={tid}
                    className={`h-full px-2.5 flex items-center gap-1.5 text-[11px] border-e border-slate-800 shrink-0 cursor-pointer ${
                      active ? 'bg-slate-950 text-sky-300' : 'text-slate-400 hover:bg-slate-800/70'
                    }`}
                    onClick={() => setActiveFileId(tid)}
                  >
                    <span className="truncate max-w-[140px]">{f.name}</span>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        closeTab(tid);
                      }}
                      className="p-0.5 rounded hover:bg-slate-700 cursor-pointer"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </div>
                );
              })}
            </div>
          )}

          {selectedCustomApp && (
            <div className="h-8 px-3 flex items-center justify-between bg-indigo-950/60 border-b border-indigo-900/60 text-[11px] text-indigo-200 shrink-0">
              <span className="truncate">{isAr ? selectedCustomApp.nameAr : selectedCustomApp.nameEn} (Custom App HTML)</span>
              <button
                type="button"
                onClick={() => os.openApp('customapp', { customAppId: selectedCustomApp.id })}
                className="inline-flex items-center gap-1 text-emerald-300 hover:underline cursor-pointer"
              >
                <Play className="w-3 h-3" />
                <span>{label('تشغيل', 'Run')}</span>
              </button>
            </div>
          )}

          <div className="flex-1 flex flex-col md:flex-row overflow-hidden">
            {showDiff && selectedFile ? (
              <div className="flex-1 overflow-auto os-scroll p-3 font-mono-tabular text-[12px] bg-slate-950">
                {fileDiff.map((ln, idx) => (
                  <div
                    key={idx}
                    className={`px-2 whitespace-pre-wrap ${
                      ln.type === 'add'
                        ? 'bg-emerald-500/15 text-emerald-300'
                        : ln.type === 'del'
                          ? 'bg-rose-500/15 text-rose-300'
                          : 'text-slate-400'
                    }`}
                  >
                    {ln.type === 'add' ? '+ ' : ln.type === 'del' ? '- ' : '  '}
                    {ln.text}
                  </div>
                ))}
              </div>
            ) : (
              <div className="flex-1 flex overflow-hidden bg-slate-950">
                {/* Line Numbers */}
                <div className="w-10 py-3 pe-2 text-end text-[11px] font-mono-tabular text-slate-600 select-none overflow-hidden bg-slate-900/40 border-e border-slate-800/70 shrink-0">
                  {Array.from({ length: Math.min(lineCount, 400) }, (_, i) => (
                    <div key={i} className="leading-[1.6rem]">
                      {i + 1}
                    </div>
                  ))}
                </div>
                <textarea
                  dir="ltr"
                  value={editorValue}
                  onChange={(e) => {
                    if (!editorKey) return;
                    setDrafts((prev) => ({ ...prev, [editorKey]: e.target.value }));
                  }}
                  spellCheck={false}
                  placeholder={label('اختر ملفاً أو أنشئ ملفاً جديداً للتحرير...', 'Select or create a file to start coding...')}
                  className="flex-1 p-3 bg-transparent text-slate-100 font-mono-tabular text-[12.5px] leading-[1.6rem] outline-none resize-none"
                />
              </div>
            )}

            {showPreview && (
              <div className="w-full h-1/2 md:w-1/2 md:h-auto border-t md:border-t-0 md:border-s border-slate-800 bg-white flex flex-col shrink-0">
                {canPreview ? (
                  <iframe
                    title="IDE Live Preview"
                    sandbox="allow-scripts"
                    srcDoc={editorValue}
                    className="flex-1 w-full border-0"
                  />
                ) : (
                  <div className="flex-1 flex items-center justify-center p-4 text-xs text-slate-500 text-center">
                    {label(
                      'المعاينة الحية تدعم ملفات HTML/SVG أو تطبيقات مصنع التطبيقات.',
                      'Live preview supports HTML/SVG files and custom apps.'
                    )}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
