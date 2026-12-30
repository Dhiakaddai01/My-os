import { AppId, Language } from '../types';
import { matchPresetLocally, WorkspacePreset } from './workspaceOrchestrator';

export interface VoiceIntent {
  kind: 'open_app' | 'workspace' | 'add_task' | 'build_app' | 'toggle_theme' | 'lock' | 'ask_ai';
  appId?: AppId;
  preset?: WorkspacePreset;
  text: string;
}

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}
interface SpeechRecognitionResultLike {
  0: SpeechRecognitionAlternativeLike;
}
interface SpeechRecognitionEventLike {
  results: ArrayLike<SpeechRecognitionResultLike>;
}
interface SpeechRecognitionLike {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  start: () => void;
  stop: () => void;
  onresult: ((ev: SpeechRecognitionEventLike) => void) | null;
  onerror: ((ev: { error?: string }) => void) | null;
  onend: (() => void) | null;
}

function getSpeechCtor(): (new () => SpeechRecognitionLike) | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as {
    SpeechRecognition?: new () => SpeechRecognitionLike;
    webkitSpeechRecognition?: new () => SpeechRecognitionLike;
  };
  return w.SpeechRecognition || w.webkitSpeechRecognition || null;
}

export function isVoiceSupported(): boolean {
  return Boolean(getSpeechCtor());
}

export function listenOnce(
  language: Language,
  onResult: (transcript: string) => void,
  onError: (err: string) => void,
  onEnd?: () => void
): () => void {
  const Ctor = getSpeechCtor();
  if (!Ctor) {
    onError(language === 'ar' ? 'المتصفح لا يدعم الإدخال الصوتي.' : 'Speech recognition is not supported in this browser.');
    onEnd?.();
    return () => {};
  }
  const rec = new Ctor();
  rec.lang = language === 'ar' ? 'ar-SA' : language === 'fr' ? 'fr-FR' : 'en-US';
  rec.interimResults = false;
  rec.maxAlternatives = 1;

  rec.onresult = (ev) => {
    const first = ev.results?.[0]?.[0]?.transcript?.trim();
    if (first) onResult(first);
  };
  rec.onerror = (ev) => {
    onError(ev.error || 'speech_error');
  };
  rec.onend = () => {
    onEnd?.();
  };

  try {
    rec.start();
  } catch (err) {
    onError(err instanceof Error ? err.message : 'mic_start_failed');
    onEnd?.();
  }

  return () => {
    try {
      rec.stop();
    } catch {
      // Ignore stop race
    }
  };
}

export function speakText(text: string, language: Language): void {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
  try {
    window.speechSynthesis.cancel();
    const utt = new SpeechSynthesisUtterance(text.slice(0, 260));
    utt.lang = language === 'ar' ? 'ar-SA' : language === 'fr' ? 'fr-FR' : 'en-US';
    window.speechSynthesis.speak(utt);
  } catch {
    // Ignore synthesis failures
  }
}

const APP_KEYWORDS: Array<{ appId: AppId; words: string[] }> = [
  { appId: 'codeide', words: ['محرر الأكواد', 'كود', 'code ide', 'editor', 'ide'] },
  { appId: 'workflows', words: ['أتمتة', 'workflows', 'automation', 'سير العمل'] },
  { appId: 'workbench', words: ['عارض', 'workbench', 'markdown', 'csv', 'pdf'] },
  { appId: 'terminal', words: ['طرفية', 'تيرمنال', 'terminal', 'shell'] },
  { appId: 'files', words: ['ملفات', 'مستكشف', 'files', 'explorer'] },
  { appId: 'notes', words: ['مفكرة', 'ملاحظة', 'notes', 'notepad'] },
  { appId: 'tasks', words: ['مهام', 'tasks', 'todo'] },
  { appId: 'calendar', words: ['تقويم', 'calendar'] },
  { appId: 'settings', words: ['إعدادات', 'اعدادات', 'settings'] },
  { appId: 'taskmanager', words: ['مدير المهام', 'task manager', 'processes'] },
  { appId: 'doctor', words: ['طبيب النظام', 'تشخيص', 'doctor'] },
  { appId: 'factory', words: ['مصنع التطبيقات', 'مصنع', 'factory'] },
  { appId: 'twin', words: ['التوأم', 'الذكاء', 'twin'] },
  { appId: 'calculator', words: ['حاسبة', 'calculator'] },
  { appId: 'paint', words: ['رسام', 'paint'] },
  { appId: 'clock', words: ['ساعة', 'clock'] },
  { appId: 'browser', words: ['متصفح', 'browser'] },
];

export function parseVoiceIntent(transcript: string): VoiceIntent {
  const t = transcript.trim();
  const q = t.toLowerCase();

  // Workspace presets
  if (q.includes('بيئة') || q.includes('workspace') || q.includes('mode')) {
    const preset = matchPresetLocally(q);
    if (preset) return { kind: 'workspace', preset, text: t };
  }

  // Lock screen
  if (q.includes('اقفل') || q.includes('قفل') || q.includes('lock screen')) {
    return { kind: 'lock', text: t };
  }

  // Theme toggle
  if (q.includes('الوضع الداكن') || q.includes('الوضع الفاتح') || q.includes('toggle theme') || q.includes('dark mode') || q.includes('light mode')) {
    return { kind: 'toggle_theme', text: t };
  }

  // Build app via App Factory
  const buildMatch = t.match(/^(?:اصنع|ابني|انشئ|أنشئ|build|create)\s+(?:لي\s+)?(?:تطبيق|app)\s+(.+)/i);
  if (buildMatch && buildMatch[1]) {
    return { kind: 'build_app', text: buildMatch[1].trim() };
  }

  // Add task
  const taskMatch = t.match(/^(?:أضف|اضف|add)\s+(?:مهمة|task)\s+(.+)/i);
  if (taskMatch && taskMatch[1]) {
    return { kind: 'add_task', text: taskMatch[1].trim() };
  }

  // Open app
  if (q.includes('افتح') || q.includes('شغل') || q.includes('open ') || q.includes('launch ')) {
    for (const item of APP_KEYWORDS) {
      if (item.words.some((w) => q.includes(w))) {
        return { kind: 'open_app', appId: item.appId, text: t };
      }
    }
  }

  return { kind: 'ask_ai', text: t };
}
