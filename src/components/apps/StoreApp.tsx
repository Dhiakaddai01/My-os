import React, { useState } from 'react';
import {
  Code2,
  Play,
  Plus,
  Store,
  Trash2,
  Workflow,
} from 'lucide-react';
import { useOS } from '../../context/OSContext';
import { ALL_APP_IDS, APP_REGISTRY, getAppLabel } from '../../engine/appRegistry';
import { AppIcon } from '../AppIcon';

interface AutomationRule {
  id: string;
  name: string;
  trigger: 'manual' | 'morning_check' | 'high_tasks';
  action: 'notify_summary' | 'create_report_file' | 'tile_workspace';
  enabled: boolean;
}

const RULES_KEY = 'myos-local-automation-v1';

const DEFAULT_RULES: AutomationRule[] = [
  { id: 'rule-1', name: 'ملخص المهام والملفات', trigger: 'morning_check', action: 'notify_summary', enabled: true },
  { id: 'rule-2', name: 'إنشاء تقرير حالة يومي', trigger: 'manual', action: 'create_report_file', enabled: true },
  { id: 'rule-3', name: 'ترتيب وتبليط النوافذ', trigger: 'manual', action: 'tile_workspace', enabled: true },
];

export const StoreApp: React.FC<{ windowId: string }> = () => {
  const {
    settings,
    files,
    tasks,
    events,
    plugins,
    togglePlugin,
    openApp,
    createFileNode,
    tileCurrentWorkspace,
    pushNotification,
  } = useOS();
  const isAr = settings.language === 'ar';

  const [tab, setTab] = useState<'store' | 'automation' | 'sdk'>('store');
  const [rules, setRules] = useState<AutomationRule[]>(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(RULES_KEY) || 'null');
      return Array.isArray(saved) ? saved : DEFAULT_RULES;
    } catch {
      return DEFAULT_RULES;
    }
  });
  const [ruleName, setRuleName] = useState('');
  const [ruleAction, setRuleAction] = useState<AutomationRule['action']>('notify_summary');
  const [dryRunPreview, setDryRunPreview] = useState<string | null>(null);
  const [selectedSdkApp, setSelectedSdkApp] = useState(ALL_APP_IDS[0]);

  const persistRules = (next: AutomationRule[]) => {
    setRules(next);
    try {
      localStorage.setItem(RULES_KEY, JSON.stringify(next));
    } catch {
      // Ignore quota
    }
  };

  const simulateRule = (rule: AutomationRule) => {
    const activeFiles = files.filter((f) => !f.trashedAt).length;
    const pendingTasks = tasks.filter((t) => !t.completed).length;
    if (rule.action === 'notify_summary') {
      setDryRunPreview(
        `[Dry-Run] "${rule.name}": سيعرض إشعاراً يحتوي على (${pendingTasks} مهام متبقية، ${activeFiles} ملفات نشطة، ${events.length} مواعيد).`,
      );
    } else if (rule.action === 'create_report_file') {
      setDryRunPreview(
        `[Dry-Run] "${rule.name}": سينشئ ملفاً جديداً في الجذر باسم daily-report-${new Date().toISOString().slice(0, 10)}.md.`,
      );
    } else {
      setDryRunPreview(
        `[Dry-Run] "${rule.name}": سيقوم بتبليط وترتيب النوافذ المفتوحة في مساحة العمل الحالية.`,
      );
    }
  };

  const executeRule = (rule: AutomationRule) => {
    const activeFiles = files.filter((f) => !f.trashedAt).length;
    const pendingTasks = tasks.filter((t) => !t.completed).length;
    if (rule.action === 'notify_summary') {
      pushNotification(
        rule.name,
        `${pendingTasks} tasks · ${activeFiles} files · ${events.length} events`,
        'info',
      );
    } else if (rule.action === 'create_report_file') {
      const name = `daily-report-${new Date().toISOString().slice(0, 10)}.md`;
      const body = `# ${rule.name}\n\n- Pending tasks: ${pendingTasks}\n- Active files: ${activeFiles}\n- Events: ${events.length}\n- Generated: ${new Date().toISOString()}\n`;
      createFileNode(name, 'file', null, body);
      pushNotification(isAr ? 'تم إنشاء التقرير' : 'Report created', name, 'success');
    } else {
      tileCurrentWorkspace();
      pushNotification(isAr ? 'تم تبليط النوافذ' : 'Windows tiled', undefined, 'success');
    }
    setDryRunPreview(null);
  };

  const sdkEntry = APP_REGISTRY[selectedSdkApp];
  const generatedManifest = JSON.stringify(
    {
      id: sdkEntry.id,
      name: sdkEntry.labelEn,
      nameAr: sdkEntry.labelAr,
      version: '1.0.0',
      capabilities: sdkEntry.capabilities,
      associations: sdkEntry.associations,
      allowMultiInstance: sdkEntry.allowMultiInstance,
      sandbox: 'react-lazy-component',
    },
    null,
    2,
  );

  return (
    <div className="flex-1 flex flex-col overflow-hidden bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100">
      <div className="px-4 py-2 border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/50 flex items-center gap-1 shrink-0 overflow-x-auto">
        {([
          ['store', isAr ? 'المتجر والإضافات' : 'Apps & Plugins', Store],
          ['automation', isAr ? 'الأتمتة المحلية (Dry-Run)' : 'Local Automation', Workflow],
          ['sdk', isAr ? 'منصة المطورين وSDK' : 'Developer SDK', Code2],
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

      <div className="flex-1 overflow-y-auto os-scroll p-5 space-y-5">
        {tab === 'store' && (
          <div className="space-y-6 max-w-4xl">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {ALL_APP_IDS.map((id) => {
                const entry = APP_REGISTRY[id];
                return (
                  <div
                    key={id}
                    className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/40 flex flex-col gap-3"
                  >
                    <div className="flex items-center gap-3">
                      <AppIcon appId={id} size="md" />
                      <div className="min-w-0">
                        <div className="text-xs font-semibold truncate">{getAppLabel(id, settings.language)}</div>
                        <div className="text-[10px] text-slate-400 font-mono-tabular">
                          {entry.capabilities.length} {isAr ? 'صلاحية' : 'caps'}
                        </div>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => openApp(id)}
                      className="h-8 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-white dark:hover:bg-slate-800 text-xs font-medium cursor-pointer"
                    >
                      {isAr ? 'فتح التطبيق' : 'Launch'}
                    </button>
                  </div>
                );
              })}
            </div>

            <div className="space-y-2">
              <h3 className="text-sm font-semibold">{isAr ? 'إضافات الأوامر المثبّتة' : 'Installed Terminal Plugins'}</h3>
              <div className="divide-y divide-slate-200 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden text-xs">
                {plugins.map((p) => (
                  <div key={p.id} className="px-4 py-2.5 flex items-center justify-between gap-2">
                    <div>
                      <span className="font-mono-tabular text-blue-600 dark:text-blue-400 font-semibold me-2">
                        {p.command}
                      </span>
                      <span>{p.title}</span>
                    </div>
                    <input
                      type="checkbox"
                      checked={p.enabled}
                      onChange={() => togglePlugin(p.id)}
                      className="w-4 h-4 accent-blue-600 cursor-pointer"
                    />
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {tab === 'automation' && (
          <div className="max-w-2xl space-y-4">
            <div className="p-3.5 rounded-xl border border-blue-500/25 bg-blue-500/5 text-xs text-slate-700 dark:text-slate-300">
              {isAr
                ? 'أتمتة قواعد محلية بالكامل مع وضع معاينة (Dry-Run) وموافقة يدوية قبل التنفيذ. لا تتصل بأي خادم أو واجهة ذكاء اصطناعي خارجية.'
                : 'Fully local rule-based automation with Dry-Run preview and explicit approval. No external AI API calls.'}
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!ruleName.trim()) return;
                persistRules([
                  { id: `rule-${Date.now()}`, name: ruleName.trim(), trigger: 'manual', action: ruleAction, enabled: true },
                  ...rules,
                ]);
                setRuleName('');
              }}
              className="flex flex-wrap gap-2"
            >
              <input
                type="text"
                value={ruleName}
                onChange={(e) => setRuleName(e.target.value)}
                placeholder={isAr ? 'اسم القاعدة...' : 'Rule name...'}
                className="flex-1 min-w-[160px] h-9 px-3 rounded-lg bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs outline-none"
              />
              <select
                value={ruleAction}
                onChange={(e) => setRuleAction(e.target.value as AutomationRule['action'])}
                className="h-9 px-2.5 rounded-lg bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs outline-none"
              >
                <option value="notify_summary">{isAr ? 'إرسال ملخص' : 'Notify summary'}</option>
                <option value="create_report_file">{isAr ? 'إنشاء ملف تقرير' : 'Create report file'}</option>
                <option value="tile_workspace">{isAr ? 'تبليط النوافذ' : 'Tile windows'}</option>
              </select>
              <button
                type="submit"
                className="h-9 px-3 rounded-lg text-white text-xs font-medium flex items-center gap-1 cursor-pointer"
                style={{ backgroundColor: 'var(--os-accent)' }}
              >
                <Plus className="w-3.5 h-3.5" />
                <span>{isAr ? 'إضافة' : 'Add'}</span>
              </button>
            </form>

            {dryRunPreview && (
              <div className="p-3 rounded-xl border border-amber-500/30 bg-amber-500/10 text-xs text-amber-800 dark:text-amber-200 font-mono-tabular">
                {dryRunPreview}
              </div>
            )}

            <div className="space-y-2">
              {rules.map((r) => (
                <div
                  key={r.id}
                  className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 text-xs"
                >
                  <div className="min-w-0">
                    <div className="font-semibold">{r.name}</div>
                    <div className="text-[10px] text-slate-400 font-mono-tabular">{r.action}</div>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => simulateRule(r)}
                      className="h-7 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                    >
                      Dry-Run
                    </button>
                    <button
                      type="button"
                      onClick={() => executeRule(r)}
                      className="h-7 px-2.5 rounded-lg text-white flex items-center gap-1 cursor-pointer"
                      style={{ backgroundColor: 'var(--os-accent)' }}
                    >
                      <Play className="w-3 h-3" />
                      <span>{isAr ? 'تنفيذ' : 'Run'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => persistRules(rules.filter((x) => x.id !== r.id))}
                      className="p-1 text-slate-400 hover:text-rose-500 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {tab === 'sdk' && (
          <div className="max-w-3xl space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-semibold">{isAr ? 'مولّد تعريف التطبيق (Manifest Inspector)' : 'App Manifest Inspector'}</h3>
              <select
                value={selectedSdkApp}
                onChange={(e) => setSelectedSdkApp(e.target.value as typeof selectedSdkApp)}
                className="h-8 px-2.5 rounded-lg bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs outline-none"
              >
                {ALL_APP_IDS.map((id) => (
                  <option key={id} value={id}>
                    {id} — {getAppLabel(id, settings.language)}
                  </option>
                ))}
              </select>
            </div>
            <pre
              dir="ltr"
              className="p-4 rounded-xl bg-slate-950 text-sky-200 text-xs font-mono-tabular overflow-x-auto border border-slate-800"
            >
              {generatedManifest}
            </pre>
            <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 space-y-2 text-xs">
              <div className="font-semibold">{isAr ? 'عقود الأحداث الداخلية (Event Bus)' : 'Internal Event Bus Contracts'}</div>
              <div className="font-mono-tabular text-[11px] text-slate-500 space-y-1" dir="ltr">
                <div>• window:opened — {'{ windowId, appId }'}</div>
                <div>• fs:mutated — {'{ op, nodeId }'}</div>
                <div>• settings:changed — {'{ patch }'}</div>
                <div>• notification:pushed — {'{ level, title }'}</div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
