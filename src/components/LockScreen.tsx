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
      className="fixed inset-0 z-[200] flex flex-col items-center justify-between py-16 px-6 text-white cursor-pointer select-none"
      style={{ background: wp.fallbackGradient }}
    >
      <img
        src={wp.src}
        alt=""
        referrerPolicy="no-referrer"
        className="absolute inset-0 w-full h-full object-cover scale-[1.02]"
      />
      <div className="absolute inset-0 bg-gradient-to-b from-slate-950/35 via-slate-950/15 to-slate-950/50 backdrop-blur-[2px]" />

      {/* iOS 27 Top Lock Indicator & Bold Depth Clock */}
      <div className="relative z-10 text-center space-y-2 mt-4">
        <div className="inline-flex items-center justify-center w-9 h-9 rounded-full bg-white/15 backdrop-blur-xl border border-white/25 mb-2">
          <Lock className="w-4 h-4 text-white/90" />
        </div>
        <div className="text-lg sm:text-xl font-medium text-white/90 drop-shadow">
          {now.toLocaleDateString(locale, { weekday: 'long', month: 'long', day: 'numeric' })}
        </div>
        <div className="text-[84px] sm:text-[116px] leading-none font-bold font-mono-tabular tracking-tight text-white/92 drop-shadow-[0_12px_36px_rgba(0,0,0,0.45)]">
          {now.toLocaleTimeString(locale, { hour: '2-digit', minute: '2-digit', hour12: false })}
        </div>
      </div>

      {/* Bottom Glass Unlock Pill & Home Indicator */}
      <div className="relative z-10 flex flex-col items-center gap-4">
        <div className="px-5 py-2.5 rounded-full bg-white/16 backdrop-blur-2xl border border-white/30 shadow-xl flex flex-col items-center gap-0.5">
          <div className="text-sm font-semibold">{settings.userName}</div>
          <div className="text-[11px] text-white/80">{s.unlockHint}</div>
        </div>
        <span className="w-32 h-1 rounded-full bg-white/65" aria-hidden="true" />
      </div>
    </div>
  );
};
