import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Bookmark,
  BookmarkCheck,
  BookOpen,
  Download,
  ExternalLink,
  FolderPlus,
  Globe,
  History,
  Info,
  Plus,
  RefreshCw,
  ShieldAlert,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { useOS } from '../../context/OSContext';

interface BrowserTab {
  id: string;
  title: string;
  url: string;
  group: string;
  reloadKey: number;
}

interface BookmarkItem {
  id: string;
  title: string;
  url: string;
  group: string;
  readingList?: boolean;
  read?: boolean;
}

interface HistoryRecord {
  id: string;
  title: string;
  url: string;
  visitedAt: string;
}

const STORAGE_KEY = 'myos-browser-workspace-v1';

const DEFAULT_BOOKMARKS: BookmarkItem[] = [
  { id: 'bm-1', title: 'Wikipedia (AR)', url: 'https://ar.wikipedia.org/wiki/نظام_تشغيل', group: 'Research' },
  { id: 'bm-2', title: 'MDN Web Docs', url: 'https://developer.mozilla.org/', group: 'Dev' },
  { id: 'bm-3', title: 'OpenStreetMap', url: 'https://www.openstreetmap.org/export/embed.html', group: 'Maps' },
  { id: 'bm-4', title: 'My-os on GitHub', url: 'https://github.com/Dhiakaddai01/My-os', group: 'Project', readingList: true },
];

function sanitizeWebUrl(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const candidate = /^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(trimmed) ? trimmed : `https://${trimmed}`;
  try {
    const parsed = new URL(candidate);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return null;
    return parsed.toString();
  } catch {
    return null;
  }
}

export const BrowserApp: React.FC<{ windowId: string }> = () => {
  const { settings, pushNotification } = useOS();
  const isAr = settings.language === 'ar';

  const [tabs, setTabs] = useState<BrowserTab[]>([
    {
      id: 'tab-1',
      title: isAr ? 'صفحة البداية' : 'Start Page',
      url: 'about:start',
      group: 'General',
      reloadKey: 0,
    },
  ]);
  const [activeTabId, setActiveTabId] = useState('tab-1');
  const [addressInput, setAddressInput] = useState('');
  const [bookmarks, setBookmarks] = useState<BookmarkItem[]>(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}');
      return Array.isArray(saved.bookmarks) ? saved.bookmarks : DEFAULT_BOOKMARKS;
    } catch {
      return DEFAULT_BOOKMARKS;
    }
  });
  const [history, setHistory] = useState<HistoryRecord[]>(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}');
      return Array.isArray(saved.history) ? saved.history : [];
    } catch {
      return [];
    }
  });
  const [groups, setGroups] = useState<string[]>(['General', 'Research', 'Dev', 'Project']);
  const [sidebarTab, setSidebarTab] = useState<'none' | 'bookmarks' | 'reading' | 'history'>('none');
  const [groupInput, setGroupInput] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const importRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ bookmarks, history: history.slice(0, 80) }));
    } catch {
      // Ignore quota errors
    }
  }, [bookmarks, history]);

  const activeTab = useMemo(
    () => tabs.find((t) => t.id === activeTabId) ?? tabs[0],
    [tabs, activeTabId],
  );

  useEffect(() => {
    setAddressInput(activeTab.url === 'about:start' ? '' : activeTab.url);
    setErrorMsg(null);
  }, [activeTab.id, activeTab.url]);

  const navigate = (rawUrl: string, titleHint?: string) => {
    if (rawUrl === 'about:start') {
      setTabs((prev) =>
        prev.map((t) =>
          t.id === activeTab.id ? { ...t, url: 'about:start', title: isAr ? 'صفحة البداية' : 'Start Page' } : t,
        ),
      );
      setErrorMsg(null);
      return;
    }
    const safe = sanitizeWebUrl(rawUrl);
    if (!safe) {
      setErrorMsg(
        isAr
          ? 'يُسمح فقط بروابط http:// أو https:// صالحة.'
          : 'Only valid http:// or https:// URLs are allowed.',
      );
      return;
    }
    setErrorMsg(null);
    const label = titleHint || new URL(safe).hostname;
    setTabs((prev) =>
      prev.map((t) => (t.id === activeTab.id ? { ...t, url: safe, title: label, reloadKey: t.reloadKey + 1 } : t)),
    );
    setHistory((prev) => [
      { id: `h-${Date.now()}`, title: label, url: safe, visitedAt: new Date().toISOString() },
      ...prev.slice(0, 79),
    ]);
  };

  const addTab = (group = 'General') => {
    const id = `tab-${Date.now()}`;
    setTabs((prev) => [
      ...prev,
      { id, title: isAr ? 'تبويب جديد' : 'New Tab', url: 'about:start', group, reloadKey: 0 },
    ]);
    setActiveTabId(id);
  };

  const closeTab = (id: string) => {
    if (tabs.length === 1) {
      navigate('about:start');
      return;
    }
    const next = tabs.filter((t) => t.id !== id);
    setTabs(next);
    if (activeTabId === id) setActiveTabId(next[next.length - 1].id);
  };

  const isBookmarked = bookmarks.some((b) => b.url === activeTab.url);

  const toggleBookmark = () => {
    if (activeTab.url === 'about:start') return;
    if (isBookmarked) {
      setBookmarks((prev) => prev.filter((b) => b.url !== activeTab.url));
    } else {
      setBookmarks((prev) => [
        {
          id: `bm-${Date.now()}`,
          title: activeTab.title,
          url: activeTab.url,
          group: activeTab.group,
        },
        ...prev,
      ]);
      pushNotification(isAr ? 'تمت إضافة إشارة مرجعية' : 'Bookmark saved', activeTab.title, 'success');
    }
  };

  const addToReadingList = () => {
    if (activeTab.url === 'about:start') return;
    setBookmarks((prev) => {
      const exists = prev.find((b) => b.url === activeTab.url);
      if (exists) {
        return prev.map((b) => (b.url === activeTab.url ? { ...b, readingList: true, read: false } : b));
      }
      return [
        { id: `rl-${Date.now()}`, title: activeTab.title, url: activeTab.url, group: activeTab.group, readingList: true, read: false },
        ...prev,
      ];
    });
    pushNotification(isAr ? 'أُضيف إلى قائمة القراءة' : 'Added to Reading List', activeTab.title, 'info');
  };

  const exportData = () => {
    const blob = new Blob([JSON.stringify({ bookmarks, history, groups }, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `myos-web-workspace-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const importData = async (file: File) => {
    try {
      const parsed = JSON.parse(await file.text());
      if (Array.isArray(parsed.bookmarks)) setBookmarks(parsed.bookmarks);
      if (Array.isArray(parsed.history)) setHistory(parsed.history);
      if (Array.isArray(parsed.groups)) setGroups(parsed.groups);
      pushNotification(isAr ? 'تم استيراد بيانات مساحة الويب' : 'Web workspace imported', undefined, 'success');
    } catch {
      pushNotification(isAr ? 'ملف JSON غير صالح' : 'Invalid JSON file', undefined, 'error');
    }
  };

  const readingItems = bookmarks.filter((b) => b.readingList);

  return (
    <div className="flex-1 flex flex-col overflow-hidden bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100">
      {/* Tab Bar */}
      <div className="flex items-center gap-1 px-2 pt-2 bg-slate-100 dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 overflow-x-auto os-scroll shrink-0">
        {tabs.map((tab) => {
          const active = tab.id === activeTab.id;
          return (
            <div
              key={tab.id}
              onClick={() => setActiveTabId(tab.id)}
              className={`group flex items-center gap-2 px-3 py-1.5 rounded-t-lg text-xs max-w-[190px] shrink-0 cursor-pointer border-x border-t transition-colors ${
                active
                  ? 'bg-white dark:bg-slate-950 border-slate-200 dark:border-slate-800 font-medium text-slate-900 dark:text-white'
                  : 'border-transparent text-slate-500 hover:bg-slate-200/70 dark:hover:bg-slate-800/70'
              }`}
            >
              <Globe className="w-3 h-3 text-blue-500 shrink-0" />
              <span className="truncate">{tab.title}</span>
              <span className="text-[9px] px-1 rounded bg-slate-200/80 dark:bg-slate-800 text-slate-500 hidden sm:inline">
                {tab.group}
              </span>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  closeTab(tab.id);
                }}
                className="p-0.5 rounded hover:bg-slate-200 dark:hover:bg-slate-700 opacity-70 hover:opacity-100"
              >
                <X className="w-3 h-3" />
              </button>
            </div>
          );
        })}
        <button
          type="button"
          onClick={() => addTab()}
          className="p-1.5 mb-1 rounded-lg hover:bg-slate-200 dark:hover:bg-slate-800 text-slate-500 cursor-pointer shrink-0"
          title={isAr ? 'تبويب جديد' : 'New Tab'}
        >
          <Plus className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Address & Actions Toolbar */}
      <div className="px-2.5 py-2 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 flex flex-wrap items-center gap-1.5 shrink-0">
        <button
          type="button"
          onClick={() => navigate('about:start')}
          className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500 cursor-pointer"
          title={isAr ? 'الرئيسية' : 'Home'}
        >
          <Globe className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={() =>
            setTabs((prev) =>
              prev.map((t) => (t.id === activeTab.id ? { ...t, reloadKey: t.reloadKey + 1 } : t)),
            )
          }
          className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500 cursor-pointer"
          title={isAr ? 'تحديث' : 'Reload'}
        >
          <RefreshCw className="w-3.5 h-3.5" />
        </button>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            navigate(addressInput);
          }}
          className="flex-1 min-w-[160px] flex items-center"
        >
          <input
            type="text"
            dir="ltr"
            value={addressInput}
            onChange={(e) => setAddressInput(e.target.value)}
            placeholder={isAr ? 'أدخل رابط https://...' : 'Enter https:// URL...'}
            className="w-full h-8 px-3 rounded-lg bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs outline-none focus:border-blue-500"
          />
        </form>

        <button
          type="button"
          onClick={toggleBookmark}
          className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500 cursor-pointer"
          title={isAr ? 'حفظ إشارة مرجعية' : 'Toggle Bookmark'}
        >
          {isBookmarked ? <BookmarkCheck className="w-4 h-4 text-blue-600" /> : <Bookmark className="w-4 h-4" />}
        </button>
        <button
          type="button"
          onClick={addToReadingList}
          className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500 cursor-pointer"
          title={isAr ? 'إضافة لقائمة القراءة' : 'Add to Reading List'}
        >
          <BookOpen className="w-4 h-4" />
        </button>

        <div className="h-5 w-px bg-slate-200 dark:bg-slate-800 mx-0.5" />

        <button
          type="button"
          onClick={() => setSidebarTab(sidebarTab === 'bookmarks' ? 'none' : 'bookmarks')}
          className={`px-2 py-1 rounded-lg text-[11px] font-medium cursor-pointer ${
            sidebarTab === 'bookmarks' ? 'bg-blue-600 text-white' : 'hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300'
          }`}
        >
          {isAr ? 'الإشارات' : 'Bookmarks'}
        </button>
        <button
          type="button"
          onClick={() => setSidebarTab(sidebarTab === 'reading' ? 'none' : 'reading')}
          className={`px-2 py-1 rounded-lg text-[11px] font-medium cursor-pointer ${
            sidebarTab === 'reading' ? 'bg-blue-600 text-white' : 'hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300'
          }`}
        >
          {isAr ? 'القراءة' : 'Reading'}
        </button>
        <button
          type="button"
          onClick={() => setSidebarTab(sidebarTab === 'history' ? 'none' : 'history')}
          className={`px-2 py-1 rounded-lg text-[11px] font-medium cursor-pointer flex items-center gap-1 ${
            sidebarTab === 'history' ? 'bg-blue-600 text-white' : 'hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300'
          }`}
        >
          <History className="w-3 h-3" />
          <span className="hidden sm:inline">{isAr ? 'السجل' : 'History'}</span>
        </button>
        <button
          type="button"
          onClick={exportData}
          className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500 cursor-pointer"
          title={isAr ? 'تصدير JSON' : 'Export JSON'}
        >
          <Download className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          onClick={() => importRef.current?.click()}
          className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500 cursor-pointer"
          title={isAr ? 'استيراد JSON' : 'Import JSON'}
        >
          <Upload className="w-3.5 h-3.5" />
        </button>
        <input
          ref={importRef}
          type="file"
          accept=".json,application/json"
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) void importData(f);
            e.target.value = '';
          }}
        />
      </div>

      {errorMsg && (
        <div className="px-3 py-1.5 bg-rose-500/10 border-b border-rose-500/20 text-rose-600 dark:text-rose-300 text-xs flex items-center gap-2">
          <ShieldAlert className="w-3.5 h-3.5 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 flex overflow-hidden">
        {sidebarTab !== 'none' && (
          <aside className="w-60 shrink-0 border-e border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/50 p-3 flex flex-col gap-2 overflow-y-auto os-scroll text-xs">
            {sidebarTab === 'bookmarks' && (
              <>
                <div className="font-semibold text-slate-700 dark:text-slate-200">
                  {isAr ? 'الإشارات المرجعية والمجموعات' : 'Bookmarks & Groups'}
                </div>
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    const g = groupInput.trim();
                    if (g && !groups.includes(g)) setGroups((prev) => [...prev, g]);
                    setGroupInput('');
                  }}
                  className="flex gap-1"
                >
                  <input
                    type="text"
                    value={groupInput}
                    onChange={(e) => setGroupInput(e.target.value)}
                    placeholder={isAr ? 'مجموعة جديدة...' : 'New group...'}
                    className="flex-1 h-7 px-2 rounded-md bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 outline-none text-[11px]"
                  />
                  <button
                    type="submit"
                    className="p-1.5 rounded-md bg-blue-600 text-white cursor-pointer"
                    title={isAr ? 'إضافة مجموعة' : 'Add group'}
                  >
                    <FolderPlus className="w-3 h-3" />
                  </button>
                </form>
                <div className="space-y-1">
                  {bookmarks.map((bm) => (
                    <div
                      key={bm.id}
                      className="flex items-center justify-between gap-1 px-2 py-1.5 rounded-lg hover:bg-slate-200/60 dark:hover:bg-slate-800"
                    >
                      <button
                        type="button"
                        onClick={() => navigate(bm.url, bm.title)}
                        className="min-w-0 flex-1 text-start cursor-pointer"
                      >
                        <div className="font-medium truncate">{bm.title}</div>
                        <div className="text-[10px] text-slate-500 truncate">{bm.group}</div>
                      </button>
                      <button
                        type="button"
                        onClick={() => setBookmarks((prev) => prev.filter((x) => x.id !== bm.id))}
                        className="p-1 text-slate-400 hover:text-rose-500 cursor-pointer"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                  ))}
                </div>
              </>
            )}

            {sidebarTab === 'reading' && (
              <>
                <div className="font-semibold text-slate-700 dark:text-slate-200">
                  {isAr ? 'قائمة القراءة' : 'Reading List'} ({readingItems.length})
                </div>
                {readingItems.length === 0 ? (
                  <p className="text-slate-400 text-[11px]">
                    {isAr ? 'لا توجد عناصر محفوظة.' : 'No saved items yet.'}
                  </p>
                ) : (
                  readingItems.map((item) => (
                    <div
                      key={item.id}
                      className="p-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 space-y-1"
                    >
                      <button
                        type="button"
                        onClick={() => navigate(item.url, item.title)}
                        className="font-medium hover:text-blue-600 text-start truncate block w-full cursor-pointer"
                      >
                        {item.title}
                      </button>
                      <div className="flex items-center justify-between text-[10px] text-slate-500">
                        <label className="flex items-center gap-1 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={Boolean(item.read)}
                            onChange={() =>
                              setBookmarks((prev) =>
                                prev.map((b) => (b.id === item.id ? { ...b, read: !b.read } : b)),
                              )
                            }
                          />
                          <span>{isAr ? 'مقروء' : 'Read'}</span>
                        </label>
                        <button
                          type="button"
                          onClick={() =>
                            setBookmarks((prev) =>
                              prev.map((b) => (b.id === item.id ? { ...b, readingList: false } : b)),
                            )
                          }
                          className="text-rose-500 cursor-pointer"
                        >
                          {isAr ? 'إزالة' : 'Remove'}
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </>
            )}

            {sidebarTab === 'history' && (
              <>
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-slate-700 dark:text-slate-200">
                    {isAr ? 'السجل' : 'History'} ({history.length})
                  </span>
                  {history.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setHistory([])}
                      className="text-[10px] text-rose-500 cursor-pointer"
                    >
                      {isAr ? 'مسح' : 'Clear'}
                    </button>
                  )}
                </div>
                {history.length === 0 ? (
                  <p className="text-slate-400 text-[11px]">{isAr ? 'السجل فارغ.' : 'History is empty.'}</p>
                ) : (
                  history.map((h) => (
                    <button
                      key={h.id}
                      type="button"
                      onClick={() => navigate(h.url, h.title)}
                      className="text-start px-2 py-1.5 rounded-lg hover:bg-slate-200/60 dark:hover:bg-slate-800 cursor-pointer"
                    >
                      <div className="font-medium truncate">{h.title}</div>
                      <div className="text-[10px] text-slate-400 truncate" dir="ltr">
                        {h.url}
                      </div>
                    </button>
                  ))
                )}
              </>
            )}
          </aside>
        )}

        {/* Browser Viewport */}
        <div className="flex-1 flex flex-col overflow-hidden">
          {activeTab.url === 'about:start' ? (
            <div className="flex-1 overflow-y-auto os-scroll p-6 space-y-6">
              <div className="max-w-2xl mx-auto space-y-5">
                <div className="text-center space-y-2 py-4">
                  <div className="w-12 h-12 rounded-2xl bg-blue-600/10 text-blue-600 mx-auto flex items-center justify-center">
                    <Globe className="w-6 h-6" />
                  </div>
                  <h2 className="text-lg font-bold">
                    {isAr ? 'مساحة الويب داخل My-os' : 'My-os Web Workspace'}
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto">
                    {isAr
                      ? 'نظّم تبويباتك ومجموعات البحث والإشارات المرجعية وقائمة القراءة محلياً بدون خادم.'
                      : 'Organize tabs, research groups, bookmarks, and reading lists locally without a server.'}
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {bookmarks.slice(0, 6).map((bm) => (
                    <button
                      key={bm.id}
                      type="button"
                      onClick={() => navigate(bm.url, bm.title)}
                      className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 hover:border-blue-500/60 bg-slate-50/70 dark:bg-slate-900/50 text-start transition-colors cursor-pointer"
                    >
                      <div className="text-xs font-semibold truncate">{bm.title}</div>
                      <div className="text-[11px] text-slate-500 truncate mt-0.5" dir="ltr">
                        {bm.url}
                      </div>
                    </button>
                  ))}
                </div>

                <div className="p-3.5 rounded-xl border border-amber-500/25 bg-amber-500/5 text-xs text-amber-800 dark:text-amber-200 flex items-start gap-2.5">
                  <Info className="w-4 h-4 shrink-0 mt-0.5" />
                  <p>
                    {isAr
                      ? 'ملاحظة تقنية (Limited): العديد من المواقع الخارجية تمنع التضمين داخل iframe عبر سياسة X-Frame-Options/CSP. في حال ظهور شاشة فارغة استخدم رابط الفتح الخارجي.'
                      : 'Browser limitation: many external websites block iframe embedding via X-Frame-Options/CSP. Use the external link action when a site blocks previews.'}
                  </p>
                </div>
              </div>
            </div>
          ) : (
            <div className="flex-1 flex flex-col overflow-hidden">
              <div className="px-3 py-1.5 bg-slate-100/80 dark:bg-slate-900/80 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between text-[11px] text-slate-500">
                <span className="truncate" dir="ltr">
                  {activeTab.url}
                </span>
                <a
                  href={activeTab.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-blue-600 dark:text-blue-400 hover:underline shrink-0 ms-2"
                >
                  <span>{isAr ? 'فتح خارجياً' : 'Open externally'}</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
              </div>
              <iframe
                key={`${activeTab.id}-${activeTab.reloadKey}`}
                title={activeTab.title}
                src={activeTab.url}
                sandbox="allow-scripts allow-forms allow-same-origin allow-popups"
                referrerPolicy="no-referrer"
                className="flex-1 w-full bg-white border-0"
              />
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
