import React from 'react';
import {
  Activity,
  Calculator,
  CalendarDays,
  CheckSquare,
  Clock,
  Code2,
  Compass,
  FileCode2,
  FileSpreadsheet,
  FileText,
  Film,
  FolderOpen,
  Globe,
  Hammer,
  Palette,
  Settings,
  ShieldCheck,
  Sparkles,
  Stethoscope,
  Store,
  Target,
  Terminal,
  Workflow,
} from 'lucide-react';
import { AppId } from '../types';

const ICON_MAP: Record<
  AppId,
  { Icon: React.ComponentType<{ className?: string }>; bg: string; fg: string }
> = {
  files: { Icon: FolderOpen, bg: 'bg-gradient-to-b from-amber-400 to-amber-600', fg: 'text-white' },
  notes: { Icon: FileText, bg: 'bg-gradient-to-b from-sky-400 to-blue-600', fg: 'text-white' },
  paint: { Icon: Palette, bg: 'bg-gradient-to-b from-fuchsia-400 to-pink-600', fg: 'text-white' },
  tasks: { Icon: CheckSquare, bg: 'bg-gradient-to-b from-emerald-400 to-emerald-600', fg: 'text-white' },
  calendar: { Icon: CalendarDays, bg: 'bg-gradient-to-b from-rose-400 to-rose-600', fg: 'text-white' },
  clock: { Icon: Clock, bg: 'bg-gradient-to-b from-cyan-400 to-teal-600', fg: 'text-white' },
  terminal: { Icon: Terminal, bg: 'bg-gradient-to-b from-slate-700 to-slate-900', fg: 'text-slate-100' },
  calculator: { Icon: Calculator, bg: 'bg-gradient-to-b from-zinc-500 to-zinc-700', fg: 'text-white' },
  taskmanager: { Icon: Activity, bg: 'bg-gradient-to-b from-indigo-400 to-indigo-600', fg: 'text-white' },
  settings: { Icon: Settings, bg: 'bg-gradient-to-b from-slate-400 to-slate-600', fg: 'text-white' },
  browser: { Icon: Globe, bg: 'bg-gradient-to-b from-blue-400 to-indigo-600', fg: 'text-white' },
  studio: { Icon: FileSpreadsheet, bg: 'bg-gradient-to-b from-teal-400 to-emerald-600', fg: 'text-white' },
  media: { Icon: Film, bg: 'bg-gradient-to-b from-purple-400 to-violet-600', fg: 'text-white' },
  vault: { Icon: ShieldCheck, bg: 'bg-gradient-to-b from-emerald-500 to-teal-700', fg: 'text-white' },
  focus: { Icon: Target, bg: 'bg-gradient-to-b from-orange-400 to-orange-600', fg: 'text-white' },
  store: { Icon: Store, bg: 'bg-gradient-to-b from-violet-400 to-purple-600', fg: 'text-white' },
  hub: { Icon: Compass, bg: 'bg-gradient-to-br from-blue-500 via-sky-500 to-cyan-400', fg: 'text-white' },
  twin: { Icon: Sparkles, bg: 'bg-gradient-to-br from-indigo-500 via-blue-500 to-cyan-400', fg: 'text-white' },
  doctor: { Icon: Stethoscope, bg: 'bg-gradient-to-br from-emerald-500 via-teal-500 to-cyan-600', fg: 'text-white' },
  factory: { Icon: Hammer, bg: 'bg-gradient-to-br from-indigo-500 via-violet-500 to-purple-600', fg: 'text-white' },
  codeide: { Icon: Code2, bg: 'bg-gradient-to-br from-sky-600 via-blue-700 to-indigo-800', fg: 'text-white' },
  workflows: { Icon: Workflow, bg: 'bg-gradient-to-br from-amber-500 via-orange-500 to-rose-600', fg: 'text-white' },
  workbench: { Icon: FileCode2, bg: 'bg-gradient-to-br from-teal-500 via-cyan-600 to-sky-700', fg: 'text-white' },
  customapp: { Icon: Sparkles, bg: 'bg-gradient-to-br from-sky-500 via-indigo-500 to-violet-500', fg: 'text-white' },
};

interface AppIconProps {
  appId: AppId;
  size?: 'sm' | 'md' | 'lg';
}

export const AppIcon: React.FC<AppIconProps> = ({ appId, size = 'md' }) => {
  const { Icon, bg, fg } = ICON_MAP[appId];
  const dims =
    size === 'sm'
      ? 'w-6 h-6 rounded-[7px]'
      : size === 'lg'
        ? 'w-12 h-12 rounded-[14px]'
        : 'w-9 h-9 rounded-[11px]';
  const iconDims =
    size === 'sm' ? 'w-3.5 h-3.5' : size === 'lg' ? 'w-6 h-6' : 'w-[18px] h-[18px]';

  return (
    <div
      className={`relative overflow-hidden ${dims} ${bg} ${fg} flex items-center justify-center shrink-0 shadow-md shadow-slate-950/20 ring-1 ring-white/30`}
    >
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-1/2 bg-gradient-to-b from-white/28 to-transparent"
      />
      <Icon className={`relative z-10 ${iconDims} drop-shadow-[0_1px_1px_rgba(0,0,0,0.18)]`} />
    </div>
  );
};
