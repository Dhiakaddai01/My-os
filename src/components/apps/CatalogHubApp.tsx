import React, { useEffect, useMemo, useState } from 'react';
import {
  Box,
  Compass,
  Download,
  ExternalLink,
  FlaskConical,
  GitBranch,
  NotebookPen,
  Plus,
  Search,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { useOS } from '../../context/OSContext';
import { CATALOG_DOMAINS } from '../../data/catalogDomains';
import { getAppLabel } from '../../engine/appRegistry';

interface CatalogFeature {
  id: string;
  d: number;
  t: string;
  p: 'P0' | 'P1' | 'P2' | 'P3';
  r: 'Browser' | 'Limited' | 'Native';
  s: string;
}

interface ContextCapsule {
  id: string;
  name: string;
  note: string;
  fileCount: number;
  taskCount: number;
  createdAt: string;
}

interface DecisionEntry {
  id: string;
  title: string;
  rationale: string;
  createdAt: string;
}

const HUB_KEY = 'myos-innovations-hub-v1';

export const CatalogHubApp: React.FC<{ windowId: string }> = () => {
  const { settings, files, tasks, events, windows, openApp, pushNotification } = useOS();
  const isAr = settings.language === 'ar';

  const [tab, setTab] = useState<'catalog' | 'capsules' | 'decisions' | 'graph' | 'labs'>('catalog');

  // Catalog 1000 state
  const [features, setFeatures] = useState<CatalogFeature[]>([]);
  const [loadingCatalog, setLoadingCatalog] = useState(false);
  const [query, setQuery] = useState('');
  const [domainFilter, setDomainFilter] = useState<number | 'all'>('all');
  const [prioFilter, setPrioFilter] = useState<'all' | 'P0' | 'P1' | 'P2' | 'P3'>('all');
  const [runtimeFilter, setRuntimeFilter] = useState<'all' | 'Browser' | 'Limited' | 'Native'>('all');
  const [visibleLimit, setVisibleLimit] = useState(60);

  // Innovations state
  const [capsules, setCapsules] = useState<ContextCapsule[]>(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(HUB_KEY) || '{}');
      return Array.isArray(saved.capsules) ? saved.capsules : [];
    } catch {
      return [];
    }
  });
  const [decisions, setDecisions] = useState<DecisionEntry[]>(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(HUB_KEY) || '{}');
      return Array.isArray(saved.decisions) ? saved.decisions : [];
    } catch {
      return [];
    }
  });
  const [labs, setLabs] = useState<Record<string, boolean>>(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(HUB_KEY) || '{}');
      return saved.labs && typeof saved.labs === 'object' ? saved.labs : { compactCards: false, autoFocusHint: true };
    } catch {
      return { compactCards: false, autoFocusHint: true };
    }
  });
  const [capsuleName, setCapsuleName] = useState('');
  const [capsuleNote, setCapsuleNote] = useState('');
  const [decisionTitle, setDecisionTitle] = useState('');
  const [decisionRationale, setDecisionRationale] = useState('');

  useEffect(() => {
    try {
      localStorage.setItem(HUB_KEY, JSON.stringify({ capsules, decisions, labs }));
    } catch {
      // Ignore quota
    }
  }, [capsules, decisions, labs]);

  useEffect(() => {
    if (features.length > 0) return;
    setLoadingCatalog(true);
    fetch(`${import.meta.env.BASE_URL}assets/catalog-1000.json`)
      .then((res) => res.json())
      .then((data: CatalogFeature[]) => {
        if (Array.isArray(data)) setFeatures(data);
      })
      .catch(() => {
        pushNotification(isAr ? 'تعذّر تحميل ملف الكتالوج' : 'Failed to load catalog JSON', undefined, 'error');
      })
      .finally(() => setLoadingCatalog(false));
  }, [features.length, isAr, pushNotification]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return features.filter((item) => {
      if (domainFilter !== 'all' && item.d !== domainFilter) return false;
      if (prioFilter !== 'all' && item.p !== prioFilter) return false;
      if (runtimeFilter !== 'all' && item.r !== runtimeFilter) return false;
      if (q && !`${item.id} ${item.t} ${item.s}`.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [features, query, domainFilter, prioFilter, runtimeFilter]);

  const activeFiles = files.filter((f) => !f.trashedAt);
  const pendingTasks = tasks.filter((t) => !t.completed);

  const exportCapsules = () => {
    const blob = new Blob([JSON.stringify({ capsules, decisions, exportedAt: new Date().toISOString() }, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `myos-hub-export-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="flex-1 flex flex-col overflow-hidden bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100">
      <div className="px-4 py-2 border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/50 flex items-center gap-1 overflow-x-auto os-scroll shrink-0">
        {([
          ['catalog', isAr ? 'كتالوج الـ 1000 ميزة' : '1000-Feature Catalog', Compass],
          ['capsules', isAr ? 'كبسولات السياق' : 'Context Capsules', Box],
          ['decisions', isAr ? 'دفتر القرارات' : 'Decision Journal', NotebookPen],
          ['graph', isAr ? 'خريطة العلاقات' : 'Relationship Map', GitBranch],
          ['labs', isAr ? 'مركز التجارب' : 'Experiments', FlaskConical],
        ] as const).map(([id, label, Icon]) => (
          <button
            key={id}
            type="button"
            onClick={() => setTab(id)}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${
              tab === id ? 'text-white' : 'text-slate-600 dark:text-slate-400 hover:bg-slate-200/70 dark:hover:bg-slate-800'
            }`}
            style={tab === id ? { backgroundColor: 'var(--os-accent)' } : undefined}
          >
            <Icon className="w-3.5 h-3.5" />
            <span>{label}</span>
          </button>
        ))}
      </div>

      {/* 1000 FEATURE CATALOG TAB */}
      {tab === 'catalog' && (
        <div className="flex-1 flex flex-col overflow-hidden">
          <div className="p-3 border-b border-slate-200 dark:border-slate-800 space-y-2.5 shrink-0 bg-slate-50/40 dark:bg-slate-900/30">
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative flex-1 min-w-[180px]">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute start-2.5 top-2.5" />
                <input
                  type="text"
                  value={query}
                  onChange={(e) => {
                    setQuery(e.target.value);
                    setVisibleLimit(60);
                  }}
                  placeholder={isAr ? 'ابحث في 1000 ميزة (الرقم أو العنوان أو المجال)...' : 'Search all 1000 features...'}
                  className="w-full h-8 ps-8 pe-3 rounded-lg bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-xs outline-none focus:border-blue-500"
                />
              </div>
              <select
                value={domainFilter}
                onChange={(e) => {
                  setDomainFilter(e.target.value === 'all' ? 'all' : Number(e.target.value));
                  setVisibleLimit(60);
                }}
                className="h-8 px-2 rounded-lg bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-xs outline-none max-w-[210px]"
              >
                <option value="all">{isAr ? 'كل المجالات (25)' : 'All 25 Domains'}</option>
                {CATALOG_DOMAINS.map((d) => (
                  <option key={d.index} value={d.index}>
                    {d.range} — {isAr ? d.nameAr : d.nameEn}
                  </option>
                ))}
              </select>
              <select
                value={prioFilter}
                onChange={(e) => setPrioFilter(e.target.value as typeof prioFilter)}
                className="h-8 px-2 rounded-lg bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-xs outline-none"
              >
                <option value="all">{isAr ? 'كل الأولويات' : 'All Priorities'}</option>
                <option value="P0">P0</option>
                <option value="P1">P1</option>
                <option value="P2">P2</option>
                <option value="P3">P3</option>
              </select>
              <select
                value={runtimeFilter}
                onChange={(e) => setRuntimeFilter(e.target.value as typeof runtimeFilter)}
                className="h-8 px-2 rounded-lg bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-xs outline-none"
              >
                <option value="all">{isAr ? 'كل البيئات' : 'All Runtimes'}</option>
                <option value="Browser">Browser</option>
                <option value="Limited">Limited</option>
                <option value="Native">Native</option>
              </select>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500">
              <span>
                {isAr
                  ? `عرض ${Math.min(visibleLimit, filtered.length)} من ${filtered.length} نتيجة (إجمالي الكتالوج: ${features.length})`
                  : `Showing ${Math.min(visibleLimit, filtered.length)} of ${filtered.length} results (Total: ${features.length})`}
              </span>
              <div className="flex items-center gap-2 font-mono-tabular">
                <span className="text-emerald-600 dark:text-emerald-400">Browser: 856</span>
                <span className="text-amber-600 dark:text-amber-400">Limited: 119</span>
                <span className="text-rose-600 dark:text-rose-400">Native: 25</span>
              </div>
            </div>
          </div>

          <div className="flex-1 overflow-y-auto os-scroll p-4 space-y-2.5">
            {loadingCatalog ? (
              <div className="py-12 text-center text-xs text-slate-400">
                {isAr ? 'جارٍ تحميل فهرس الـ 1000 ميزة...' : 'Loading 1000-feature index...'}
              </div>
            ) : (
              <>
                <div className={labs.compactCards ? 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2' : 'grid grid-cols-1 md:grid-cols-2 gap-2.5'}>
                  {filtered.slice(0, visibleLimit).map((item) => {
                    const dom = CATALOG_DOMAINS[item.d];
                    return (
                      <div
                        key={item.id}
                        className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/40 flex flex-col gap-2 text-xs"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <span className="font-mono-tabular text-[10px] text-blue-600 dark:text-blue-400 font-semibold me-1.5">
                              #{item.id}
                            </span>
                            <span className="font-semibold">{item.t}</span>
                          </div>
                          <div className="flex items-center gap-1 shrink-0 text-[10px] font-mono-tabular">
                            <span className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 font-semibold">
                              {item.p}
                            </span>
                            <span
                              className={`px-1.5 py-0.5 rounded font-medium ${
                                item.r === 'Browser'
                                  ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                                  : item.r === 'Limited'
                                    ? 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
                                    : 'bg-rose-500/15 text-rose-700 dark:text-rose-300'
                              }`}
                            >
                              {item.r}
                            </span>
                          </div>
                        </div>
                        {!labs.compactCards && (
                          <p className="text-[11px] text-slate-500 dark:text-slate-400 line-clamp-2 leading-relaxed">
                            {item.s}
                          </p>
                        )}
                        {dom && (
                          <div className="pt-1 flex items-center justify-between gap-2 border-t border-slate-100 dark:border-slate-800/70">
                            <span className="text-[10px] text-slate-400 truncate">
                              {isAr ? dom.nameAr : dom.nameEn}
                            </span>
                            <button
                              type="button"
                              onClick={() => openApp(dom.appId)}
                              className="inline-flex items-center gap-1 text-[10px] font-medium text-blue-600 dark:text-blue-400 hover:underline shrink-0 cursor-pointer"
                            >
                              <span>{getAppLabel(dom.appId, settings.language)}</span>
                              <ExternalLink className="w-2.5 h-2.5" />
                            </button>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
                {filtered.length > visibleLimit && (
                  <div className="flex justify-center pt-2">
                    <button
                      type="button"
                      onClick={() => setVisibleLimit((n) => n + 80)}
                      className="px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                    >
                      {isAr ? 'تحميل المزيد' : 'Load more'} ({filtered.length - visibleLimit})
                    </button>
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      )}

      {/* CONTEXT CAPSULES */}
      {tab === 'capsules' && (
        <div className="flex-1 overflow-y-auto os-scroll p-5 space-y-5 max-w-3xl">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold">{isAr ? 'كبسولات سياق العمل' : 'Work Context Capsules'}</h3>
            <button
              type="button"
              onClick={exportCapsules}
              className="h-8 px-3 rounded-lg border border-slate-200 dark:border-slate-700 text-xs flex items-center gap-1.5 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>{isAr ? 'تصدير JSON' : 'Export JSON'}</span>
            </button>
          </div>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!capsuleName.trim()) return;
              setCapsules((prev) => [
                {
                  id: `cap-${Date.now()}`,
                  name: capsuleName.trim(),
                  note: capsuleNote.trim(),
                  fileCount: activeFiles.length,
                  taskCount: pendingTasks.length,
                  createdAt: new Date().toISOString(),
                },
                ...prev,
              ]);
              setCapsuleName('');
              setCapsuleNote('');
              pushNotification(isAr ? 'تم إنشاء كبسولة سياق عمل' : 'Context capsule created', undefined, 'success');
            }}
            className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/40 space-y-2.5"
          >
            <input
              type="text"
              value={capsuleName}
              onChange={(e) => setCapsuleName(e.target.value)}
              placeholder={isAr ? 'اسم الكبسولة (مثال: إطلاق الإصدار القادم)...' : 'Capsule name...'}
              className="w-full h-9 px-3 rounded-lg bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-xs outline-none"
            />
            <textarea
              value={capsuleNote}
              onChange={(e) => setCapsuleNote(e.target.value)}
              rows={2}
              placeholder={isAr ? 'وصف السياق والملفات المرتبطة...' : 'Describe linked context...'}
              className="w-full p-2.5 rounded-lg bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-xs outline-none resize-none"
            />
            <button
              type="submit"
              className="h-8 px-3.5 rounded-lg text-white text-xs font-medium flex items-center gap-1.5 cursor-pointer"
              style={{ backgroundColor: 'var(--os-accent)' }}
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{isAr ? 'تجميد وحفظ الكبسولة' : 'Freeze Capsule'}</span>
            </button>
          </form>

          <div className="space-y-2">
            {capsules.length === 0 ? (
              <p className="text-xs text-slate-400">{isAr ? 'لا توجد كبسولات محفوظة بعد.' : 'No capsules saved yet.'}</p>
            ) : (
              capsules.map((c) => (
                <div key={c.id} className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 flex items-start justify-between gap-2 text-xs">
                  <div className="space-y-1">
                    <div className="font-semibold">{c.name}</div>
                    {c.note && <p className="text-slate-500">{c.note}</p>}
                    <div className="text-[10px] text-slate-400 font-mono-tabular">
                      {c.fileCount} files · {c.taskCount} tasks · {new Date(c.createdAt).toLocaleDateString()}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setCapsules((prev) => prev.filter((x) => x.id !== c.id))}
                    className="p-1 text-slate-400 hover:text-rose-500 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* DECISION JOURNAL */}
      {tab === 'decisions' && (
        <div className="flex-1 overflow-y-auto os-scroll p-5 space-y-5 max-w-3xl">
          <h3 className="text-sm font-semibold">{isAr ? 'دفتر القرارات التقنية والشخصية' : 'Decision Journal'}</h3>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!decisionTitle.trim()) return;
              setDecisions((prev) => [
                {
                  id: `dec-${Date.now()}`,
                  title: decisionTitle.trim(),
                  rationale: decisionRationale.trim(),
                  createdAt: new Date().toISOString(),
                },
                ...prev,
              ]);
              setDecisionTitle('');
              setDecisionRationale('');
            }}
            className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/40 space-y-2.5"
          >
            <input
              type="text"
              value={decisionTitle}
              onChange={(e) => setDecisionTitle(e.target.value)}
              placeholder={isAr ? 'عنوان القرار...' : 'Decision title...'}
              className="w-full h-9 px-3 rounded-lg bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-xs outline-none"
            />
            <textarea
              value={decisionRationale}
              onChange={(e) => setDecisionRationale(e.target.value)}
              rows={3}
              placeholder={isAr ? 'السبب والبدائل التي تم تقييمها...' : 'Rationale and alternatives considered...'}
              className="w-full p-2.5 rounded-lg bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-xs outline-none resize-none"
            />
            <button
              type="submit"
              className="h-8 px-3.5 rounded-lg text-white text-xs font-medium flex items-center gap-1.5 cursor-pointer"
              style={{ backgroundColor: 'var(--os-accent)' }}
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{isAr ? 'توثيق القرار' : 'Record Decision'}</span>
            </button>
          </form>

          <div className="space-y-2">
            {decisions.map((d) => (
              <div key={d.id} className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 flex items-start justify-between gap-2 text-xs">
                <div className="space-y-1">
                  <div className="font-semibold">{d.title}</div>
                  <p className="text-slate-500">{d.rationale}</p>
                  <div className="text-[10px] text-slate-400 font-mono-tabular">
                    {new Date(d.createdAt).toLocaleString()}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setDecisions((prev) => prev.filter((x) => x.id !== d.id))}
                  className="p-1 text-slate-400 hover:text-rose-500 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* RELATIONSHIP MAP */}
      {tab === 'graph' && (
        <div className="flex-1 overflow-y-auto os-scroll p-5 flex flex-col items-center gap-4">
          <h3 className="text-sm font-semibold">{isAr ? 'خريطة العلاقات الحية بين عناصر My-os' : 'Live Relationship Map'}</h3>
          <svg viewBox="0 0 640 340" className="w-full max-w-2xl rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/60">
            <line x1="320" y1="170" x2="120" y2="85" stroke="#60a5fa" strokeWidth="2" strokeOpacity="0.6" />
            <line x1="320" y1="170" x2="520" y2="85" stroke="#34d399" strokeWidth="2" strokeOpacity="0.6" />
            <line x1="320" y1="170" x2="120" y2="255" stroke="#f59e0b" strokeWidth="2" strokeOpacity="0.6" />
            <line x1="320" y1="170" x2="520" y2="255" stroke="#a78bfa" strokeWidth="2" strokeOpacity="0.6" />
            <line x1="320" y1="170" x2="320" y2="52" stroke="#f43f5e" strokeWidth="2" strokeOpacity="0.6" />

            <circle cx="320" cy="170" r="46" fill="#0f172a" stroke="#38bdf8" strokeWidth="3" />
            <text x="320" y="167" textAnchor="middle" fill="#ffffff" fontSize="13" fontWeight="700">My-os</text>
            <text x="320" y="185" textAnchor="middle" fill="#93c5fd" fontSize="10">{windows.length} win</text>

            <g className="cursor-pointer" onClick={() => openApp('files')}>
              <circle cx="120" cy="85" r="34" fill="#1e3a8a" />
              <text x="120" y="82" textAnchor="middle" fill="#fff" fontSize="11" fontWeight="600">Files</text>
              <text x="120" y="98" textAnchor="middle" fill="#bfdbfe" fontSize="10">{activeFiles.length}</text>
            </g>
            <g className="cursor-pointer" onClick={() => openApp('tasks')}>
              <circle cx="520" cy="85" r="34" fill="#065f46" />
              <text x="520" y="82" textAnchor="middle" fill="#fff" fontSize="11" fontWeight="600">Tasks</text>
              <text x="520" y="98" textAnchor="middle" fill="#a7f3d0" fontSize="10">{pendingTasks.length}</text>
            </g>
            <g className="cursor-pointer" onClick={() => openApp('calendar')}>
              <circle cx="320" cy="52" r="29" fill="#9f1239" />
              <text x="320" y="49" textAnchor="middle" fill="#fff" fontSize="10" fontWeight="600">Events</text>
              <text x="320" y="64" textAnchor="middle" fill="#fecdd3" fontSize="10">{events.length}</text>
            </g>
            <g className="cursor-pointer" onClick={() => setTab('capsules')}>
              <circle cx="120" cy="255" r="34" fill="#92400e" />
              <text x="120" y="252" textAnchor="middle" fill="#fff" fontSize="11" fontWeight="600">Capsules</text>
              <text x="120" y="268" textAnchor="middle" fill="#fde68a" fontSize="10">{capsules.length}</text>
            </g>
            <g className="cursor-pointer" onClick={() => setTab('decisions')}>
              <circle cx="520" cy="255" r="34" fill="#5b21b6" />
              <text x="520" y="252" textAnchor="middle" fill="#fff" fontSize="11" fontWeight="600">Decisions</text>
              <text x="520" y="268" textAnchor="middle" fill="#ddd6fe" fontSize="10">{decisions.length}</text>
            </g>
          </svg>
        </div>
      )}

      {/* EXPERIMENTS / LABS */}
      {tab === 'labs' && (
        <div className="flex-1 overflow-y-auto os-scroll p-5 space-y-4 max-w-2xl">
          <div className="flex items-center gap-2 text-sm font-semibold">
            <Sparkles className="w-4 h-4 text-blue-500" />
            <span>{isAr ? 'مركز التجارب والميزات الاختيارية' : 'Experiment Center'}</span>
          </div>
          <div className="divide-y divide-slate-200 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden text-xs">
            <label className="px-4 py-3 flex items-center justify-between gap-3 cursor-pointer">
              <div>
                <div className="font-semibold">{isAr ? 'البطاقات المضغوطة في الكتالوج' : 'Compact Catalog Cards'}</div>
                <div className="text-[11px] text-slate-500">
                  {isAr ? 'عرض 3 أعمدة مضغوطة لتصفح أسرع لـ 1000 ميزة.' : 'Show compact 3-column grid for faster browsing.'}
                </div>
              </div>
              <input
                type="checkbox"
                checked={Boolean(labs.compactCards)}
                onChange={(e) => setLabs((prev) => ({ ...prev, compactCards: e.target.checked }))}
                className="w-4 h-4 accent-blue-600 cursor-pointer"
              />
            </label>
            <label className="px-4 py-3 flex items-center justify-between gap-3 cursor-pointer">
              <div>
                <div className="font-semibold">{isAr ? 'تلميحات التركيز الذكية' : 'Smart Focus Hints'}</div>
                <div className="text-[11px] text-slate-500">
                  {isAr ? 'إظهار روابط مباشرة للتطبيقات المرتبطة بكل بند في الكتالوج.' : 'Show direct app launch links inside catalog items.'}
                </div>
              </div>
              <input
                type="checkbox"
                checked={Boolean(labs.autoFocusHint)}
                onChange={(e) => setLabs((prev) => ({ ...prev, autoFocusHint: e.target.checked }))}
                className="w-4 h-4 accent-blue-600 cursor-pointer"
              />
            </label>
          </div>
        </div>
      )}
    </div>
  );
};
