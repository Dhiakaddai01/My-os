import React, { useEffect, useState } from 'react';
import { WifiOff } from 'lucide-react';
import { Language } from '../types';

interface OfflineIndicatorProps {
  language: Language;
}

export const OfflineIndicator: React.FC<OfflineIndicatorProps> = ({ language }) => {
  const [online, setOnline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true,
  );

  useEffect(() => {
    const onOnline = () => setOnline(true);
    const onOffline = () => setOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  if (online) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed top-3 inset-x-0 z-[950] flex justify-center pointer-events-none px-4"
    >
      <div className="pointer-events-auto flex items-center gap-2 px-3.5 py-2 rounded-xl bg-amber-950/92 text-amber-100 border border-amber-500/40 shadow-xl backdrop-blur-md text-xs font-medium">
        <WifiOff className="w-3.5 h-3.5 text-amber-300 shrink-0" />
        <span>
          {language === 'ar'
            ? 'أنت تعمل دون اتصال — تظل جميع البيانات والتطبيقات المحلية متاحة.'
            : language === 'fr'
              ? 'Mode hors ligne — vos données et applications locales restent disponibles.'
              : 'You are offline — local apps and data remain available.'}
        </span>
      </div>
    </div>
  );
};
