import { OSPlugin } from '../types';

export const DEFAULT_PLUGINS: OSPlugin[] = [
  {
    id: 'plugin-morning',
    command: 'morning',
    title: 'بدء اليوم (Morning Brief)',
    description: 'يفتح المهام والتقويم ويرتب النوافذ تلقائياً.',
    script: 'open tasks\nopen calendar\ntile\nnotify تم تجهيز مساحة عمل اليوم',
    enabled: true,
  },
  {
    id: 'plugin-focus',
    command: 'focus',
    title: 'وضع التركيز (Focus Mode)',
    description: 'يفتح الملاحظات والطرفية بجانب بعضهما.',
    script: 'open notes\nopen terminal\ntile',
    enabled: true,
  },
];

export function matchShortcut(e: KeyboardEvent, combo: string): boolean {
  const parts = combo
    .toLowerCase()
    .split('+')
    .map((p) => p.trim())
    .filter(Boolean);
  if (parts.length === 0) return false;
  const needCtrl = parts.includes('ctrl') || parts.includes('cmd');
  const needAlt = parts.includes('alt');
  const needShift = parts.includes('shift');
  const key = parts.find((p) => !['ctrl', 'cmd', 'alt', 'shift'].includes(p));
  if (!key) return false;

  const ctrlOk = needCtrl ? e.ctrlKey || e.metaKey : !(e.ctrlKey || e.metaKey);
  const altOk = needAlt ? e.altKey : !e.altKey;
  const shiftOk = needShift ? e.shiftKey : !e.shiftKey;
  return ctrlOk && altOk && shiftOk && e.key.toLowerCase() === key;
}
