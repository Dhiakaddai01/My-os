import React from 'react';
import {
  Activity,
  Calculator,
  CalendarDays,
  CheckSquare,
  FileText,
  FolderOpen,
  Settings,
  Terminal,
} from 'lucide-react';
import { AppId } from '../types';

const ICON_MAP: Record<
  AppId,
  { Icon: React.ComponentType<{ className?: string }>; bg: string; fg: string }
> = {
  files: { Icon: FolderOpen, bg: 'bg-sky-600', fg: 'text-white' },
  notes: { Icon: FileText, bg: 'bg-amber-500', fg: 'text-white' },
  tasks: { Icon: CheckSquare, bg: 'bg-emerald-600', fg: 'text-white' },
  calendar: { Icon: CalendarDays, bg: 'bg-rose-600', fg: 'text-white' },
  terminal: { Icon: Terminal, bg: 'bg-slate-800 dark:bg-slate-700', fg: 'text-slate-100' },
  calculator: { Icon: Calculator, bg: 'bg-slate-600', fg: 'text-white' },
  taskmanager: { Icon: Activity, bg: 'bg-indigo-600', fg: 'text-white' },
  settings: { Icon: Settings, bg: 'bg-zinc-600', fg: 'text-white' },
};

interface AppIconProps {
  appId: AppId;
  size?: 'sm' | 'md' | 'lg';
}

export const AppIcon: React.FC<AppIconProps> = ({ appId, size = 'md' }) => {
  const { Icon, bg, fg } = ICON_MAP[appId];
  const dims =
    size === 'sm'
      ? 'w-7 h-7 rounded-lg'
      : size === 'lg'
        ? 'w-12 h-12 rounded-xl'
        : 'w-10 h-10 rounded-xl';
  const iconDims =
    size === 'sm' ? 'w-3.5 h-3.5' : size === 'lg' ? 'w-6 h-6' : 'w-5 h-5';

  return (
    <div
      className={`${dims} ${bg} ${fg} flex items-center justify-center shrink-0 shadow-sm ring-1 ring-white/15`}
    >
      <Icon className={iconDims} />
    </div>
  );
};
