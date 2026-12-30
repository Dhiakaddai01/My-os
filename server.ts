import 'dotenv/config';
import express from 'express';
import type { Request, Response, NextFunction } from 'express';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { GoogleGenAI } from '@google/genai';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT || 3000);
const IS_PROD = process.env.NODE_ENV === 'production';

type AllowedModel = 'gemini-3.5-flash-lite' | 'gemini-helium' | 'gemini-4-hydrogen';
type ThinkingLevel = 'low' | 'medium' | 'high';

const MODEL_CATALOG: Array<{
  id: AllowedModel;
  labelAr: string;
  labelEn: string;
  tier: string;
  bestForAr: string;
  bestForEn: string;
}> = [
  {
    id: 'gemini-3.5-flash-lite',
    labelAr: 'سريع وخفيف (Flash Lite)',
    labelEn: 'Fast & Lite (3.5 Flash Lite)',
    tier: 'fast',
    bestForAr: 'الأوامر السريعة، الترجمة، التلخيص القصير، وتقليل الاستهلاك.',
    bestForEn: 'Quick commands, translation, short summaries, lowest latency.',
  },
  {
    id: 'gemini-helium',
    labelAr: 'متوازن ذكي (Helium)',
    labelEn: 'Balanced (Gemini Helium)',
    tier: 'balanced',
    bestForAr: 'المحادثة اليومية، الكتابة بأسلوبك، وإدارة الملفات والمهام.',
    bestForEn: 'Everyday chat, persona writing, managing files and tasks.',
  },
  {
    id: 'gemini-4-hydrogen',
    labelAr: 'عميق للتخطيط (4 Hydrogen)',
    labelEn: 'Deep Planning (4 Hydrogen)',
    tier: 'deep',
    bestForAr: 'التخطيط متعدد الخطوات، القرارات المعقدة، وتنظيم المشاريع.',
    bestForEn: 'Multi-step planning, complex decisions, project orchestration.',
  },
];

const ALLOWED_MODELS = new Set<string>(MODEL_CATALOG.map((m) => m.id));
const ALLOWED_THINKING = new Set<string>(['low', 'medium', 'high']);

function getAIClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) return null;
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

function selectModel(requested: unknown, prompt: string, mode: 'chat' | 'agent' | 'transform'): AllowedModel {
  if (typeof requested === 'string' && ALLOWED_MODELS.has(requested)) {
    return requested as AllowedModel;
  }
  const len = prompt.length;
  const complexKeywords = /خط[ةط]|تحليل|قارن|برمج|استراتيج|مشروع|معماري|plan|analy|compar|architect|strategy|roadmap|schedule|جدول/i;
  if (mode === 'agent' && (len > 140 || complexKeywords.test(prompt))) {
    return 'gemini-4-hydrogen';
  }
  if (mode === 'transform' && len < 600 && !complexKeywords.test(prompt)) {
    return 'gemini-3.5-flash-lite';
  }
  if (complexKeywords.test(prompt) || len > 900) {
    return 'gemini-4-hydrogen';
  }
  return 'gemini-helium';
}

function normalizeThinking(requested: unknown, model: AllowedModel): ThinkingLevel | undefined {
  if (model === 'gemini-3.5-flash-lite') return undefined;
  if (typeof requested === 'string' && ALLOWED_THINKING.has(requested)) {
    return requested as ThinkingLevel;
  }
  return undefined;
}

// Simple in-memory rate limiter (60 req/min per IP)
const rateBuckets = new Map<string, { count: number; resetAt: number }>();
function rateLimit(req: Request, res: Response, next: NextFunction): void {
  const ip = req.ip || 'local';
  const now = Date.now();
  const bucket = rateBuckets.get(ip);
  if (!bucket || now > bucket.resetAt) {
    rateBuckets.set(ip, { count: 1, resetAt: now + 60_000 });
    next();
    return;
  }
  if (bucket.count >= 60) {
    res.status(429).json({ error: 'تم تجاوز الحد المسموح للطلبات مؤقتاً. انتظر قليلاً ثم أعد المحاولة.' });
    return;
  }
  bucket.count += 1;
  next();
}

function extractApiError(err: unknown): { status: number; message: string } {
  const msg = err instanceof Error ? err.message : String(err || 'Unknown AI error');
  const lower = msg.toLowerCase();
  if (lower.includes('api_key_invalid') || lower.includes('permission_denied') || lower.includes('403')) {
    return {
      status: 403,
      message: 'تعذّر التحقق من مفتاح Google AI. يرجى مراجعة إعداد المفتاح في Settings > Secrets.',
    };
  }
  if (lower.includes('resource_exhausted') || lower.includes('429') || lower.includes('quota')) {
    return {
      status: 429,
      message: 'تم بلوغ حد الاستخدام (Quota). جرّب نموذجاً أخف أو تحقق من باقة المفتاح في Settings > Secrets.',
    };
  }
  if (lower.includes('not_found') || lower.includes('404')) {
    return {
      status: 404,
      message: 'النموذج المحدد غير متاح حالياً. اختر نموذجاً آخر أو الوضع التلقائي.',
    };
  }
  return { status: 502, message: `تعذّر إتمام الطلب من المحرك الذكي: ${msg.slice(0, 220)}` };
}

async function withRetry<T>(fn: () => Promise<T>, retries = 1): Promise<T> {
  try {
    return await fn();
  } catch (err) {
    const info = extractApiError(err);
    if (retries > 0 && info.status >= 500) {
      await new Promise((r) => setTimeout(r, 700));
      return withRetry(fn, retries - 1);
    }
    throw err;
  }
}

function clampString(val: unknown, maxLen: number): string {
  if (typeof val !== 'string') return '';
  return val.slice(0, maxLen).trim();
}

const app = express();
app.disable('x-powered-by');
app.use(express.json({ limit: '512kb' }));

app.get('/api/ai/status', (_req: Request, res: Response) => {
  const configured = Boolean(process.env.GEMINI_API_KEY?.trim());
  res.json({
    configured,
    mode: 'server-proxy',
    models: MODEL_CATALOG,
  });
});

app.post('/api/ai/stream', rateLimit, async (req: Request, res: Response) => {
  const ai = getAIClient();
  if (!ai) {
    res.status(503).json({
      error: 'مفتاح GEMINI_API_KEY غير مهيّأ على الخادم. أضفه من لوحة Settings > Secrets.',
    });
    return;
  }

  const prompt = clampString(req.body?.prompt, 16_000);
  const systemInstruction = clampString(req.body?.systemInstruction, 12_000);
  const history = Array.isArray(req.body?.history) ? req.body.history.slice(-10) : [];

  if (!prompt) {
    res.status(400).json({ error: 'الرسالة فارغة.' });
    return;
  }

  const model = selectModel(req.body?.model, prompt, 'chat');
  const thinkingLevel = normalizeThinking(req.body?.thinkingLevel, model);

  res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
  res.setHeader('Cache-Control', 'no-cache, no-transform');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders?.();

  let aborted = false;
  req.on('close', () => {
    aborted = true;
  });

  const sendEvent = (event: string, data: unknown) => {
    if (aborted || res.writableEnded) return;
    res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
  };

  sendEvent('meta', { model, thinkingLevel: thinkingLevel ?? 'default' });

  try {
    const inputParts: string[] = [];
    for (const turn of history) {
      if (!turn || typeof turn !== 'object') continue;
      const role = turn.role === 'assistant' ? 'Assistant' : 'User';
      const content = clampString(turn.content, 2000);
      if (content) inputParts.push(`${role}: ${content}`);
    }
    inputParts.push(`User: ${prompt}`);
    const fullInput = inputParts.join('\n\n');

    const stream = await ai.interactions.create({
      model,
      input: fullInput,
      system_instruction: systemInstruction || undefined,
      generation_config: thinkingLevel ? { thinking_level: thinkingLevel } : undefined,
      stream: true,
      store: false,
    });

    for await (const event of stream) {
      if (aborted) break;
      if (event.event_type === 'step.delta' && event.delta.type === 'text' && event.delta.text) {
        sendEvent('delta', { text: event.delta.text });
      }
    }

    sendEvent('done', { model });
  } catch (err) {
    const info = extractApiError(err);
    sendEvent('error', { error: info.message, status: info.status });
  } finally {
    if (!res.writableEnded) res.end();
  }
});

const AGENT_SCHEMA = {
  type: 'object',
  properties: {
    reply: {
      type: 'string',
      description: 'Natural reply in the user persona and language explaining the answer or proposed plan.',
    },
    reasoningSummary: {
      type: 'string',
      description: 'Short 1-2 sentence summary of why these actions match the user request and priorities.',
    },
    proposedActions: {
      type: 'array',
      description: 'List of concrete OS actions to request human approval before executing. Leave empty for pure Q&A.',
      items: {
        type: 'object',
        properties: {
          type: {
            type: 'string',
            description: 'One of: create_file, update_file, create_task, toggle_task, create_event, open_app, tile_windows, switch_workspace, notify, set_theme, set_language',
          },
          summary: {
            type: 'string',
            description: 'Clear human-readable description of what this action will do.',
          },
          payloadJson: {
            type: 'string',
            description: 'JSON string containing parameters for the action (e.g. {"name":"plan.md","content":"..."}, {"title":"...","priority":"high","dueDate":"YYYY-MM-DD"}, {"appId":"notes"}, {"theme":"dark"}, {"language":"ar"}, {"index":1}).',
          },
        },
        required: ['type', 'summary', 'payloadJson'],
      },
    },
  },
  required: ['reply', 'reasoningSummary', 'proposedActions'],
};

app.post('/api/ai/agent', rateLimit, async (req: Request, res: Response) => {
  const ai = getAIClient();
  if (!ai) {
    res.status(503).json({
      error: 'مفتاح GEMINI_API_KEY غير مهيّأ على الخادم. أضفه من لوحة Settings > Secrets.',
    });
    return;
  }

  const prompt = clampString(req.body?.prompt, 12_000);
  const systemInstruction = clampString(req.body?.systemInstruction, 12_000);
  const contextText = clampString(req.body?.contextText, 12_000);

  if (!prompt) {
    res.status(400).json({ error: 'أدخل طلباً لتنفيذه أو التخطيط له.' });
    return;
  }

  const model = selectModel(req.body?.model, prompt, 'agent');
  const thinkingLevel = normalizeThinking(req.body?.thinkingLevel, model);

  try {
    const interaction = await withRetry(() =>
      ai.interactions.create({
        model,
        input: `${contextText ? `[Current My-os Context]\n${contextText}\n\n` : ''}[User Request]\n${prompt}`,
        system_instruction: systemInstruction,
        generation_config: thinkingLevel ? { thinking_level: thinkingLevel } : undefined,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: AGENT_SCHEMA,
        },
        store: false,
      }),
    );

    const rawText = interaction.output_text?.trim() || '{}';
    let parsed: {
      reply?: string;
      reasoningSummary?: string;
      proposedActions?: Array<{ type: string; summary: string; payloadJson: string }>;
    } = {};

    try {
      parsed = JSON.parse(rawText);
    } catch {
      parsed = { reply: rawText, reasoningSummary: '', proposedActions: [] };
    }

    res.json({
      model,
      reply: typeof parsed.reply === 'string' ? parsed.reply : '',
      reasoningSummary: typeof parsed.reasoningSummary === 'string' ? parsed.reasoningSummary : '',
      proposedActions: Array.isArray(parsed.proposedActions) ? parsed.proposedActions.slice(0, 12) : [],
    });
  } catch (err) {
    const info = extractApiError(err);
    res.status(info.status).json({ error: info.message });
  }
});

app.post('/api/ai/transform', rateLimit, async (req: Request, res: Response) => {
  const ai = getAIClient();
  if (!ai) {
    res.status(503).json({
      error: 'مفتاح GEMINI_API_KEY غير مهيّأ على الخادم. أضفه من لوحة Settings > Secrets.',
    });
    return;
  }

  const text = clampString(req.body?.text, 16_000);
  const task = clampString(req.body?.task, 120);
  const systemInstruction = clampString(req.body?.systemInstruction, 8000);

  if (!text || !task) {
    res.status(400).json({ error: 'بيانات التحويل غير مكتملة.' });
    return;
  }

  const model = selectModel(req.body?.model, text, 'transform');

  try {
    const interaction = await withRetry(() =>
      ai.interactions.create({
        model,
        input: `Task: ${task}\n\nContent:\n${text}`,
        system_instruction: systemInstruction || undefined,
        store: false,
      }),
    );

    res.json({
      model,
      output: interaction.output_text?.trim() || '',
    });
  } catch (err) {
    const info = extractApiError(err);
    res.status(info.status).json({ error: info.message });
  }
});

async function startServer() {
  if (!IS_PROD) {
    const { createServer } = await import('vite');
    const vite = await createServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.use((_req: Request, res: Response) => {
        res.sendFile(path.join(distDir, 'index.html'));
      });
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`My-os server running on http://localhost:${PORT}`);
  });
}

void startServer();
