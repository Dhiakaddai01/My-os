import React from 'react';
import {
  BarChart3,
  BookOpen,
  Calculator,
  Calendar,
  CheckSquare,
  Code2,
  Globe,
  Heart,
  MapPin,
  Music,
  Sparkles,
  Star,
  Timer,
  Wallet,
  Wrench,
} from 'lucide-react';
import { CustomAppColorKey, CustomAppIconKey } from '../engine/customApps';

const COLOR_GRADIENTS: Record<CustomAppColorKey, string> = {
  blue: 'from-sky-400 via-blue-500 to-blue-600 shadow-blue-500/30',
  emerald: 'from-emerald-400 via-emerald-500 to-teal-600 shadow-emerald-500/30',
  indigo: 'from-indigo-400 via-indigo-500 to-violet-600 shadow-indigo-500/30',
  rose: 'from-rose-400 via-pink-500 to-rose-600 shadow-rose-500/30',
  amber: 'from-amber-400 via-orange-500 to-amber-600 shadow-amber-500/30',
  cyan: 'from-cyan-400 via-sky-500 to-cyan-600 shadow-cyan-500/30',
  violet: 'from-fuchsia-400 via-purple-500 to-indigo-600 shadow-purple-500/30',
  slate: 'from-slate-500 via-slate-600 to-slate-800 shadow-slate-500/30',
};

const ICON_COMPONENTS: Record<CustomAppIconKey, React.ComponentType<{ className?: string }>> = {
  wallet: Wallet,
  calculator: Calculator,
  check: CheckSquare,
  chart: BarChart3,
  book: BookOpen,
  timer: Timer,
  music: Music,
  star: Star,
  sparkle: Sparkles,
  heart: Heart,
  globe: Globe,
  tool: Wrench,
  code: Code2,
  calendar: Calendar,
  map: MapPin,
};

const SIZE_MAP = {
  sm: { box: 'w-6 h-6 rounded-[7px]', icon: 'w-3.5 h-3.5' },
  md: { box: 'w-10 h-10 rounded-[12px]', icon: 'w-5 h-5' },
  lg: { box: 'w-12 h-12 rounded-[14px]', icon: 'w-6 h-6' },
};

export function CustomAppIcon({
  icon,
  color,
  size = 'md',
}: {
  icon: CustomAppIconKey | string;
  color: CustomAppColorKey | string;
  size?: 'sm' | 'md' | 'lg';
}) {
  const Icon = ICON_COMPONENTS[icon as CustomAppIconKey] || Sparkles;
  const gradient = COLOR_GRADIENTS[color as CustomAppColorKey] || COLOR_GRADIENTS.indigo;
  const dims = SIZE_MAP[size];

  return (
    <div
      className={`relative ${dims.box} bg-gradient-to-br ${gradient} shadow-md flex items-center justify-center text-white shrink-0 overflow-hidden ring-1 ring-white/25`}
    >
      <div className="pointer-events-none absolute inset-x-0 top-0 h-1/2 bg-gradient-to-b from-white/35 to-transparent" />
      <Icon className={`${dims.icon} relative z-10 drop-shadow-sm`} />
    </div>
  );
}
