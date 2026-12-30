import React, { useRef, useState } from 'react';
import { Mic, MicOff } from 'lucide-react';
import { useOS } from '../context/OSContext';
import { isVoiceSupported, listenOnce, parseVoiceIntent, speakText } from '../engine/voiceOS';
import { getZoneRect } from '../engine/workspaceOrchestrator';
import { getAppLabel } from '../engine/appRegistry';
import { transformWithAI } from '../engine/aiKernel';

interface VoiceControlButtonProps {
  className?: string;
}

export const VoiceControlButton: React.FC<VoiceControlButtonProps> = ({ className }) => {
  const os = useOS();
  const [listening, setListening] = useState(false);
  const stopRef = useRef<(() => void) | null>(null);
  const isAr = os.settings.language === 'ar';

  const executeIntent = async (transcript: string) => {
    const intent = parseVoiceIntent(transcript);

    if (intent.kind === 'lock') {
      os.lockSystem();
      return;
    }

    if (intent.kind === 'toggle_theme') {
      os.updateSettings({ theme: os.settings.theme === 'dark' ? 'light' : 'dark' });
      const msg = isAr ? 'تم تبديل المظهر.' : 'Theme toggled.';
      os.pushNotification(isAr ? 'أمر صوتي' : 'Voice OS', msg, 'info');
      speakText(msg, os.settings.language);
      return;
    }

    if (intent.kind === 'add_task') {
      os.addTask(intent.text, 'medium', new Date().toISOString().slice(0, 10));
      const msg = isAr ? `تمت إضافة المهمة: ${intent.text}` : `Task added: ${intent.text}`;
      os.pushNotification(isAr ? 'أمر صوتي' : 'Voice OS', msg, 'success');
      speakText(msg, os.settings.language);
      return;
    }

    if (intent.kind === 'build_app') {
      os.openApp('factory', { initialPrompt: intent.text });
      const msg = isAr ? 'فتحت مصنع التطبيقات لطلبك.' : 'Opened App Factory with your prompt.';
      os.pushNotification(isAr ? 'أمر صوتي' : 'Voice OS', msg, 'info');
      speakText(msg, os.settings.language);
      return;
    }

    if (intent.kind === 'workspace' && intent.preset) {
      if (intent.preset.theme) os.updateSettings({ theme: intent.preset.theme });
      if (intent.preset.accent) os.updateSettings({ accent: intent.preset.accent });
      intent.preset.apps.forEach((entry) => os.openApp(entry.appId));
      window.setTimeout(() => {
        intent.preset!.apps.forEach((entry) => {
          const rect = getZoneRect(entry.zone);
          const win = os.windows.find((w) => w.appId === entry.appId);
          if (win && rect) {
            os.applyWindowRect(win.id, rect.x, rect.y, rect.width, rect.height, false);
          }
        });
      }, 80);
      const msg = isAr ? `تم تجهيز ${intent.preset.nameAr}` : `Launched ${intent.preset.nameEn}`;
      os.pushNotification(isAr ? 'منسّق البيئات' : 'Workspace Orchestrator', msg, 'success');
      speakText(msg, os.settings.language);
      return;
    }

    if (intent.kind === 'open_app' && intent.appId) {
      os.openApp(intent.appId);
      const appName = getAppLabel(intent.appId, os.settings.language);
      const msg = isAr ? `تم فتح ${appName}` : `Opened ${appName}`;
      os.pushNotification(isAr ? 'أمر صوتي' : 'Voice OS', msg, 'info');
      speakText(msg, os.settings.language);
      return;
    }

    // Fallback: ask gemini-3.5-flash-lite and speak concise reply
    try {
      const res = await transformWithAI({
        text: transcript,
        task: isAr
          ? 'أجب بجملة أو جملتين قصيرتين واضحتين باللغة العربية كمساعد نظام My-os.'
          : 'Reply concisely in 1-2 short sentences as the My-os voice assistant.',
        systemInstruction: 'You are the concise My-os voice assistant.',
        model: 'gemini-3.5-flash-lite',
      });
      if (res.output) {
        os.pushNotification(isAr ? 'رد صوتي ذكي' : 'Voice AI', res.output, 'info');
        speakText(res.output, os.settings.language);
      }
    } catch {
      os.pushNotification(
        isAr ? 'أمر صوتي' : 'Voice OS',
        isAr ? `تم الاستماع: "${transcript}"` : `Heard: "${transcript}"`,
        'warning'
      );
    }
  };

  const handleToggle = () => {
    if (listening) {
      stopRef.current?.();
      setListening(false);
      return;
    }
    if (!isVoiceSupported()) {
      os.pushNotification(
        isAr ? 'التحكم الصوتي' : 'Voice OS',
        isAr ? 'متصفحك لا يدعم SpeechRecognition.' : 'Browser does not support SpeechRecognition.',
        'warning'
      );
      return;
    }
    setListening(true);
    stopRef.current = listenOnce(
      os.settings.language,
      (transcript) => {
        void executeIntent(transcript);
      },
      (err) => {
        os.pushNotification(isAr ? 'خطأ صوتي' : 'Voice Error', err, 'warning');
      },
      () => setListening(false)
    );
  };

  return (
    <button
      type="button"
      onClick={handleToggle}
      title={isAr ? 'التحكم الصوتي (Voice OS)' : 'Voice Control (Voice OS)'}
      className={
        className ||
        `p-1.5 rounded-full transition-colors cursor-pointer ${
          listening
            ? 'bg-rose-500 text-white animate-pulse'
            : 'hover:bg-slate-900/10 dark:hover:bg-white/12 text-slate-700 dark:text-slate-200'
        }`
      }
    >
      {listening ? <MicOff className="w-3.5 h-3.5" /> : <Mic className="w-3.5 h-3.5" />}
    </button>
  );
};
