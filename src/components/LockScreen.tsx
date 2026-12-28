import React, { useEffect, useState } from 'react';
import { Lock } from 'lucide-react';
import { useOS } from '../context/OSContext';
import { WALLPAPERS } from '../data/wallpapers';
import { useStrings } from '../i18n';

export const LockScreen: React.FC = () => {
  const { settings, locked, unlockSystem } = useOS();
  const s = useStrings(settings.language);
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    if (!locked) return;
    const t = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(t);
  }, [locked]);

  if (!locked) return null;

  const wp = WALLPAPERS.find((w) => w.id === settings.wallpaperId) ?? WALLPAPERS[0];
  const locale =
    settings.language === 'ar'
      ? 'ar-SA-u-nu-latn'
      : settings.language === 'fr'
        ? 'fr-FR'
        : 'en-US';

  return (
    <div
      onClick={unlockSystem}
      className="fixed inset-0 z-[200] flex flex-col items-center justify-between py-20 px-6 text-white cursor-pointer select-none"
      style={{ background: wp.fallbackGradient }}
    >
      <img
        src={wp.src}
        alt=""
        referrerPolicy="no-referrer"
        className="absolute inset-0 w-full h-full object-cover"
      />
      <div className="absolute inset-0 bg-slate-950/38 backdrop-blur-xs" />

      <div className="relative z-10 text-center space-y-2 mt-6">
        <div className="text-7xl sm:text-8xl font-semibold font-mono-tabular tracking-tight drop-shadow-lg">
          {now.toLocaleTimeString(locale, { hour: '2-digit', minute: '2-digit', hour12: false })}
        </div>
        <div className="text-lg sm:text-xl font-medium text-white/90 drop-shadow">
          {now.toLocaleDateString(locale, { weekday: 'long', month: 'long', day: 'numeric' })}
        </div>
      </div>

      <div className="relative z-10 flex flex-col items-center gap-3">
        <div className="w-14 h-14 rounded-full bg-white/15 backdrop-blur-md border border-white/25 flex items-center justify-center">
          <Lock className="w-6 h-6" />
        </div>
        <div className="text-sm font-medium">{settings.userName}</div>
        <div className="text-xs text-white/75">{s.unlockHint}</div>
      </div>
    </div>
  );
};
