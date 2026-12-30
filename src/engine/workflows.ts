export type WorkflowTriggerType = 'manual' | 'file_created' | 'task_added' | 'schedule_min';
export type WorkflowActionType = 'notify' | 'create_note' | 'add_task' | 'ai_summarize' | 'kernel_log';

export interface WorkflowRule {
  id: string;
  name: string;
  enabled: boolean;
  trigger: WorkflowTriggerType;
  triggerParam?: string; // keyword filter or minutes for schedule_min
  action: WorkflowActionType;
  actionTemplate: string; // supports {{title}}, {{content}}, {{date}}
  lastRunAt: string | null;
  runCount: number;
}

export interface WorkflowLogEntry {
  id: string;
  workflowId: string;
  workflowName: string;
  status: 'ok' | 'err';
  detail: string;
  at: string;
}

const RULES_KEY = 'myos_workflows_v1';
const LOGS_KEY = 'myos_workflow_logs_v1';

export const DEFAULT_WORKFLOWS: WorkflowRule[] = [
  {
    id: 'wf-morning-summary',
    name: 'Morning Focus Brief',
    enabled: true,
    trigger: 'manual',
    action: 'create_note',
    actionTemplate: 'Daily Focus — {{date}}\n- Review top 3 tasks\n- Check calendar\n- Build or improve one app',
    lastRunAt: null,
    runCount: 0,
  },
  {
    id: 'wf-file-notify',
    name: 'Notify on New File',
    enabled: true,
    trigger: 'file_created',
    action: 'notify',
    actionTemplate: 'New file created: {{title}}',
    lastRunAt: null,
    runCount: 0,
  },
  {
    id: 'wf-task-log',
    name: 'Log New Tasks to Kernel',
    enabled: false,
    trigger: 'task_added',
    action: 'kernel_log',
    actionTemplate: 'Task queued: {{title}}',
    lastRunAt: null,
    runCount: 0,
  },
];

function readRules(): WorkflowRule[] {
  try {
    const raw = localStorage.getItem(RULES_KEY);
    if (!raw) return DEFAULT_WORKFLOWS;
    const parsed = JSON.parse(raw) as WorkflowRule[];
    return Array.isArray(parsed) ? parsed : DEFAULT_WORKFLOWS;
  } catch {
    return DEFAULT_WORKFLOWS;
  }
}

function writeRules(rules: WorkflowRule[]): void {
  try {
    localStorage.setItem(RULES_KEY, JSON.stringify(rules));
  } catch {
    // Ignore quota issues
  }
}

function readLogs(): WorkflowLogEntry[] {
  try {
    const raw = localStorage.getItem(LOGS_KEY);
    return raw ? (JSON.parse(raw) as WorkflowLogEntry[]) : [];
  } catch {
    return [];
  }
}

function writeLogs(logs: WorkflowLogEntry[]): void {
  try {
    localStorage.setItem(LOGS_KEY, JSON.stringify(logs.slice(0, 60)));
  } catch {
    // Ignore quota issues
  }
}

export function renderWorkflowTemplate(
  template: string,
  ctx: { title?: string; content?: string }
): string {
  const dateStr = new Date().toISOString().slice(0, 10);
  return template
    .replace(/\{\{title\}\}/g, ctx.title ?? '')
    .replace(/\{\{content\}\}/g, (ctx.content ?? '').slice(0, 1500))
    .replace(/\{\{date\}\}/g, dateStr);
}

export const workflowStore = {
  getRules(): WorkflowRule[] {
    return readRules();
  },

  saveRules(rules: WorkflowRule[]): void {
    writeRules(rules);
  },

  addRule(input: Omit<WorkflowRule, 'id' | 'lastRunAt' | 'runCount'>): WorkflowRule[] {
    const rules = readRules();
    const next: WorkflowRule = {
      ...input,
      id: `wf-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`,
      lastRunAt: null,
      runCount: 0,
    };
    const updated = [next, ...rules].slice(0, 30);
    writeRules(updated);
    return updated;
  },

  toggleRule(id: string): WorkflowRule[] {
    const updated = readRules().map((r) => (r.id === id ? { ...r, enabled: !r.enabled } : r));
    writeRules(updated);
    return updated;
  },

  deleteRule(id: string): WorkflowRule[] {
    const updated = readRules().filter((r) => r.id !== id);
    writeRules(updated);
    return updated;
  },

  markRun(id: string, status: 'ok' | 'err', detail: string): void {
    const rules = readRules();
    let name = id;
    const updated = rules.map((r) => {
      if (r.id !== id) return r;
      name = r.name;
      return { ...r, lastRunAt: new Date().toISOString(), runCount: r.runCount + 1 };
    });
    writeRules(updated);

    const logs = readLogs();
    logs.unshift({
      id: `wl-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`,
      workflowId: id,
      workflowName: name,
      status,
      detail: detail.slice(0, 160),
      at: new Date().toISOString(),
    });
    writeLogs(logs);
  },

  getLogs(): WorkflowLogEntry[] {
    return readLogs();
  },

  clearLogs(): void {
    writeLogs([]);
  },
};
