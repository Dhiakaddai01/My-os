import React, { useEffect, useRef, useState } from 'react';
import { AppId } from '../../types';
import { useOS } from '../../context/OSContext';
import { useAI } from '../../context/AIContext';
import { estimateTokens, transformWithAI } from '../../engine/aiKernel';
import { ALL_APP_IDS } from '../../engine/appRegistry';
import { formatFolderPath, getActiveFiles, getTrashedFiles, resolvePathToNode } from '../../engine/vfs';
import { useStrings } from '../../i18n';

interface HistoryEntry {
  id: number;
  type: 'cmd' | 'out' | 'err';
  text: string;
}

const MAX_BUFFER = 300;

export const TerminalApp: React.FC<{ windowId: string }> = () => {
  const {
    settings,
    updateSettings,
    files,
    createFileNode,
    updateFileNode,
    moveFileToTrash,
    restoreFromTrash,
    undo,
    redo,
    openApp,
    switchWorkspace,
    tileCurrentWorkspace,
    pushNotification,
    lockSystem,
    plugins,
  } = useOS();
  const ai = useAI();
  const s = useStrings(settings.language);

  const [cwdId, setCwdId] = useState<string | null>(null);
  const [input, setInput] = useState('');
  const [cmdHistory, setCmdHistory] = useState<string[]>([]);
  const [historyIndex, setHistoryIndex] = useState(-1);
  const [envVars, setEnvVars] = useState<Record<string, string>>({
    OS: 'My-os',
    SHELL: 'mysh',
    USER: settings.userName || 'user',
    LANG: settings.language,
  });
  const [entries, setEntries] = useState<HistoryEntry[]>([
    { id: 1, type: 'out', text: s.terminalWelcome },
  ]);
  const nextIdRef = useRef(2);
  const bottomRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [entries]);

  const cwdPath = () => formatFolderPath(files, cwdId);

  const push = (type: HistoryEntry['type'], text: string) => {
    const id = nextIdRef.current++;
    setEntries((prev) => [...prev.slice(-MAX_BUFFER + 1), { id, type, text }]);
  };

  const executeStage = (
    rawStage: string,
    pipedInput: string | null,
  ): { output: string; isError?: boolean; handled?: boolean } => {
    const line = rawStage.trim();
    if (!line) return { output: '' };

    // Handle echo text > file
    const echoMatch = line.match(/^echo\s+(.+?)\s*>\s*(.+)$/);
    if (echoMatch) {
      const body = echoMatch[1].replace(/^["']|["']$/g, '');
      const targetName = echoMatch[2].trim();
      const active = getActiveFiles(files);
      const existing = active.find(
        (f) => f.parentId === cwdId && f.name === targetName && f.type === 'file',
      );
      if (existing) {
        updateFileNode(existing.id, { content: body });
      } else {
        const res = createFileNode(targetName, 'file', cwdId, body);
        if (res.error) return { output: res.error, isError: true };
      }
      return { output: `Saved to ${targetName}` };
    }

    const parts = line.split(/\s+/);
    const cmd = parts[0].toLowerCase();
    const arg = line.slice(parts[0].length).trim();
    const active = getActiveFiles(files);
    const children = active.filter((f) => f.parentId === cwdId);

    // Check custom enabled plugins first
    const plugin = plugins.find((p) => p.enabled && p.command.toLowerCase() === cmd);
    if (plugin) {
      const scriptLines = plugin.script
        .split('\n')
        .map((l) => l.trim())
        .filter((l) => l && !l.startsWith('#'));
      const outputs: string[] = [];
      for (const sl of scriptLines) {
        const r = executeStage(sl, null);
        if (r.output) outputs.push(r.output);
      }
      return { output: outputs.join('\n') || `Ran plugin: ${plugin.command}` };
    }

    switch (cmd) {
      case 'help':
        return {
          output: [
            'Core & VFS:',
            '  ls | pwd | cd <path> | mkdir <name> | touch <name> | cat <file>',
            '  cp <src> <dest> | mv <src> <dest> | rm <name> | restore <name> | trash',
            '  undo | redo | echo text > file | run <script.sh>',
            'Pipes & Filters (use |):',
            '  grep <word> | head [n] | tail [n] | sort | wc',
            'System:',
            '  open <app> | workspace <1|2|3> | tile | lock | notify <msg>',
            '  env | export KEY=VAL | theme dark|light | lang ar|en|fr | whoami | date | plugins | clear',
            'AI Twin:',
            '  ai <natural request>  (translates to a previewed My-os command; never auto-runs)',
            'Tips: Press Tab for autocomplete. Use rm --dry-run <name> to preview.',
          ].join('\n'),
        };
      case 'clear':
        setEntries([]);
        return { output: '', handled: true };
      case 'pwd':
        return { output: cwdPath() };
      case 'whoami':
        return { output: settings.userName || 'user' };
      case 'date':
        return { output: new Date().toString() };
      case 'echo':
        return { output: arg.replace(/^["']|["']$/g, '') };
      case 'plugins':
        return {
          output:
            plugins.length === 0
              ? '(no plugins)'
              : plugins
                  .map((p) => `${p.command} [${p.enabled ? 'on' : 'off'}] - ${p.title}`)
                  .join('\n'),
        };
      case 'ls': {
        const targetRes = arg ? resolvePathToNode(files, cwdId, arg) : { node: cwdId ? active.find((f) => f.id === cwdId) ?? null : null, exists: true };
        if (!targetRes.exists) return { output: `ls: not found: ${arg}`, isError: true };
        const parentId = targetRes.node ? targetRes.node.id : null;
        const list = active
          .filter((f) => f.parentId === parentId)
          .sort((a, b) =>
            a.type !== b.type ? (a.type === 'folder' ? -1 : 1) : a.name.localeCompare(b.name),
          );
        return {
          output:
            list.length === 0
              ? '(empty)'
              : list.map((f) => (f.type === 'folder' ? `${f.name}/` : f.name)).join('\n'),
        };
      }
      case 'cd': {
        const res = resolvePathToNode(files, cwdId, arg || '~');
        if (!res.exists || (res.node && res.node.type !== 'folder')) {
          return { output: `cd: folder not found: ${arg}`, isError: true };
        }
        setCwdId(res.node ? res.node.id : null);
        return { output: '' };
      }
      case 'mkdir': {
        if (!arg) return { output: 'Usage: mkdir <name>', isError: true };
        const res = createFileNode(arg, 'folder', cwdId);
        return res.error
          ? { output: res.error, isError: true }
          : { output: `Created folder: ${arg}` };
      }
      case 'touch': {
        if (!arg) return { output: 'Usage: touch <name>', isError: true };
        const res = createFileNode(arg, 'file', cwdId, '');
        return res.error
          ? { output: res.error, isError: true }
          : { output: `Created file: ${arg}` };
      }
      case 'cat': {
        const res = resolvePathToNode(files, cwdId, arg);
        if (!res.exists || !res.node || res.node.type !== 'file') {
          return { output: `cat: file not found: ${arg}`, isError: true };
        }
        return { output: res.node.content ?? '' };
      }
      case 'grep': {
        const term = arg.toLowerCase();
        if (!term) return { output: 'Usage: grep <pattern>', isError: true };
        const source = pipedInput ?? '';
        const matched = source
          .split('\n')
          .filter((l) => l.toLowerCase().includes(term));
        return { output: matched.join('\n') || '(no matches)' };
      }
      case 'sort': {
        const source = pipedInput ?? '';
        return { output: source.split('\n').sort((a, b) => a.localeCompare(b)).join('\n') };
      }
      case 'head': {
        const n = Math.max(1, parseInt(arg || '5', 10) || 5);
        return { output: (pipedInput ?? '').split('\n').slice(0, n).join('\n') };
      }
      case 'tail': {
        const n = Math.max(1, parseInt(arg || '5', 10) || 5);
        const lines = (pipedInput ?? '').split('\n');
        return { output: lines.slice(-n).join('\n') };
      }
      case 'wc': {
        const source = pipedInput ?? '';
        const lines = source ? source.split('\n').length : 0;
        const words = source.trim() ? source.trim().split(/\s+/).length : 0;
        const bytes = new TextEncoder().encode(source).length;
        return { output: `${lines} lines · ${words} words · ${bytes} bytes` };
      }
      case 'cp': {
        if (parts.length < 3) return { output: 'Usage: cp <src> <dest>', isError: true };
        const src = resolvePathToNode(files, cwdId, parts[1]);
        if (!src.exists || !src.node || src.node.type !== 'file') {
          return { output: `cp: file not found: ${parts[1]}`, isError: true };
        }
        const res = createFileNode(parts[2], 'file', cwdId, src.node.content ?? '');
        return res.error
          ? { output: res.error, isError: true }
          : { output: `Copied ${parts[1]} -> ${parts[2]}` };
      }
      case 'mv': {
        if (parts.length < 3) return { output: 'Usage: mv <src> <new_name_or_folder>', isError: true };
        const src = resolvePathToNode(files, cwdId, parts[1]);
        if (!src.exists || !src.node) {
          return { output: `mv: not found: ${parts[1]}`, isError: true };
        }
        const dest = resolvePathToNode(files, cwdId, parts[2]);
        if (dest.exists && dest.node && dest.node.type === 'folder') {
          const res = updateFileNode(src.node.id, { parentId: dest.node.id });
          return res.ok ? { output: `Moved ${src.node.name} -> ${dest.node.name}/` } : { output: res.error || 'Error', isError: true };
        }
        const res = updateFileNode(src.node.id, { name: parts[2] });
        return res.ok ? { output: `Renamed ${src.node.name} -> ${parts[2]}` } : { output: res.error || 'Error', isError: true };
      }
      case 'rm': {
        if (!arg) return { output: 'Usage: rm [--dry-run] <name>', isError: true };
        const isDry = parts[1] === '--dry-run';
        const targetName = isDry ? parts.slice(2).join(' ') : arg;
        const target = children.find((f) => f.name === targetName);
        if (!target) return { output: `rm: not found: ${targetName}`, isError: true };
        if (isDry) {
          return { output: `[dry-run] Would move "${targetName}" (${target.type}) to Trash.` };
        }
        moveFileToTrash(target.id);
        return { output: `Moved to Trash: ${targetName}` };
      }
      case 'env':
        return {
          output: Object.entries(envVars)
            .map(([k, v]) => `${k}=${v}`)
            .join('\n'),
        };
      case 'export': {
        const eq = arg.indexOf('=');
        if (eq <= 0) return { output: 'Usage: export KEY=VALUE', isError: true };
        const k = arg.slice(0, eq).trim().toUpperCase();
        const v = arg.slice(eq + 1).trim();
        setEnvVars((prev) => ({ ...prev, [k]: v }));
        return { output: `Exported ${k}=${v}` };
      }
      case 'trash': {
        const trashed = getTrashedFiles(files);
        return {
          output: trashed.length === 0 ? '(trash is empty)' : trashed.map((t) => t.name).join('\n'),
        };
      }
      case 'restore': {
        const trashed = getTrashedFiles(files);
        const target = trashed.find((t) => t.name === arg);
        if (!target) return { output: `restore: not in trash: ${arg}`, isError: true };
        restoreFromTrash(target.id);
        return { output: `Restored: ${arg}` };
      }
      case 'undo':
        return { output: undo() ? 'Undid last file operation.' : 'Nothing to undo.' };
      case 'redo':
        return { output: redo() ? 'Redid file operation.' : 'Nothing to redo.' };
      case 'run': {
        const res = resolvePathToNode(files, cwdId, arg);
        if (!res.exists || !res.node || res.node.type !== 'file') {
          return { output: `run: script not found: ${arg}`, isError: true };
        }
        const lines = (res.node.content ?? '')
          .split('\n')
          .map((l) => l.trim())
          .filter((l) => l && !l.startsWith('#'));
        const out: string[] = [];
        for (const l of lines) {
          const r = executeStage(l, null);
          if (r.output) out.push(r.output);
        }
        return { output: out.join('\n') || `Executed ${res.node.name}` };
      }
      case 'workspace': {
        const idx = parseInt(arg, 10) - 1;
        const targetWs = settings.workspaces[idx];
        if (!targetWs) return { output: 'Usage: workspace 1|2|3', isError: true };
        switchWorkspace(targetWs.id);
        return { output: `Switched to workspace ${idx + 1}` };
      }
      case 'tile':
        tileCurrentWorkspace();
        return { output: 'Tiled visible windows.' };
      case 'notify':
        if (!arg) return { output: 'Usage: notify <message>', isError: true };
        pushNotification(arg, undefined, 'info');
        return { output: `Notification sent.` };
      case 'open': {
        const appArg = arg.toLowerCase() as AppId;
        if (!ALL_APP_IDS.includes(appArg)) {
          return { output: `Unknown app. Try: ${ALL_APP_IDS.join(', ')}`, isError: true };
        }
        openApp(appArg);
        return { output: `Opened ${appArg}` };
      }
      case 'lock':
        lockSystem();
        return { output: 'Screen locked.' };
      case 'theme':
        if (arg === 'dark' || arg === 'light') {
          updateSettings({ theme: arg });
          return { output: `Theme set to ${arg}` };
        }
        return { output: 'Usage: theme dark | light', isError: true };
      case 'lang':
        if (arg === 'ar' || arg === 'en' || arg === 'fr') {
          updateSettings({ language: arg });
          return { output: `Language set to ${arg}` };
        }
        return { output: 'Usage: lang ar | en | fr', isError: true };
      default:
        return { output: `Command not found: ${cmd}. Type help.`, isError: true };
    }
  };

  const runCommand = (raw: string) => {
    const line = raw.trim();
    push('cmd', `${cwdPath()} $ ${line}`);
    if (!line) return;

    setCmdHistory((prev) => [line, ...prev].slice(0, 50));
    setHistoryIndex(-1);

    if (line.toLowerCase().startsWith('ai ')) {
      const reqText = line.slice(3).trim();
      if (!reqText) {
        push('err', 'Usage: ai <describe the command you want>');
        return;
      }
      if (ai.config.localOnly) {
        push('err', 'Local-Only mode is enabled. Disable it in AI Twin / Settings to use ai commands.');
        return;
      }
      push('out', 'Translating via Gemini server proxy (preview only)...');
      void transformWithAI({
        text: reqText,
        task: 'Translate this request into a single valid My-os terminal command (available: ls, pwd, cd, mkdir, touch, cat, cp, mv, rm --dry-run, trash, restore, grep, sort, head, tail, wc, env, export, open <app>, workspace <1|2|3>, tile, lock, notify, theme, lang). Reply with the command on the first line and a brief one-sentence explanation on the second line.',
        systemInstruction: 'Output only the suggested command and a concise explanation. Never claim it has already been executed.',
        model: ai.config.model,
      })
        .then((res) => {
          push('out', `[AI Preview · ${res.model}]\n${res.output}\n(Review and type/run manually to execute.)`);
          ai.recordAuditAndUsage({
            model: res.model,
            endpoint: 'transform',
            contextSummary: `terminal ai: ${reqText.slice(0, 60)}`,
            actionsProposed: 1,
            actionsApproved: 0,
            approxTokens: estimateTokens(reqText + res.output),
            status: 'ok',
          });
        })
        .catch((err) => {
          const msg = err instanceof Error ? err.message : String(err);
          push('err', msg);
        });
      return;
    }

    // Pipe execution: cmd1 | cmd2 | cmd3
    const stages = line.split('|').map((st) => st.trim()).filter(Boolean);
    let piped: string | null = null;
    let lastError = false;
    let handledClear = false;

    for (const stage of stages) {
      const res = executeStage(stage, piped);
      if (res.handled) {
        handledClear = true;
        break;
      }
      if (res.isError) {
        piped = res.output;
        lastError = true;
        break;
      }
      piped = res.output;
    }

    if (!handledClear && piped) {
      push(lastError ? 'err' : 'out', piped);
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
    } else if (e.key === 'Tab') {
      e.preventDefault();
      const baseCmds = [
        'help', 'clear', 'pwd', 'ls', 'cd', 'mkdir', 'touch', 'cat', 'cp', 'mv', 'rm',
        'trash', 'restore', 'undo', 'redo', 'grep', 'sort', 'head', 'tail', 'wc',
        'env', 'export', 'open', 'workspace', 'tile', 'lock', 'notify', 'theme', 'lang',
        'whoami', 'date', 'plugins', 'run', 'ai',
      ];
      const trimmed = input.trimStart();
      if (trimmed.startsWith('open ')) {
        const partial = trimmed.slice(5).toLowerCase();
        const match = ALL_APP_IDS.find((id) => id.startsWith(partial));
        if (match) setInput(`open ${match}`);
      } else if (!trimmed.includes(' ')) {
        const match = baseCmds.find((c) => c.startsWith(trimmed.toLowerCase()));
        if (match) setInput(match);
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
