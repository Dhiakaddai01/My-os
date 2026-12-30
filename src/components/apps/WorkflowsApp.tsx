import React, { useState } from 'react';
import { History, Play, Plus, Trash2, Workflow } from 'lucide-react';
import { useOS } from '../../context/OSContext';
import {
  renderWorkflowTemplate,
  WorkflowActionType,
  WorkflowRule,
  workflowStore,
  WorkflowTriggerType,
} from '../../engine/workflows';
import { kernel } from '../../engine/kernel';
import { transformWithAI } from '../../engine/aiKernel';

export const WorkflowsApp: React.FC<{ windowId: string }> = () => {
  const os = useOS();
  const isAr = os.settings.language === 'ar';
  const label = (ar: string, en: string) => (isAr ? ar : en);

  const [rules, setRules] = useState<WorkflowRule[]>(() => workflowStore.getRules());
  const [logs, setLogs] = useState(() => workflowStore.getLogs());
  const [name, setName] = useState('');
  const [trigger, setTrigger] = useState<WorkflowTriggerType>('manual');
  const [triggerParam, setTriggerParam] = useState('');
  const [action, setAction] = useState<WorkflowActionType>('notify');
  const [template, setTemplate] = useState('Reminder: {{title}} ({{date}})');
  const [runningId, setRunningId] = useState<string | null>(null);

  const refresh = () => {
    setRules(workflowStore.getRules());
    setLogs(workflowStore.getLogs());
  };

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !template.trim()) return;
    workflowStore.addRule({
      name: name.trim(),
      enabled: true,
      trigger,
      triggerParam: triggerParam.trim() || undefined,
      action,
      actionTemplate: template.trim(),
    });
    setName('');
    setTriggerParam('');
    refresh();
  };

  const runRuleNow = async (rule: WorkflowRule) => {
    setRunningId(rule.id);
    const rendered = renderWorkflowTemplate(rule.actionTemplate, {
      title: os.files[0]?.name || 'My-os',
      content: os.tasks.slice(0, 5).map((t) => `- ${t.title}`).join('\n'),
    });
    try {
      if (rule.action === 'notify') {
        os.pushNotification(rule.name, rendered, 'info');
        workflowStore.markRun(rule.id, 'ok', rendered);
      } else if (rule.action === 'create_note') {
        const fileName = `${rule.name.slice(0, 24).replace(/[^\w\u0600-\u06ff-]+/g, '-')}-${Date.now().toString(36).slice(-3)}.txt`;
        os.createFileNode(fileName, 'file', null, rendered);
        workflowStore.markRun(rule.id, 'ok', `Created ${fileName}`);
      } else if (rule.action === 'add_task') {
        os.addTask(rendered.slice(0, 90), 'medium', new Date().toISOString().slice(0, 10));
        workflowStore.markRun(rule.id, 'ok', `Added task: ${rendered.slice(0, 60)}`);
      } else if (rule.action === 'kernel_log') {
        kernel.log('CRON', 'info', `[workflow:${rule.name}] ${rendered}`);
        workflowStore.markRun(rule.id, 'ok', 'Logged to kernel dmesg');
      } else if (rule.action === 'ai_summarize') {
        const res = await transformWithAI({
          text: rendered,
          task: isAr ? 'لخّص النص التالي في نقاط قصيرة.' : 'Summarize concisely in bullet points.',
          systemInstruction: 'You are the My-os workflow automation engine.',
          model: 'gemini-3.5-flash-lite',
        });
        os.pushNotification(`AI: ${rule.name}`, res.output.slice(0, 180), 'success');
        workflowStore.markRun(rule.id, 'ok', res.output.slice(0, 140));
      }
    } catch (err) {
      workflowStore.markRun(rule.id, 'err', err instanceof Error ? err.message : 'Run failed');
    } finally {
      setRunningId(null);
      refresh();
    }
  };

  return (
    <div className="flex-1 flex flex-col overflow-hidden bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100">
      <header className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2 shrink-0 bg-white/80 dark:bg-slate-900/70">
        <div className="flex items-center gap-2">
          <Workflow className="w-4 h-4 text-orange-500" />
          <h2 className="text-sm font-semibold">
            {label('محرك الأتمتة — My-os Workflows', 'My-os Workflows Automation')}
          </h2>
        </div>
        <span className="text-[11px] text-slate-500 font-mono-tabular">
          {rules.filter((r) => r.enabled).length} / {rules.length} active
        </span>
      </header>

      <div className="flex-1 overflow-y-auto os-scroll p-4 space-y-5">
        {/* Rule Builder */}
        <form
          onSubmit={handleCreate}
          className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-3 text-xs"
        >
          <div className="font-semibold text-slate-700 dark:text-slate-200">
            {label('إنشاء قاعدة أتمتة جديدة (عند حدوث X → نفّذ Y)', 'New Rule (When X → Do Y)')}
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={label('اسم القاعدة', 'Rule name')}
              className="h-9 px-3 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 outline-none focus:border-blue-500"
            />
            <select
              value={trigger}
              onChange={(e) => setTrigger(e.target.value as WorkflowTriggerType)}
              className="h-9 px-2.5 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 outline-none"
            >
              <option value="manual">{label('تشغيل يدوي', 'Manual Trigger')}</option>
              <option value="file_created">{label('عند إنشاء ملف', 'On File Created')}</option>
              <option value="task_added">{label('عند إضافة مهمة', 'On Task Added')}</option>
              <option value="schedule_min">{label('جدولة (كل N دقيقة)', 'Every N minutes')}</option>
            </select>
            <select
              value={action}
              onChange={(e) => setAction(e.target.value as WorkflowActionType)}
              className="h-9 px-2.5 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 outline-none"
            >
              <option value="notify">{label('إرسال إشعار', 'Push Notification')}</option>
              <option value="create_note">{label('إنشاء ملاحظة/ملف', 'Create File/Note')}</option>
              <option value="add_task">{label('إضافة مهمة', 'Add Task')}</option>
              <option value="ai_summarize">{label('تلخيص بالذكاء (gemini-3.5-flash-lite)', 'AI Summarize (gemini-3.5-flash-lite)')}</option>
              <option value="kernel_log">{label('تسجيل في dmesg', 'Write Kernel Log')}</option>
            </select>
          </div>
          {trigger === 'schedule_min' && (
            <input
              type="number"
              min={1}
              max={120}
              value={triggerParam}
              onChange={(e) => setTriggerParam(e.target.value)}
              placeholder={label('عدد الدقائق (مثال: 15)', 'Minutes interval (e.g. 15)')}
              className="h-8 w-52 px-3 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 outline-none"
            />
          )}
          <textarea
            rows={2}
            value={template}
            onChange={(e) => setTemplate(e.target.value)}
            placeholder="{{title}}, {{content}}, {{date}}"
            className="w-full p-2.5 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 outline-none resize-none"
          />
          <button
            type="submit"
            className="h-8 px-3.5 rounded-lg text-white font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            style={{ backgroundColor: 'var(--os-accent)' }}
          >
            <Plus className="w-3.5 h-3.5" />
            <span>{label('إضافة القاعدة', 'Add Workflow')}</span>
          </button>
        </form>

        {/* Active Rules */}
        <div className="space-y-2">
          {rules.map((rule) => (
            <div
              key={rule.id}
              className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex flex-wrap items-center justify-between gap-3 text-xs"
            >
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2 font-semibold">
                  <span className="truncate">{rule.name}</span>
                  <span className="text-[10px] font-mono-tabular px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                    {rule.trigger} → {rule.action}
                  </span>
                </div>
                <div className="text-[11px] text-slate-500 mt-0.5 truncate">{rule.actionTemplate}</div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <input
                  type="checkbox"
                  checked={rule.enabled}
                  onChange={() => {
                    workflowStore.toggleRule(rule.id);
                    refresh();
                  }}
                  className="w-4 h-4 accent-blue-600 cursor-pointer"
                />
                <button
                  type="button"
                  disabled={runningId === rule.id}
                  onClick={() => void runRuleNow(rule)}
                  className="h-7 px-2.5 rounded-md bg-emerald-600 hover:bg-emerald-500 text-white font-medium inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
                >
                  <Play className="w-3 h-3" />
                  <span>{label('تشغيل', 'Run')}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    workflowStore.deleteRule(rule.id);
                    refresh();
                  }}
                  className="p-1.5 text-slate-400 hover:text-rose-500 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>

        {/* Execution History */}
        <section className="space-y-2">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-600 dark:text-slate-300">
            <span className="inline-flex items-center gap-1.5">
              <History className="w-3.5 h-3.5" />
              {label('سجل التنفيذ', 'Execution History')}
            </span>
            {logs.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  workflowStore.clearLogs();
                  refresh();
                }}
                className="text-[11px] text-slate-400 hover:text-rose-500 cursor-pointer"
              >
                {label('مسح', 'Clear')}
              </button>
            )}
          </div>
          {logs.length === 0 ? (
            <p className="text-xs text-slate-400">{label('لا يوجد سجل تنفيذ بعد.', 'No workflow runs yet.')}</p>
          ) : (
            <div className="divide-y divide-slate-200 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-xl bg-white dark:bg-slate-900 overflow-hidden text-[11px]">
              {logs.slice(0, 12).map((l) => (
                <div key={l.id} className="px-3 py-2 flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <span className={`font-semibold ${l.status === 'ok' ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-500'}`}>
                      {l.workflowName}
                    </span>
                    <span className="text-slate-500 ms-2 truncate">{l.detail}</span>
                  </div>
                  <span className="text-slate-400 font-mono-tabular shrink-0">
                    {new Date(l.at).toLocaleTimeString()}
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
};
