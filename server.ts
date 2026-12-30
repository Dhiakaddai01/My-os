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

type AllowedModel = 'gemini-3.5-flash-lite';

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
    labelAr: 'Gemini 3.5 Flash Lite (النموذج الوحيد)',
    labelEn: 'Gemini 3.5 Flash Lite (Only Model)',
    tier: 'fast',
    bestForAr: 'سريع وخفيف ومعتمد للمحادثة والوكيل وطبيب النظام ومصنع التطبيقات.',
    bestForEn: 'Fast, lightweight model used for chat, agent, System Doctor, and App Factory.',
  },
];

function getAIClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) return null;
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

function selectModel(): AllowedModel {
  return 'gemini-3.5-flash-lite';
}

function normalizeThinking(): undefined {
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

  const model = selectModel();
  const thinkingLevel = normalizeThinking();

  res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
  res.setHeader('Cache-Control', 'no-cache, no-transform');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders?.();

  let aborted = false;
  res.on('close', () => {
    if (!res.writableEnded) {
      aborted = true;
    }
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

    let emittedChars = 0;
    for await (const event of stream) {
      if (aborted) break;
      if (
        event.event_type === 'step.delta' &&
        event.delta &&
        event.delta.type === 'text' &&
        event.delta.text
      ) {
        emittedChars += event.delta.text.length;
        sendEvent('delta', { text: event.delta.text });
      }
    }

    if (!aborted && emittedChars === 0) {
      sendEvent('error', {
        error: 'لم يُرجع النموذج أي نص لهذه الرسالة. حاول إعادة الإرسال أو اختر نموذجاً آخر.',
        status: 502,
      });
    } else {
      sendEvent('done', { model, chars: emittedChars });
    }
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

  const model = selectModel();
  const thinkingLevel = normalizeThinking();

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
  const task = clampString(req.body?.task, 1200);
  const systemInstruction = clampString(req.body?.systemInstruction, 8000);

  if (!text || !task) {
    res.status(400).json({ error: 'بيانات التحويل غير مكتملة.' });
    return;
  }

  const model = selectModel();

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

const BUILD_APP_SCHEMA = {
  type: 'object',
  properties: {
    nameAr: { type: 'string', description: 'Short Arabic app name (2-4 words).' },
    nameEn: { type: 'string', description: 'Short English app name (2-4 words).' },
    descriptionAr: { type: 'string', description: 'Concise Arabic description (1 sentence).' },
    descriptionEn: { type: 'string', description: 'Concise English description (1 sentence).' },
    icon: {
      type: 'string',
      description: 'One of: wallet, calculator, check, chart, book, timer, music, star, sparkle, heart, globe, tool, code, calendar, map',
    },
    color: {
      type: 'string',
      description: 'One of: blue, emerald, indigo, rose, amber, cyan, violet, slate',
    },
    permissions: {
      type: 'array',
      items: { type: 'string' },
      description: 'Subset of: storage, notify, tasks, notes',
    },
    changelog: { type: 'string', description: 'Short note describing what was built or fixed.' },
    html: {
      type: 'string',
      description: 'Complete self-contained HTML document (<!doctype html>...</html>) with inline CSS and JS, zero external CDNs, responsive, supporting RTL/LTR and light/dark CSS vars (--bg, --surface, --fg, --muted, --border, --accent). Uses window.myos.storage.get(key)/set(key,val), window.myos.notify(title,body), window.myos.addTask(title,priority), window.myos.createNote(name,content).',
    },
  },
  required: ['nameAr', 'nameEn', 'descriptionAr', 'descriptionEn', 'icon', 'color', 'permissions', 'changelog', 'html'],
};

app.post('/api/ai/build-app', rateLimit, async (req: Request, res: Response) => {
  const ai = getAIClient();
  if (!ai) {
    res.status(503).json({
      error: 'مفتاح GEMINI_API_KEY غير مهيّأ على الخادم. أضفه من إعدادات منصة AI Studio (Settings > Secrets).',
    });
    return;
  }

  const modeRaw = req.body?.mode;
  const mode = modeRaw === 'update' || modeRaw === 'repair' ? modeRaw : 'create';
  const prompt = clampString(req.body?.prompt, 6000);
  const currentHtml = clampString(req.body?.currentHtml, 60_000);
  const errorLog = clampString(req.body?.errorLog, 4000);
  const lang = req.body?.language === 'en' ? 'en' : req.body?.language === 'fr' ? 'fr' : 'ar';

  if (mode === 'create' && !prompt) {
    res.status(400).json({ error: 'اكتب وصف التطبيق المطلوب إنشاؤه.' });
    return;
  }
  if ((mode === 'update' || mode === 'repair') && !currentHtml) {
    res.status(400).json({ error: 'كود التطبيق الحالي غير متوفر للتعديل أو الإصلاح.' });
    return;
  }

  const model = selectModel();
  const systemInstruction = `You are My-os App Factory. You build complete, polished, crash-free, self-contained HTML5 mini-apps that run inside a strictly sandboxed iframe (allow-scripts allow-forms allow-downloads; NO allow-same-origin).
Rules:
1. ZERO external CDN links, fonts, images, or remote scripts (must work offline).
2. NEVER access window.localStorage, window.sessionStorage, document.cookie, window.parent.document, or fetch() to external domains.
3. ALWAYS use the injected async SDK:
   - await window.myos.storage.get(key, fallback)
   - await window.myos.storage.set(key, value)
   - window.myos.notify(title, body)
   - window.myos.addTask(title, priority) // priority: 'high' | 'medium' | 'low'
   - window.myos.createNote(name, content)
4. Use clean modern CSS inspired by iOS 27 Liquid Glass with these injected CSS variables:
   var(--bg), var(--surface), var(--fg), var(--muted), var(--border), var(--accent).
   Support both light and dark modes automatically via these variables.
5. Respect RTL/LTR (the parent sets dir="rtl" or dir="ltr" on <html>).
6. Use safe DOM creation (textContent / createElement) whenever rendering user-entered strings. Never use innerHTML with unsanitized user data.
7. Wrap async calls and JSON parsing cleanly in try/catch so no uncaught errors happen.
8. Make the UI responsive, clean, spacious, with crisp typography and working interactive controls. Default UI language: ${lang === 'ar' ? 'Arabic' : lang === 'fr' ? 'French' : 'English'}.`;

  let userInput = '';
  if (mode === 'create') {
    userInput = `Create a complete My-os app based on this request:\n${prompt}`;
  } else if (mode === 'update') {
    userInput = `Update this existing My-os app according to the user's request. Keep existing storage keys intact so user data is preserved.\n\n[Update Request]\n${prompt}\n\n[Current HTML]\n${currentHtml}`;
  } else {
    userInput = `Repair this My-os app. Fix all runtime/syntax errors cleanly while preserving all features and storage keys.\n\n[Captured Error Log]\n${errorLog || 'Static validation issue or user requested full check & hardening.'}\n\n[User Notes]\n${prompt || 'Fix all errors and make the app resilient.'}\n\n[Current HTML]\n${currentHtml}`;
  }

  try {
    const interaction = await withRetry(() =>
      ai.interactions.create({
        model,
        input: userInput,
        system_instruction: systemInstruction,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: BUILD_APP_SCHEMA,
        },
        store: false,
      }),
    );

    const rawText = interaction.output_text?.trim() || '{}';
    let parsed: Record<string, unknown> = {};
    try {
      parsed = JSON.parse(rawText) as Record<string, unknown>;
    } catch {
      res.status(502).json({ error: 'تعذّر تحليل بنية التطبيق المُولّد من النموذج. أعد المحاولة بوصف أوضح.' });
      return;
    }

    const html = typeof parsed.html === 'string' ? parsed.html.trim() : '';
    if (!html || html.length < 40) {
      res.status(502).json({ error: 'لم يُرجع النموذج كود تطبيق كامل. أعد المحاولة.' });
      return;
    }

    const allowedPerms = new Set(['storage', 'notify', 'tasks', 'notes']);
    const rawPerms = Array.isArray(parsed.permissions) ? parsed.permissions : ['storage'];
    const permissions = Array.from(
      new Set(rawPerms.filter((p): p is string => typeof p === 'string' && allowedPerms.has(p))),
    );
    if (!permissions.includes('storage')) permissions.unshift('storage');

    res.json({
      model,
      app: {
        nameAr: clampString(parsed.nameAr, 60) || 'تطبيق جديد',
        nameEn: clampString(parsed.nameEn, 60) || 'New App',
        descriptionAr: clampString(parsed.descriptionAr, 220) || 'تطبيق مخصص تم إنشاؤه بواسطة مصنع التطبيقات.',
        descriptionEn: clampString(parsed.descriptionEn, 220) || 'Custom app created with My-os App Factory.',
        icon: clampString(parsed.icon, 24) || 'sparkle',
        color: clampString(parsed.color, 24) || 'indigo',
        permissions,
        changelog: clampString(parsed.changelog, 240) || (mode === 'repair' ? 'Auto-repair applied' : mode === 'update' ? 'Updated app' : 'Initial build'),
        html,
      },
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
