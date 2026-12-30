import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  Bot,
  Brain,
  Check,
  Cpu,
  History,
  Lock,
  Plus,
  Send,
  ShieldCheck,
  Sparkles,
  Square,
  Trash2,
  UserCircle2,
  WifiOff,
  X,
} from 'lucide-react';
import { useOS } from '../../context/OSContext';
import { useAI } from '../../context/AIContext';
import {
  AIModelChoice,
  AIPersonaMode,
  AIProposedAction,
  AIThinkingLevel,
  buildOSContext,
  buildPersonaSystemInstruction,
  estimateTokens,
  planAgentActions,
  streamAIChat,
} from '../../engine/aiKernel';

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant' | 'error';
  content: string;
  model?: string;
  reasoningSummary?: string;
  actions?: AIProposedAction[];
  createdAt: string;
}

const MODEL_OPTIONS: Array<{ id: AIModelChoice; labelAr: string; labelEn: string }> = [
  { id: 'gemini-3.5-flash-lite', labelAr: 'Gemini 3.5 Flash Lite (الوحيد)', labelEn: 'Gemini 3.5 Flash Lite (Only Model)' },
];

export const AITwinApp: React.FC<{ windowId: string; initialPrompt?: string }> = ({
  initialPrompt,
}) => {
  const os = useOS();
  const ai = useAI();
  const isAr = os.settings.language === 'ar';

  const [tab, setTab] = useState<'agent' | 'persona' | 'engine' | 'audit'>('agent');
  const [executionMode, setExecutionMode] = useState<'agent' | 'stream'>('agent');
  const [input, setInput] = useState(initialPrompt || '');
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'welcome',
      role: 'assistant',
      content: isAr
        ? 'مرحباً، أنا التوأم الذكي المدمج في نواة My-os. أعمل بأسلوبك ووفق أولوياتك وقواعدك. أخبرني بما تريد التخطيط له أو تنفيذه — وسأعرض عليك كل إجراء للموافقة قبل تطبيقه.'
        : 'Welcome. I am your My-os AI Twin. I think, write, and plan using your persona profile and approved memories. Every system action is shown for your approval before execution.',
      createdAt: new Date().toISOString(),
    },
  ]);
  const [busy, setBusy] = useState(false);
  const [streamingText, setStreamingText] = useState('');
  const [activeModel, setActiveModel] = useState<string>('');
  const [memTitle, setMemTitle] = useState('');
  const [memContent, setMemContent] = useState('');
  const [memCategory, setMemCategory] = useState<'preference' | 'project' | 'rule' | 'fact'>('preference');
  const abortRef = useRef<AbortController | null>(null);
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (initialPrompt) setInput(initialPrompt);
  }, [initialPrompt]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, streamingText]);

  const contextBundle = useMemo(
    () =>
      buildOSContext({
        files: os.files,
        tasks: os.tasks,
        events: os.events,
        windows: os.windows,
        settings: os.settings,
        privateFileIds: ai.config.privateFileIds,
      }),
    [os.files, os.tasks, os.events, os.windows, os.settings, ai.config.privateFileIds],
  );

  const activeFiles = useMemo(
    () => os.files.filter((f) => !f.trashedAt && f.type === 'file'),
    [os.files],
  );

  const sendPrompt = async (e?: React.FormEvent) => {
    e?.preventDefault();
    const prompt = input.trim();
    if (!prompt || busy) return;

    if (ai.config.localOnly) {
      setMessages((prev) => [
        ...prev,
        { id: `u-${Date.now()}`, role: 'user', content: prompt, createdAt: new Date().toISOString() },
        {
          id: `e-${Date.now()}`,
          role: 'error',
          content: isAr
            ? 'وضع العمل المحلي 100% مفعّل حالياً. أوقفه من تبويب «المحرك» لإرسال الطلبات.'
            : 'Local-Only mode is active. Disable it in the Engine tab to send AI requests.',
          createdAt: new Date().toISOString(),
        },
      ]);
      ai.recordAuditAndUsage({
        model: ai.config.model,
        endpoint: executionMode === 'agent' ? 'agent' : 'stream',
        contextSummary: 'blocked (local-only)',
        actionsProposed: 0,
        actionsApproved: 0,
        approxTokens: 0,
        status: 'blocked',
      });
      setInput('');
      return;
    }

    if (ai.isBudgetExceeded) {
      setMessages((prev) => [
        ...prev,
        {
          id: `b-${Date.now()}`,
          role: 'error',
          content: isAr
            ? 'تم بلوغ الحد اليومي التقريبي للاستخدام الذي حددته. يمكنك تعديل السقف من تبويب «المحرك».'
            : 'Your configured daily usage limit has been reached. Adjust it in the Engine tab.',
          createdAt: new Date().toISOString(),
        },
      ]);
      return;
    }

    setInput('');
    setBusy(true);
    setStreamingText('');
    setActiveModel('');
    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      content: prompt,
      createdAt: new Date().toISOString(),
    };
    setMessages((prev) => [...prev, userMsg]);

    const controller = new AbortController();
    abortRef.current = controller;

    const systemInstruction = buildPersonaSystemInstruction(
      ai.config,
      os.settings.language,
      executionMode === 'agent' ? 'agent' : 'chat',
    );

    try {
      if (executionMode === 'stream') {
        const history = messages
          .filter((m) => m.role === 'user' || m.role === 'assistant')
          .slice(-8)
          .map((m) => ({ role: m.role as 'user' | 'assistant', content: m.content }));

        const res = await streamAIChat({
          prompt: `${prompt}\n\n[Context Snapshot: ${contextBundle.summary}]`,
          systemInstruction,
          model: ai.config.model,
          thinkingLevel: ai.config.thinkingLevel,
          history,
          signal: controller.signal,
          onMeta: (m) => setActiveModel(m.model),
          onDelta: (chunk) => setStreamingText((prev) => prev + chunk),
        });

        setMessages((prev) => [
          ...prev,
          {
            id: `a-${Date.now()}`,
            role: 'assistant',
            content: res.fullText,
            model: res.model,
            createdAt: new Date().toISOString(),
          },
        ]);
        ai.recordAuditAndUsage({
          model: res.model,
          endpoint: 'stream',
          contextSummary: contextBundle.summary,
          actionsProposed: 0,
          actionsApproved: 0,
          approxTokens: estimateTokens(prompt + systemInstruction + res.fullText),
          status: 'ok',
        });
      } else {
        const res = await planAgentActions({
          prompt,
          systemInstruction,
          contextText: contextBundle.contextText,
          model: ai.config.model,
          thinkingLevel: ai.config.thinkingLevel,
          signal: controller.signal,
        });

        if (!res.reply.trim() && res.proposedActions.length === 0) {
          throw new Error(
            isAr
              ? 'لم يُرجع النموذج رداً نصياً لهذه الرسالة. أعد المحاولة أو غيّر النموذج.'
              : 'The model returned an empty reply. Please retry or choose another model.',
          );
        }

        setMessages((prev) => [
          ...prev,
          {
            id: `a-${Date.now()}`,
            role: 'assistant',
            content:
              res.reply.trim() ||
              (isAr ? 'إجراءات مقترحة بناءً على طلبك:' : 'Proposed actions based on your request:'),
            model: res.model,
            reasoningSummary: res.reasoningSummary,
            actions: res.proposedActions,
            createdAt: new Date().toISOString(),
          },
        ]);
        ai.recordAuditAndUsage({
          model: res.model,
          endpoint: 'agent',
          contextSummary: contextBundle.summary,
          actionsProposed: res.proposedActions.length,
          actionsApproved: 0,
          approxTokens: estimateTokens(prompt + systemInstruction + contextBundle.contextText + res.reply),
          status: 'ok',
        });
      }
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.name === 'AbortError'
            ? isAr
              ? 'تم إيقاف الطلب.'
              : 'Request cancelled.'
            : err.message
          : String(err);
      setMessages((prev) => [
        ...prev,
        { id: `err-${Date.now()}`, role: 'error', content: msg, createdAt: new Date().toISOString() },
      ]);
      ai.recordAuditAndUsage({
        model: ai.config.model,
        endpoint: executionMode === 'agent' ? 'agent' : 'stream',
        contextSummary: contextBundle.summary,
        actionsProposed: 0,
        actionsApproved: 0,
        approxTokens: 0,
        status: 'error',
        error: msg,
      });
    } finally {
      setBusy(false);
      setStreamingText('');
      abortRef.current = null;
    }
  };

  const handleActionDecision = async (
    msgId: string,
    action: AIProposedAction,
    approve: boolean,
  ) => {
    if (!approve) {
      setMessages((prev) =>
        prev.map((m) =>
          m.id === msgId
            ? {
                ...m,
                actions: m.actions?.map((a) => (a.id === action.id ? { ...a, status: 'rejected' } : a)),
              }
            : m,
        ),
      );
      return;
    }

    const res = await ai.executeProposedAction(action);
    os.pushNotification(
      res.ok ? (isAr ? 'تم تنفيذ الإجراء' : 'Action executed') : (isAr ? 'تعذّر التنفيذ' : 'Action failed'),
      res.message,
      res.ok ? 'success' : 'error',
    );
    setMessages((prev) =>
      prev.map((m) =>
        m.id === msgId
          ? {
              ...m,
              actions: m.actions?.map((a) =>
                a.id === action.id ? { ...a, status: res.ok ? 'approved' : 'pending' } : a,
              ),
            }
          : m,
      ),
    );
    if (res.ok) {
      ai.recordAuditAndUsage({
        model: 'action-executor',
        endpoint: 'agent',
        contextSummary: `${action.type}: ${action.summary}`,
        actionsProposed: 0,
        actionsApproved: 1,
        approxTokens: 0,
        status: 'ok',
      });
    }
  };

  const usagePercent = Math.min(
    100,
    Math.round((ai.config.usage.approxTokens / Math.max(1, ai.config.dailyTokenLimit)) * 100),
  );

  return (
    <div className="flex-1 flex flex-col overflow-hidden bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100">
      {/* Top Tabs */}
      <div className="px-4 py-2 border-b border-slate-200 dark:border-slate-800 bg-slate-50/75 dark:bg-slate-900/55 flex flex-wrap items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-1 overflow-x-auto os-scroll">
          {([
            ['agent', isAr ? 'الوكيل والمحادثة' : 'Agent & Chat', Bot],
            ['persona', isAr ? 'هويتي وذاكرتي' : 'Persona & Memory', UserCircle2],
            ['engine', isAr ? 'المحرك والنماذج' : 'Models & Engine', Cpu],
            ['audit', isAr ? 'سجل الشفافية' : 'Audit Log', History],
          ] as const).map(([id, label, Icon]) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${
                tab === id
                  ? 'text-white'
                  : 'text-slate-600 dark:text-slate-400 hover:bg-slate-200/70 dark:hover:bg-slate-800'
              }`}
              style={tab === id ? { backgroundColor: 'var(--os-accent)' } : undefined}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{label}</span>
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2 text-[11px]">
          {ai.config.localOnly ? (
            <span className="inline-flex items-center gap-1 text-amber-700 dark:text-amber-300 font-medium">
              <WifiOff className="w-3 h-3" />
              {isAr ? 'محلي فقط' : 'Local-Only'}
            </span>
          ) : (
            <span className="font-mono-tabular text-slate-500">
              {ai.config.model} · {ai.status.configured ? (isAr ? 'جاهز' : 'Ready') : (isAr ? 'غير متصل' : 'Offline')}
            </span>
          )}
        </div>
      </div>

      {/* AGENT & CHAT TAB */}
      {tab === 'agent' && (
        <div className="flex-1 flex flex-col overflow-hidden">
          <div className="px-4 py-2 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 text-[11px] bg-slate-50/40 dark:bg-slate-900/30 shrink-0">
            <div className="flex items-center gap-1 p-0.5 rounded-lg bg-slate-200/70 dark:bg-slate-800">
              <button
                type="button"
                onClick={() => setExecutionMode('agent')}
                className={`px-2.5 py-1 rounded-md font-medium cursor-pointer ${
                  executionMode === 'agent' ? 'bg-white dark:bg-slate-950 text-slate-900 dark:text-white shadow-xs' : 'text-slate-500'
                }`}
              >
                {isAr ? 'وضع الوكيل (إجراءات بموافقة)' : 'Agent (Approval Actions)'}
              </button>
              <button
                type="button"
                onClick={() => setExecutionMode('stream')}
                className={`px-2.5 py-1 rounded-md font-medium cursor-pointer ${
                  executionMode === 'stream' ? 'bg-white dark:bg-slate-950 text-slate-900 dark:text-white shadow-xs' : 'text-slate-500'
                }`}
              >
                {isAr ? 'بث مباشر (Streaming)' : 'Live Stream'}
              </button>
            </div>
            <div className="flex items-center gap-2 text-slate-500">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-500" />
              <span className="truncate">{contextBundle.summary}</span>
            </div>
          </div>

          <div className="flex-1 overflow-y-auto os-scroll p-4 space-y-4">
            {messages.map((m) => (
              <div
                key={m.id}
                className={`flex flex-col ${m.role === 'user' ? 'items-end' : 'items-start'}`}
              >
                <div
                  className={`max-w-[88%] sm:max-w-[78%] rounded-2xl px-4 py-3 text-xs leading-relaxed whitespace-pre-wrap ${
                    m.role === 'user'
                      ? 'bg-blue-600 text-white'
                      : m.role === 'error'
                        ? 'bg-rose-500/10 border border-rose-500/30 text-rose-700 dark:text-rose-200'
                        : 'bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800'
                  }`}
                >
                  {m.content}
                  {m.model && (
                    <div className="mt-2 text-[10px] opacity-60 font-mono-tabular">{m.model}</div>
                  )}
                </div>

                {m.reasoningSummary && (
                  <div className="mt-1.5 text-[11px] text-slate-500 italic max-w-[78%]">
                    {m.reasoningSummary}
                  </div>
                )}

                {m.actions && m.actions.length > 0 && (
                  <div className="mt-2.5 w-full max-w-[88%] sm:max-w-[78%] space-y-2">
                    <div className="text-[11px] font-semibold text-slate-600 dark:text-slate-300 flex items-center gap-1.5">
                      <Sparkles className="w-3.5 h-3.5 text-blue-500" />
                      <span>{isAr ? 'إجراءات مقترحة بانتظار موافقتك:' : 'Proposed actions awaiting approval:'}</span>
                    </div>
                    {m.actions.map((act) => (
                      <div
                        key={act.id}
                        className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 flex flex-wrap items-center justify-between gap-2 text-xs"
                      >
                        <div className="min-w-0 flex-1">
                          <div className="font-semibold">
                            <span className="font-mono-tabular text-[10px] px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 me-1.5">
                              {act.type}
                            </span>
                            {act.summary}
                          </div>
                          <div className="text-[10px] font-mono-tabular text-slate-400 truncate mt-0.5" dir="ltr">
                            {act.payloadJson}
                          </div>
                        </div>
                        {act.status === 'pending' ? (
                          <div className="flex items-center gap-1.5 shrink-0">
                            <button
                              type="button"
                              onClick={() => void handleActionDecision(m.id, act, true)}
                              className="h-7 px-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-medium flex items-center gap-1 cursor-pointer"
                            >
                              <Check className="w-3 h-3" />
                              <span>{isAr ? 'موافقة' : 'Approve'}</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => void handleActionDecision(m.id, act, false)}
                              className="h-7 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-[11px] flex items-center gap-1 cursor-pointer"
                            >
                              <X className="w-3 h-3" />
                              <span>{isAr ? 'تجاهل' : 'Skip'}</span>
                            </button>
                          </div>
                        ) : (
                          <span
                            className={`text-[11px] font-medium px-2 py-0.5 rounded ${
                              act.status === 'approved'
                                ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                                : 'bg-slate-200 dark:bg-slate-800 text-slate-500'
                            }`}
                          >
                            {act.status === 'approved'
                              ? isAr
                                ? 'تم التنفيذ'
                                : 'Applied'
                              : isAr
                                ? 'تم التجاهل'
                                : 'Skipped'}
                          </span>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ))}

            {busy && streamingText && (
              <div className="flex flex-col items-start">
                <div className="max-w-[88%] sm:max-w-[78%] rounded-2xl px-4 py-3 text-xs leading-relaxed whitespace-pre-wrap bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                  {streamingText}
                  <div className="mt-1.5 text-[10px] opacity-60 font-mono-tabular">
                    {activeModel || ai.config.model} · streaming…
                  </div>
                </div>
              </div>
            )}

            {busy && !streamingText && (
              <div className="text-xs text-slate-400 flex items-center gap-2">
                <Sparkles className="w-3.5 h-3.5 animate-pulse text-blue-500" />
                <span>{isAr ? 'يفكر التوأم الذكي وفق سياقك…' : 'Thinking with your context…'}</span>
              </div>
            )}
            <div ref={bottomRef} />
          </div>

          <form
            onSubmit={(e) => void sendPrompt(e)}
            className="p-3 border-t border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/60 flex items-end gap-2 shrink-0"
          >
            <textarea
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  void sendPrompt();
                }
              }}
              rows={2}
              placeholder={
                isAr
                  ? 'اطلب خطة، لخّص ملفاتك، أو نفّذ إجراءات عبر النظام (مثال: أنشئ 3 مهام عالية الأولوية لإطلاق المشروع)...'
                  : 'Ask your AI Twin to plan, summarize, or propose OS actions...'
              }
              className="flex-1 px-3 py-2 rounded-xl bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-xs outline-none focus:border-blue-500 resize-none"
            />
            {busy ? (
              <button
                type="button"
                onClick={() => abortRef.current?.abort()}
                className="h-10 px-3.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-medium flex items-center gap-1.5 cursor-pointer shrink-0"
              >
                <Square className="w-3.5 h-3.5" />
                <span>{isAr ? 'إيقاف' : 'Stop'}</span>
              </button>
            ) : (
              <button
                type="submit"
                className="h-10 px-4 rounded-xl text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer shrink-0"
                style={{ backgroundColor: 'var(--os-accent)' }}
              >
                <Send className="w-3.5 h-3.5" />
                <span>{isAr ? 'إرسال' : 'Send'}</span>
              </button>
            )}
          </form>
        </div>
      )}

      {/* PERSONA & MEMORY TAB */}
      {tab === 'persona' && (
        <div className="flex-1 overflow-y-auto os-scroll p-5 space-y-6">
          <div className="max-w-3xl space-y-4">
            <h3 className="text-sm font-semibold flex items-center gap-2">
              <UserCircle2 className="w-4 h-4 text-blue-500" />
              <span>{isAr ? 'ملف هويتك الرقمية (كيف يتصرف الذكاء بمثابتك)' : 'Digital Twin Persona Profile'}</span>
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <label className="space-y-1">
                <span className="text-slate-500">{isAr ? 'الاسم' : 'Display Name'}</span>
                <input
                  type="text"
                  value={ai.config.persona.displayName}
                  onChange={(e) => ai.updatePersona({ displayName: e.target.value })}
                  className="w-full h-9 px-3 rounded-lg bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 outline-none"
                />
              </label>
              <label className="space-y-1">
                <span className="text-slate-500">{isAr ? 'الدور والمجال' : 'Role'}</span>
                <input
                  type="text"
                  value={ai.config.persona.role}
                  onChange={(e) => ai.updatePersona({ role: e.target.value })}
                  className="w-full h-9 px-3 rounded-lg bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 outline-none"
                />
              </label>
              <label className="space-y-1">
                <span className="text-slate-500">{isAr ? 'النبرة' : 'Tone'}</span>
                <input
                  type="text"
                  value={ai.config.persona.tone}
                  onChange={(e) => ai.updatePersona({ tone: e.target.value })}
                  className="w-full h-9 px-3 rounded-lg bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 outline-none"
                />
              </label>
              <label className="space-y-1">
                <span className="text-slate-500">{isAr ? 'أسلوب الكتابة' : 'Writing Style'}</span>
                <input
                  type="text"
                  value={ai.config.persona.writingStyle}
                  onChange={(e) => ai.updatePersona({ writingStyle: e.target.value })}
                  className="w-full h-9 px-3 rounded-lg bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 outline-none"
                />
              </label>
              <label className="space-y-1 sm:col-span-2">
                <span className="text-slate-500">{isAr ? 'الأولويات والقيم' : 'Priorities & Values'}</span>
                <textarea
                  rows={2}
                  value={ai.config.persona.priorities}
                  onChange={(e) => ai.updatePersona({ priorities: e.target.value })}
                  className="w-full p-2.5 rounded-lg bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 outline-none resize-none"
                />
              </label>
              <label className="space-y-1 sm:col-span-2">
                <span className="text-slate-500">{isAr ? 'قواعد اتخاذ القرار' : 'Decision Rules'}</span>
                <textarea
                  rows={2}
                  value={ai.config.persona.decisionRules}
                  onChange={(e) => ai.updatePersona({ decisionRules: e.target.value })}
                  className="w-full p-2.5 rounded-lg bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 outline-none resize-none"
                />
              </label>
            </div>
          </div>

          <div className="max-w-3xl space-y-3">
            <h3 className="text-sm font-semibold flex items-center gap-2">
              <Brain className="w-4 h-4 text-indigo-500" />
              <span>{isAr ? 'الذاكرة المحلية القابلة للتحكم' : 'Controllable Local Memory'}</span>
            </h3>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!memTitle.trim() || !memContent.trim()) return;
                ai.addMemory({
                  title: memTitle.trim(),
                  content: memContent.trim(),
                  category: memCategory,
                  enabled: true,
                });
                setMemTitle('');
                setMemContent('');
              }}
              className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/40 space-y-2 text-xs"
            >
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <input
                  type="text"
                  value={memTitle}
                  onChange={(e) => setMemTitle(e.target.value)}
                  placeholder={isAr ? 'عنوان الذكرى...' : 'Memory title...'}
                  className="sm:col-span-2 h-8 px-2.5 rounded-lg bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 outline-none"
                />
                <select
                  value={memCategory}
                  onChange={(e) => setMemCategory(e.target.value as typeof memCategory)}
                  className="h-8 px-2 rounded-lg bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 outline-none"
                >
                  <option value="preference">{isAr ? 'تفضيل' : 'Preference'}</option>
                  <option value="project">{isAr ? 'مشروع' : 'Project'}</option>
                  <option value="rule">{isAr ? 'قاعدة' : 'Rule'}</option>
                  <option value="fact">{isAr ? 'حقيقة' : 'Fact'}</option>
                </select>
              </div>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={memContent}
                  onChange={(e) => setMemContent(e.target.value)}
                  placeholder={isAr ? 'التفاصيل التي تريد من التوأم الذكي تذكّرها...' : 'What should your AI Twin remember?'}
                  className="flex-1 h-8 px-2.5 rounded-lg bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 outline-none"
                />
                <button
                  type="submit"
                  className="h-8 px-3 rounded-lg text-white font-medium flex items-center gap-1 cursor-pointer"
                  style={{ backgroundColor: 'var(--os-accent)' }}
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>{isAr ? 'حفظ' : 'Add'}</span>
                </button>
              </div>
            </form>

            <div className="space-y-2">
              {ai.config.memories.map((mem) => (
                <div
                  key={mem.id}
                  className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 flex items-start justify-between gap-2 text-xs"
                >
                  <label className="flex items-start gap-2.5 cursor-pointer flex-1 min-w-0">
                    <input
                      type="checkbox"
                      checked={mem.enabled}
                      onChange={() => ai.toggleMemory(mem.id)}
                      className="mt-0.5 accent-blue-600 cursor-pointer"
                    />
                    <div className="min-w-0">
                      <div className="font-semibold">
                        {mem.title}
                        <span className="ms-2 text-[10px] font-mono-tabular text-slate-400">[{mem.category}]</span>
                      </div>
                      <p className="text-slate-500 text-[11px] mt-0.5">{mem.content}</p>
                    </div>
                  </label>
                  <button
                    type="button"
                    onClick={() => ai.deleteMemory(mem.id)}
                    className="p-1 text-slate-400 hover:text-rose-500 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </div>

          <div className="max-w-3xl space-y-2.5">
            <h3 className="text-sm font-semibold flex items-center gap-2">
              <Lock className="w-4 h-4 text-emerald-600" />
              <span>{isAr ? 'عزل الملفات الخاصة (خزنة الأمان معزولة دائماً)' : 'Private File Isolation'}</span>
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
              {activeFiles.map((f) => {
                const isPriv = ai.config.privateFileIds.includes(f.id);
                return (
                  <label
                    key={f.id}
                    className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2 cursor-pointer"
                  >
                    <span className="truncate">{f.name}</span>
                    <span className="flex items-center gap-1.5 shrink-0 text-[10px] text-slate-500">
                      <span>{isPriv ? (isAr ? 'معزول' : 'Private') : (isAr ? 'متاح' : 'Shared')}</span>
                      <input
                        type="checkbox"
                        checked={isPriv}
                        onChange={() => ai.togglePrivateFile(f.id)}
                        className="accent-emerald-600 cursor-pointer"
                      />
                    </span>
                  </label>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* ENGINE & MODELS TAB */}
      {tab === 'engine' && (
        <div className="flex-1 overflow-y-auto os-scroll p-5 space-y-5 max-w-2xl text-xs">
          <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/40 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-semibold">{isAr ? 'حالة اتصال الخادم (Proxy)' : 'Server Proxy Status'}</span>
              <div className="flex items-center gap-2">
                <span
                  className={`font-medium ${
                    ai.status.configured
                      ? 'text-emerald-700 dark:text-emerald-300'
                      : 'text-amber-700 dark:text-amber-300'
                  }`}
                >
                  {ai.status.configured
                    ? isAr
                      ? 'متصل وجاهز'
                      : 'Configured'
                    : isAr
                      ? 'المفتاح غير مهيّأ على الخادم'
                      : 'Server key not set'}
                </span>
                <button
                  type="button"
                  onClick={() => void ai.refreshStatus()}
                  className="h-6 px-2.5 rounded-full border border-slate-300 dark:border-slate-700 hover:bg-slate-200/70 dark:hover:bg-slate-800 cursor-pointer text-[11px]"
                >
                  {isAr ? 'تحديث' : 'Refresh'}
                </button>
              </div>
            </div>
            <p className="text-[11px] text-slate-500 leading-relaxed">
              {isAr
                ? 'لا يظهر حقل للمفتاح داخل نافذة النظام؛ يُضبط المتغير GEMINI_API_KEY من إعدادات منصة AI Studio الخارجية (Settings ثم Secrets) أو من ملف .env عند التشغيل على جهازك.'
                : 'No key input is shown inside My-os; configure GEMINI_API_KEY in the AI Studio platform Settings > Secrets panel (outside this window) or in your local .env file.'}
            </p>
          </div>

          <div className="space-y-2">
            <span className="font-semibold">{isAr ? 'النموذج المعتمد الوحيد' : 'Active Model'}</span>
            <div className="grid grid-cols-1 gap-2">
              {MODEL_OPTIONS.map((opt) => (
                <div
                  key={opt.id}
                  className="p-3 rounded-xl border border-blue-500 bg-blue-500/10 font-semibold"
                >
                  <div>{isAr ? opt.labelAr : opt.labelEn}</div>
                  <div className="text-[10px] font-mono-tabular text-slate-500 mt-0.5">{opt.id}</div>
                </div>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="space-y-1.5">
              <span className="font-semibold">{isAr ? 'عمق التفكير (Thinking Level)' : 'Thinking Level'}</span>
              <select
                value={ai.config.thinkingLevel}
                onChange={(e) => ai.updateConfig({ thinkingLevel: e.target.value as AIThinkingLevel })}
                className="w-full h-9 px-2.5 rounded-lg bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 outline-none"
              >
                <option value="low">{isAr ? 'منخفض (أسرع)' : 'Low (Fastest)'}</option>
                <option value="medium">{isAr ? 'متوسط (متوازن)' : 'Medium (Balanced)'}</option>
                <option value="high">{isAr ? 'عالٍ (تحليل أعمق)' : 'High (Deeper)'}</option>
              </select>
            </label>
            <label className="space-y-1.5">
              <span className="font-semibold">{isAr ? 'شخصية الاستجابة' : 'Response Mode'}</span>
              <select
                value={ai.config.personaMode}
                onChange={(e) => ai.updateConfig({ personaMode: e.target.value as AIPersonaMode })}
                className="w-full h-9 px-2.5 rounded-lg bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 outline-none"
              >
                <option value="twin">{isAr ? 'التوأم الرقمي (بأسلوبك)' : 'Digital Twin (As You)'}</option>
                <option value="advisor">{isAr ? 'مستشار ناقد' : 'Advisor Mode'}</option>
                <option value="concise">{isAr ? 'مختصر ومباشر' : 'Concise Mode'}</option>
              </select>
            </label>
          </div>

          <label className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3 cursor-pointer">
            <div>
              <div className="font-semibold">{isAr ? 'وضع العمل المحلي فقط (إيقاف فوري)' : 'Local-Only Mode (Kill Switch)'}</div>
              <div className="text-[11px] text-slate-500">
                {isAr ? 'يمنع إرسال أي طلب إلى الخادم ويبقي كل تطبيقات My-os تعمل محلياً.' : 'Blocks all AI requests while keeping local apps running.'}
              </div>
            </div>
            <input
              type="checkbox"
              checked={ai.config.localOnly}
              onChange={(e) => ai.updateConfig({ localOnly: e.target.checked })}
              className="w-4 h-4 accent-amber-600 cursor-pointer"
            />
          </label>

          <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 space-y-2.5">
            <div className="flex items-center justify-between font-semibold">
              <span className="flex items-center gap-1.5">
                <Activity className="w-4 h-4 text-blue-500" />
                {isAr ? 'استهلاك اليوم التقريبي' : 'Approx. Daily Usage'}
              </span>
              <span className="font-mono-tabular">
                {ai.config.usage.approxTokens.toLocaleString()} / {ai.config.dailyTokenLimit.toLocaleString()} tok
              </span>
            </div>
            <div className="w-full h-2 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
              <div
                className={`h-full transition-all ${usagePercent >= 90 ? 'bg-rose-500' : 'bg-blue-600'}`}
                style={{ width: `${usagePercent}%` }}
              />
            </div>
            <div className="flex items-center justify-between text-[11px] text-slate-500">
              <span>{ai.config.usage.requests} {isAr ? 'طلب اليوم' : 'requests today'}</span>
              <label className="flex items-center gap-1.5">
                <span>{isAr ? 'الحد اليومي:' : 'Cap:'}</span>
                <input
                  type="number"
                  min={5000}
                  step={5000}
                  value={ai.config.dailyTokenLimit}
                  onChange={(e) => ai.updateConfig({ dailyTokenLimit: Math.max(5000, Number(e.target.value) || 120000) })}
                  className="w-24 h-7 px-2 rounded bg-slate-100 dark:bg-slate-900 font-mono-tabular outline-none"
                />
              </label>
            </div>
          </div>
        </div>
      )}

      {/* AUDIT LOG TAB */}
      {tab === 'audit' && (
        <div className="flex-1 overflow-y-auto os-scroll p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold">
              {isAr ? 'سجل الشفافية الكامل لطلبات الذكاء' : 'AI Transparency Audit Log'} ({ai.config.auditLog.length})
            </h3>
            {ai.config.auditLog.length > 0 && (
              <button
                type="button"
                onClick={ai.clearAuditLog}
                className="h-7 px-2.5 rounded-lg text-xs text-rose-600 dark:text-rose-400 border border-rose-300 dark:border-rose-800 cursor-pointer"
              >
                {isAr ? 'مسح السجل' : 'Clear'}
              </button>
            )}
          </div>
          {ai.config.auditLog.length === 0 ? (
            <p className="text-xs text-slate-400 py-8 text-center">
              {isAr ? 'لم يتم إرسال أي طلبات بعد.' : 'No AI requests recorded yet.'}
            </p>
          ) : (
            <div className="space-y-2 text-xs">
              {ai.config.auditLog.map((entry) => (
                <div
                  key={entry.id}
                  className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 space-y-1"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2 font-mono-tabular">
                      <span
                        className={`px-1.5 py-0.5 rounded text-[10px] font-semibold uppercase ${
                          entry.status === 'ok'
                            ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                            : entry.status === 'blocked'
                              ? 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
                              : 'bg-rose-500/15 text-rose-700 dark:text-rose-300'
                        }`}
                      >
                        {entry.status}
                      </span>
                      <span className="font-semibold">{entry.model}</span>
                      <span className="text-slate-400">({entry.endpoint})</span>
                    </div>
                    <span className="text-[10px] text-slate-400 font-mono-tabular">
                      {new Date(entry.createdAt).toLocaleTimeString()} · ~{entry.approxTokens} tok
                    </span>
                  </div>
                  <div className="text-[11px] text-slate-500">{entry.contextSummary}</div>
                  {entry.error && <div className="text-[11px] text-rose-500">{entry.error}</div>}
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
