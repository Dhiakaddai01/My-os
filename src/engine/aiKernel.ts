import { CalendarEvent, FileNode, OSSettings, TaskItem, WindowState } from '../types';

export type AIModelChoice = 'gemini-3.5-flash-lite';
export type AIThinkingLevel = 'low' | 'medium' | 'high';
export type AIPersonaMode = 'twin' | 'advisor' | 'concise';

export interface AIPersonaProfile {
  displayName: string;
  role: string;
  tone: string;
  writingStyle: string;
  priorities: string;
  decisionRules: string;
}

export interface AIMemoryItem {
  id: string;
  title: string;
  content: string;
  category: 'preference' | 'project' | 'rule' | 'fact';
  enabled: boolean;
  createdAt: string;
}

export interface AIAuditEntry {
  id: string;
  createdAt: string;
  model: string;
  endpoint: 'stream' | 'agent' | 'transform';
  contextSummary: string;
  actionsProposed: number;
  actionsApproved: number;
  approxTokens: number;
  status: 'ok' | 'error' | 'blocked';
  error?: string;
}

export interface AIProposedAction {
  id: string;
  type:
    | 'create_file'
    | 'update_file'
    | 'create_task'
    | 'toggle_task'
    | 'create_event'
    | 'open_app'
    | 'tile_windows'
    | 'switch_workspace'
    | 'notify'
    | 'set_theme'
    | 'set_language';
  summary: string;
  payloadJson: string;
  status: 'pending' | 'approved' | 'rejected';
}

export interface AIUsageStats {
  date: string;
  requests: number;
  approxTokens: number;
}

export interface AIConfigState {
  model: AIModelChoice;
  thinkingLevel: AIThinkingLevel;
  localOnly: boolean;
  personaMode: AIPersonaMode;
  dailyTokenLimit: number;
  usage: AIUsageStats;
  persona: AIPersonaProfile;
  memories: AIMemoryItem[];
  privateFileIds: string[];
  auditLog: AIAuditEntry[];
}

export interface AIModelInfo {
  id: string;
  labelAr: string;
  labelEn: string;
  tier: string;
  bestForAr: string;
  bestForEn: string;
}

export interface AIStatusResponse {
  configured: boolean;
  mode: string;
  models: AIModelInfo[];
}

const STORAGE_KEY = 'myos-ai-twin-state-v1';

export function todayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

export function estimateTokens(text: string): number {
  return Math.max(1, Math.ceil(text.length / 4));
}

export function getDefaultAIConfig(userName = 'المستخدم'): AIConfigState {
  return {
    model: 'gemini-3.5-flash-lite',
    thinkingLevel: 'low',
    localOnly: false,
    personaMode: 'twin',
    dailyTokenLimit: 120_000,
    usage: { date: todayIso(), requests: 0, approxTokens: 0 },
    persona: {
      displayName: userName,
      role: 'مؤسس ومطوّر ومنظّم أعمال شخصية',
      tone: 'مباشر، واضح، عملي، وهادئ',
      writingStyle: 'جمل قصيرة ومنظمة بنقاط واضحة دون حشو أو مبالغة.',
      priorities: 'الإنجاز العملي، البساطة، جودة التفاصيل، وحماية الخصوصية.',
      decisionRules: 'فضّل الحل الأبسط القابل للتنفيذ فوراً مع إمكانية التراجع.',
    },
    memories: [
      {
        id: 'mem-1',
        title: 'بيئة عملي',
        content: 'أستخدم My-os كنظام تشغيل شخصي محلي لإدارة ملفاتي ومهامي ومواعيدي ومشاريعي.',
        category: 'preference',
        enabled: true,
        createdAt: new Date().toISOString(),
      },
      {
        id: 'mem-2',
        title: 'قاعدة الخصوصية',
        content: 'لا ترسل أو تطلب أي محتوى من خزنة الأمان (Security Vault) أو الملفات الموسومة خاصة.',
        category: 'rule',
        enabled: true,
        createdAt: new Date().toISOString(),
      },
    ],
    privateFileIds: [],
    auditLog: [],
  };
}

export function loadAIConfig(userName?: string): AIConfigState {
  const def = getDefaultAIConfig(userName);
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return def;
    const parsed = JSON.parse(raw) as Partial<AIConfigState>;
    const usage =
      parsed.usage && parsed.usage.date === todayIso()
        ? parsed.usage
        : { date: todayIso(), requests: 0, approxTokens: 0 };
    return {
      ...def,
      ...parsed,
      model: 'gemini-3.5-flash-lite',
      usage,
      persona: { ...def.persona, ...(parsed.persona ?? {}) },
      memories: Array.isArray(parsed.memories) ? parsed.memories : def.memories,
      privateFileIds: Array.isArray(parsed.privateFileIds) ? parsed.privateFileIds : [],
      auditLog: Array.isArray(parsed.auditLog) ? parsed.auditLog.slice(0, 80) : [],
    };
  } catch {
    return def;
  }
}

export function saveAIConfig(config: AIConfigState): void {
  try {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        ...config,
        auditLog: config.auditLog.slice(0, 80),
      }),
    );
  } catch {
    // Ignore storage quota errors
  }
}

export function buildPersonaSystemInstruction(
  config: AIConfigState,
  language: OSSettings['language'],
  mode: 'chat' | 'agent' | 'transform',
): string {
  const langName = language === 'ar' ? 'Arabic' : language === 'fr' ? 'French' : 'English';
  const enabledMemories = config.memories
    .filter((m) => m.enabled)
    .map((m) => `- [${m.category}] ${m.title}: ${m.content}`)
    .join('\n');

  const modeDirective =
    config.personaMode === 'advisor'
      ? 'Act as a sharp personal advisor modeled on the user values: challenge weak assumptions politely and propose better alternatives.'
      : config.personaMode === 'concise'
        ? 'Be ultra-concise. Answer in tight bullet points or 2-3 sentences max.'
        : 'Act as the user’s digital twin: think, plan, prioritize, and write in their exact style, voice, and decision rules.';

  const agentDirective =
    mode === 'agent'
      ? `
You are integrated into My-os, a browser-based personal operating system.
When the user asks to create/update files, add tasks, toggle tasks, schedule events, open apps, tile windows, switch desktops, send notifications, or change theme/language, propose concrete actions inside proposedActions.
Valid appIds: files, notes, tasks, terminal, calendar, calculator, paint, clock, taskmanager, settings, browser, studio, media, vault, focus, store, hub, twin, doctor, factory.
Never propose destructive deletion actions. All actions require human approval before execution.
For payloadJson, always return a valid JSON object string matching the action type:
- create_file: {"name":"file.md","content":"..."}
- update_file: {"id":"existing-id","content":"..."}
- create_task: {"title":"...","priority":"high|medium|low","dueDate":"YYYY-MM-DD"}
- toggle_task: {"id":"task-id"}
- create_event: {"title":"...","date":"YYYY-MM-DD","time":"HH:MM","notes":"..."}
- open_app: {"appId":"notes"}
- tile_windows: {}
- switch_workspace: {"index":1}
- notify: {"title":"...","body":"..."}
- set_theme: {"theme":"light|dark"}
- set_language: {"language":"ar|en|fr"}
`
      : '';

  return `You are the core intelligence of My-os for "${config.persona.displayName}".
Default response language: ${langName} (unless the user writes in another language).
${modeDirective}

[Persona Profile]
- Role: ${config.persona.role}
- Tone: ${config.persona.tone}
- Writing style: ${config.persona.writingStyle}
- Priorities: ${config.persona.priorities}
- Decision rules: ${config.persona.decisionRules}

[User Approved Local Memories]
${enabledMemories || '(none)'}

[Privacy Boundary]
- Never ask for or assume access to Security Vault contents or files marked private.
${agentDirective}`.trim();
}

export function buildOSContext(params: {
  files: FileNode[];
  tasks: TaskItem[];
  events: CalendarEvent[];
  windows: WindowState[];
  settings: OSSettings;
  privateFileIds: string[];
}): { contextText: string; summary: string } {
  const privateSet = new Set(params.privateFileIds);
  const safeFiles = params.files
    .filter((f) => !f.trashedAt && f.type === 'file' && !privateSet.has(f.id))
    .slice(0, 12);
  const excludedCount = params.files.filter((f) => !f.trashedAt && f.type === 'file' && privateSet.has(f.id)).length;
  const openTasks = params.tasks.filter((t) => !t.completed).slice(0, 15);
  const upcomingEvents = params.events.slice(0, 10);
  const openApps = Array.from(new Set(params.windows.map((w) => w.appId)));

  const lines = [
    `Date: ${todayIso()} | Theme: ${params.settings.theme} | Language: ${params.settings.language}`,
    `Open Apps: ${openApps.join(', ') || 'none'}`,
    `Active Tasks (${openTasks.length}):`,
    ...openTasks.map((t) => `- [id:${t.id}] (${t.priority}) ${t.title} [due:${t.dueDate}]`),
    `Calendar Events (${upcomingEvents.length}):`,
    ...upcomingEvents.map((e) => `- ${e.date} ${e.time}: ${e.title}`),
    `Accessible Files (${safeFiles.length}, ${excludedCount} private excluded, Vault isolated):`,
    ...safeFiles.map(
      (f) => `- [id:${f.id}] ${f.name}: ${(f.content ?? '').replace(/\s+/g, ' ').slice(0, 140)}`,
    ),
  ];

  return {
    contextText: lines.join('\n'),
    summary: `${safeFiles.length} files (${excludedCount} private excluded), ${openTasks.length} tasks, ${upcomingEvents.length} events`,
  };
}

export async function fetchAIStatus(): Promise<AIStatusResponse> {
  try {
    const res = await fetch('/api/ai/status');
    if (!res.ok) return { configured: false, mode: 'static-unavailable', models: [] };
    return (await res.json()) as AIStatusResponse;
  } catch {
    return { configured: false, mode: 'offline-or-static', models: [] };
  }
}

export async function streamAIChat(params: {
  prompt: string;
  systemInstruction: string;
  model: AIModelChoice;
  thinkingLevel: AIThinkingLevel;
  history: Array<{ role: 'user' | 'assistant'; content: string }>;
  signal?: AbortSignal;
  onMeta?: (meta: { model: string; thinkingLevel: string }) => void;
  onDelta: (text: string) => void;
}): Promise<{ model: string; fullText: string }> {
  const res = await fetch('/api/ai/stream', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    signal: params.signal,
    body: JSON.stringify({
      prompt: params.prompt,
      systemInstruction: params.systemInstruction,
      model: params.model,
      thinkingLevel: params.thinkingLevel,
      history: params.history,
    }),
  });

  if (!res.ok) {
    let msg = `HTTP ${res.status}`;
    try {
      const data = await res.json();
      if (data?.error) msg = String(data.error);
    } catch {
      // ignore
    }
    throw new Error(msg);
  }

  const reader = res.body?.getReader();
  if (!reader) throw new Error('Streaming not supported in this browser.');

  const decoder = new TextDecoder();
  let buffer = '';
  let resolvedModel: string = params.model;
  let fullText = '';

  let sawDone = false;

  const processChunk = (chunk: string) => {
    const lines = chunk.split(/\r?\n/);
    let eventName = 'message';
    const dataLines: string[] = [];
    for (const line of lines) {
      if (line.startsWith('event:')) eventName = line.slice(6).trim();
      else if (line.startsWith('data:')) dataLines.push(line.slice(5).trim());
    }
    const dataStr = dataLines.join('\n');
    if (!dataStr) return;

    let payload: Record<string, unknown> = {};
    try {
      payload = JSON.parse(dataStr) as Record<string, unknown>;
    } catch {
      return;
    }

    if (eventName === 'meta') {
      if (typeof payload.model === 'string') resolvedModel = payload.model;
      params.onMeta?.({
        model: resolvedModel,
        thinkingLevel: typeof payload.thinkingLevel === 'string' ? payload.thinkingLevel : 'default',
      });
    } else if (eventName === 'delta' && typeof payload.text === 'string' && payload.text) {
      fullText += payload.text;
      params.onDelta(payload.text);
    } else if (eventName === 'error') {
      throw new Error(typeof payload.error === 'string' ? payload.error : 'AI stream error');
    } else if (eventName === 'done') {
      sawDone = true;
      if (typeof payload.model === 'string') resolvedModel = payload.model;
    }
  };

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });

    const chunks = buffer.split(/\r?\n\r?\n/);
    buffer = chunks.pop() ?? '';

    for (const chunk of chunks) {
      processChunk(chunk);
    }
  }

  if (buffer.trim()) {
    processChunk(buffer);
  }

  if (!fullText.trim()) {
    throw new Error(
      sawDone
        ? 'لم يُرجع النموذج نصاً في هذه الاستجابة.'
        : 'انقطع البث المباشر قبل وصول الرد من الخادم.',
    );
  }

  return { model: resolvedModel, fullText };
}

export async function planAgentActions(params: {
  prompt: string;
  systemInstruction: string;
  contextText: string;
  model: AIModelChoice;
  thinkingLevel: AIThinkingLevel;
  signal?: AbortSignal;
}): Promise<{
  model: string;
  reply: string;
  reasoningSummary: string;
  proposedActions: AIProposedAction[];
}> {
  const res = await fetch('/api/ai/agent', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    signal: params.signal,
    body: JSON.stringify({
      prompt: params.prompt,
      systemInstruction: params.systemInstruction,
      contextText: params.contextText,
      model: params.model,
      thinkingLevel: params.thinkingLevel,
    }),
  });

  const data = await res.json();
  if (!res.ok) {
    throw new Error(data?.error || `HTTP ${res.status}`);
  }

  const actions: AIProposedAction[] = (Array.isArray(data.proposedActions) ? data.proposedActions : []).map(
    (a: { type: string; summary: string; payloadJson: string }, idx: number) => ({
      id: `act-${Date.now()}-${idx}`,
      type: a.type as AIProposedAction['type'],
      summary: a.summary || a.type,
      payloadJson: a.payloadJson || '{}',
      status: 'pending',
    }),
  );

  return {
    model: data.model || params.model,
    reply: data.reply || '',
    reasoningSummary: data.reasoningSummary || '',
    proposedActions: actions,
  };
}

export async function transformWithAI(params: {
  text: string;
  task: string;
  systemInstruction: string;
  model: AIModelChoice;
}): Promise<{ model: string; output: string }> {
  const res = await fetch('/api/ai/transform', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ ...params, model: 'gemini-3.5-flash-lite' }),
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data?.error || `HTTP ${res.status}`);
  }
  return { model: data.model || 'gemini-3.5-flash-lite', output: data.output || '' };
}

export interface GeneratedAppDraft {
  nameAr: string;
  nameEn: string;
  descriptionAr: string;
  descriptionEn: string;
  icon: string;
  color: string;
  permissions: Array<'storage' | 'notify' | 'tasks' | 'notes'>;
  changelog: string;
  html: string;
}

export async function buildOrRepairAppWithAI(params: {
  mode: 'create' | 'update' | 'repair';
  prompt: string;
  currentHtml?: string;
  errorLog?: string;
  language: OSSettings['language'];
}): Promise<{ model: string; app: GeneratedAppDraft }> {
  const res = await fetch('/api/ai/build-app', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data?.error || `HTTP ${res.status}`);
  }
  return {
    model: data.model || 'gemini-3.5-flash-lite',
    app: data.app as GeneratedAppDraft,
  };
}
