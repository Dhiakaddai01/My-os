import React from 'react';
import {
  Activity,
  Calculator,
  CalendarDays,
  CheckSquare,
  Clock,
  Compass,
  FileSpreadsheet,
  FileText,
  Film,
  FolderOpen,
  Globe,
  Palette,
  Settings,
  ShieldCheck,
  Sparkles,
  Store,
  Target,
  Terminal,
} from 'lucide-react';
import { AppId } from '../types';

const ICON_MAP: Record<
  AppId,
  { Icon: React.ComponentType<{ className?: string }>; bg: string; fg: string }
> = {
  files: { Icon: FolderOpen, bg: 'bg-amber-500', fg: 'text-white' },
  notes: { Icon: FileText, bg: 'bg-sky-600', fg: 'text-white' },
  paint: { Icon: Palette, bg: 'bg-fuchsia-600', fg: 'text-white' },
  tasks: { Icon: CheckSquare, bg: 'bg-emerald-600', fg: 'text-white' },
  calendar: { Icon: CalendarDays, bg: 'bg-rose-600', fg: 'text-white' },
  clock: { Icon: Clock, bg: 'bg-cyan-600', fg: 'text-white' },
  terminal: { Icon: Terminal, bg: 'bg-slate-800 dark:bg-slate-700', fg: 'text-slate-100' },
  calculator: { Icon: Calculator, bg: 'bg-slate-600', fg: 'text-white' },
  taskmanager: { Icon: Activity, bg: 'bg-indigo-600', fg: 'text-white' },
  settings: { Icon: Settings, bg: 'bg-zinc-600', fg: 'text-white' },
  browser: { Icon: Globe, bg: 'bg-blue-600', fg: 'text-white' },
  studio: { Icon: FileSpreadsheet, bg: 'bg-teal-600', fg: 'text-white' },
  media: { Icon: Film, bg: 'bg-purple-600', fg: 'text-white' },
  vault: { Icon: ShieldCheck, bg: 'bg-emerald-700', fg: 'text-white' },
  focus: { Icon: Target, bg: 'bg-orange-600', fg: 'text-white' },
  store: { Icon: Store, bg: 'bg-violet-600', fg: 'text-white' },
  hub: { Icon: Compass, bg: 'bg-gradient-to-br from-blue-600 to-cyan-500', fg: 'text-white' },
  twin: { Icon: Sparkles, bg: 'bg-gradient-to-br from-indigo-600 via-blue-600 to-cyan-500', fg: 'text-white' },
};

interface AppIconProps {
  appId: AppId;
  size?: 'sm' | 'md' | 'lg';
}

export const AppIcon: React.FC<AppIconProps> = ({ appId, size = 'md' }) => {
  const { Icon, bg, fg } = ICON_MAP[appId];
  const dims =
    size === 'sm'
      ? 'w-6 h-6 rounded-md'
      : size === 'lg'
        ? 'w-11 h-11 rounded-xl'
        : 'w-8 h-8 rounded-lg';
  const iconDims =
    size === 'sm' ? 'w-3.5 h-3.5' : size === 'lg' ? 'w-5 h-5' : 'w-4 h-4';

  return (
    <div
      className={`${dims} ${bg} ${fg} flex items-center justify-center shrink-0 shadow-xs ring-1 ring-white/15`}
    >
      <Icon className={iconDims} />
    </div>
  );
};
