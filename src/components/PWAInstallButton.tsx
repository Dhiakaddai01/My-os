import React from 'react';
import { CheckCircle2, Download } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { Language } from '../types';

interface PWAInstallButtonProps {
  language: Language;
  compact?: boolean;
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({ language, compact = false }) => {
  const { canInstall, isInstalled, promptInstall } = usePWAInstall();

  if (isInstalled) {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700 dark:text-emerald-300 px-2.5 py-1.5 rounded-lg bg-emerald-500/10 border border-emerald-500/20">
        <CheckCircle2 className="w-3.5 h-3.5" />
        {language === 'ar' ? 'التطبيق مثبّت' : language === 'fr' ? 'Installé' : 'Installed'}
      </span>
    );
  }

  if (!canInstall) {
    if (compact) return null;
    return (
      <span className="text-xs text-slate-500 dark:text-slate-400">
        {language === 'ar'
          ? 'استخدم قائمة المتصفح (تثبيت / إضافة إلى الشاشة الرئيسية) عند التوفر.'
          : language === 'fr'
            ? 'Utilisez le menu du navigateur pour installer la PWA.'
            : 'Use your browser menu (Install / Add to Home Screen) when available.'}
      </span>
    );
  }

  return (
    <button
      type="button"
      onClick={() => void promptInstall()}
      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-blue-600 hover:bg-blue-700 text-white transition-colors shadow-xs"
    >
      <Download className="w-3.5 h-3.5" />
      {language === 'ar'
        ? 'تثبيت My-os كتطبيق'
        : language === 'fr'
          ? 'Installer My-os'
          : 'Install My-os App'}
    </button>
  );
};
