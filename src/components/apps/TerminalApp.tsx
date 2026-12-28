import React, { useEffect, useRef, useState } from 'react';
import { AppId } from '../../types';
import { useOS } from '../../context/OSContext';
import { useStrings } from '../../i18n';

interface HistoryEntry {
  id: number;
  type: 'cmd' | 'out' | 'err';
  text: string;
}

const VALID_APPS: AppId[] = [
  'files',
  'notes',
  'tasks',
  'calendar',
  'terminal',
  'calculator',
  'settings',
];

export const TerminalApp: React.FC = () => {
  const {
    settings,
    updateSettings,
    files,
    createFileNode,
    updateFileNode,
    deleteFileNode,
    getFolderPath,
    openApp,
  } = useOS();
  const s = useStrings(settings.language);

  const [cwdId, setCwdId] = useState<string | null>(null);
  const [input, setInput] = useState('');
  const [cmdHistory, setCmdHistory] = useState<string[]>([]);
  const [historyIndex, setHistoryIndex] = useState(-1);
  const [entries, setEntries] = useState<HistoryEntry[]>([
    { id: 1, type: 'out', text: s.terminalWelcome },
  ]);
  const nextIdRef = useRef(2);
  const bottomRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [entries]);

  const cwdPath = () => {
    const chain = getFolderPath(cwdId);
    return chain.length === 0 ? '~' : `~/${chain.map((f) => f.name).join('/')}`;
  };

  const push = (type: HistoryEntry['type'], text: string) => {
    const id = nextIdRef.current++;
    setEntries((prev) => [...prev, { id, type, text }]);
  };

  const runCommand = (raw: string) => {
    const line = raw.trim();
    const prompt = `${cwdPath()} $ ${line}`;
    push('cmd', prompt);
    if (!line) return;

    setCmdHistory((prev) => [line, ...prev].slice(0, 40));
    setHistoryIndex(-1);

    const children = files.filter((f) => f.parentId === cwdId);

    // Handle echo text > filename
    const echoMatch = line.match(/^echo\s+(.+?)\s*>\s*(.+)$/);
    if (echoMatch) {
      const body = echoMatch[1].replace(/^["']|["']$/g, '');
      const targetName = echoMatch[2].trim();
      const existing = children.find((f) => f.name === targetName && f.type === 'file');
      if (existing) {
        updateFileNode(existing.id, { content: body });
      } else {
        createFileNode(targetName, 'file', cwdId, body);
      }
      push('out', `Saved to ${targetName}`);
      return;
    }

    const parts = line.split(/\s+/);
    const cmd = parts[0].toLowerCase();
    const arg = line.slice(parts[0].length).trim();

    switch (cmd) {
      case 'help':
        push(
          'out',
          [
            'Commands:',
            '  help              Show this list',
            '  ls                List current directory',
            '  pwd               Print working directory',
            '  cd <folder|..|~>  Change directory',
            '  mkdir <name>      Create folder',
            '  touch <name>      Create empty text file',
            '  cat <file>        Print file content',
            '  echo text > file  Write text to file',
            '  rm <name>         Delete file or folder',
            '  open <app>        Open app (files, notes, tasks, calendar, calculator, settings)',
            '  theme dark|light  Switch theme',
            '  lang ar|en        Switch language',
            '  whoami            Show current user',
            '  date              Show current date & time',
            '  clear             Clear terminal',
          ].join('\n'),
        );
        break;
      case 'clear':
        setEntries([]);
        break;
      case 'pwd':
        push('out', cwdPath());
        break;
      case 'whoami':
        push('out', settings.userName || 'user');
        break;
      case 'date':
        push('out', new Date().toString());
        break;
      case 'ls': {
        if (children.length === 0) {
          push('out', '(empty)');
        } else {
          const sorted = [...children].sort((a, b) =>
            a.type !== b.type ? (a.type === 'folder' ? -1 : 1) : a.name.localeCompare(b.name),
          );
          push('out', sorted.map((f) => (f.type === 'folder' ? `${f.name}/` : f.name)).join('   '));
        }
        break;
      }
      case 'cd': {
        if (!arg || arg === '~' || arg === '/') {
          setCwdId(null);
          return;
        }
        if (arg === '..') {
          const current = files.find((f) => f.id === cwdId);
          setCwdId(current?.parentId ?? null);
          return;
        }
        const target = children.find((f) => f.type === 'folder' && f.name === arg);
        if (!target) {
          push('err', `cd: folder not found: ${arg}`);
        } else {
          setCwdId(target.id);
        }
        break;
      }
      case 'mkdir': {
        if (!arg) {
          push('err', 'Usage: mkdir <folder_name>');
          return;
        }
        createFileNode(arg, 'folder', cwdId);
        push('out', `Created folder: ${arg}`);
        break;
      }
      case 'touch': {
        if (!arg) {
          push('err', 'Usage: touch <file_name>');
          return;
        }
        createFileNode(arg, 'file', cwdId, '');
        push('out', `Created file: ${arg}`);
        break;
      }
      case 'cat': {
        if (!arg) {
          push('err', 'Usage: cat <file_name>');
          return;
        }
        const file = children.find((f) => f.type === 'file' && f.name === arg);
        if (!file) {
          push('err', `cat: file not found: ${arg}`);
        } else {
          push('out', file.content || '(empty file)');
        }
        break;
      }
      case 'rm': {
        if (!arg) {
          push('err', 'Usage: rm <name>');
          return;
        }
        const target = children.find((f) => f.name === arg);
        if (!target) {
          push('err', `rm: not found: ${arg}`);
        } else {
          deleteFileNode(target.id);
          push('out', `Removed: ${arg}`);
        }
        break;
      }
      case 'open': {
        const appArg = arg.toLowerCase() as AppId;
        if (!VALID_APPS.includes(appArg)) {
          push('err', `Unknown app. Try: ${VALID_APPS.join(', ')}`);
        } else {
          openApp(appArg);
          push('out', `Opened ${appArg}`);
        }
        break;
      }
      case 'theme': {
        if (arg === 'dark' || arg === 'light') {
          updateSettings({ theme: arg });
          push('out', `Theme set to ${arg}`);
        } else {
          push('err', 'Usage: theme dark | light');
        }
        break;
      }
      case 'lang': {
        if (arg === 'ar' || arg === 'en') {
          updateSettings({ language: arg });
          push('out', `Language set to ${arg}`);
        } else {
          push('err', 'Usage: lang ar | en');
        }
        break;
      }
      default:
        push('err', `Command not found: ${cmd}. Type help for commands.`);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (cmdHistory.length === 0) return;
      const next = Math.min(historyIndex + 1, cmdHistory.length - 1);
      setHistoryIndex(next);
      setInput(cmdHistory[next]);
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (historyIndex <= 0) {
        setHistoryIndex(-1);
        setInput('');
      } else {
        const next = historyIndex - 1;
        setHistoryIndex(next);
        setInput(cmdHistory[next]);
      }
    }
  };

  return (
    <div
      dir="ltr"
      onClick={() => inputRef.current?.focus()}
      className="flex-1 flex flex-col bg-slate-950 text-slate-100 font-mono-tabular text-[13px] leading-relaxed p-4 overflow-hidden cursor-text"
    >
      <div className="flex-1 overflow-y-auto os-scroll space-y-1.5 whitespace-pre-wrap break-words">
        {entries.map((entry) => (
          <div
            key={entry.id}
            className={
              entry.type === 'cmd'
                ? 'text-sky-300'
                : entry.type === 'err'
                  ? 'text-rose-400'
                  : 'text-slate-200'
            }
          >
            {entry.text}
          </div>
        ))}
        <div ref={bottomRef} />
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          runCommand(input);
          setInput('');
        }}
        className="mt-2 pt-2 border-t border-slate-800 flex items-center gap-2 shrink-0"
      >
        <span className="text-emerald-400 whitespace-nowrap">{cwdPath()} $</span>
        <input
          ref={inputRef}
          type="text"
          autoFocus
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder={s.terminalPlaceholder}
          className="flex-1 bg-transparent outline-none text-slate-100 placeholder:text-slate-600"
        />
      </form>
    </div>
  );
};
