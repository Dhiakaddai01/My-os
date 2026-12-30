import React, { useEffect, useRef, useState } from 'react';
import { AppId } from '../../types';
import { useOS } from '../../context/OSContext';
import { useAI } from '../../context/AIContext';
import { useCustomApps } from '../../context/CustomAppsContext';
import { estimateTokens, transformWithAI } from '../../engine/aiKernel';
import { ALL_APP_IDS } from '../../engine/appRegistry';
import { localGit } from '../../engine/localGit';
import {
  deterministicInode,
  formatOctalMode,
  kernel,
  KernelLogLevel,
  PosixSignal,
  SyscallRecord,
} from '../../engine/kernel';
import {
  formatFolderPath,
  getActiveFiles,
  getTrashedFiles,
  resolvePathToNode,
} from '../../engine/vfs';
import { useStrings } from '../../i18n';

interface HistoryEntry {
  id: number;
  type: 'cmd' | 'out' | 'err' | 'sys';
  text: string;
}

const MAX_BUFFER = 400;

function splitIgnoringQuotes(input: string, sep: string): string[] {
  const parts: string[] = [];
  let buf = '';
  let quote: '"' | "'" | null = null;
  for (let i = 0; i < input.length; i++) {
    const ch = input[i];
    if ((ch === '"' || ch === "'") && (!quote || quote === ch)) {
      quote = quote ? null : ch;
      buf += ch;
      continue;
    }
    if (!quote && input.startsWith(sep, i)) {
      parts.push(buf);
      buf = '';
      i += sep.length - 1;
      continue;
    }
    buf += ch;
  }
  parts.push(buf);
  return parts;
}

function unquote(s: string): string {
  const t = s.trim();
  if ((t.startsWith('"') && t.endsWith('"')) || (t.startsWith("'") && t.endsWith("'"))) {
    return t.slice(1, -1);
  }
  return t;
}

function formatUptime(sec: number): string {
  const s = Math.floor(sec);
  const d = Math.floor(s / 86400);
  const h = Math.floor((s % 86400) / 3600);
  const m = Math.floor((s % 3600) / 60);
  const rem = s % 60;
  if (d > 0) return `${d}d ${h}h ${m}m`;
  if (h > 0) return `${h}h ${m}m ${rem}s`;
  return `${m}m ${rem}s`;
}

export const TerminalApp: React.FC<{ windowId: string }> = () => {
  const {
    settings,
    updateSettings,
    storageEngine,
    files,
    windows,
    createFileNode,
    updateFileNode,
    moveFileToTrash,
    restoreFromTrash,
    undo,
    redo,
    openApp,
    focusWindow,
    closeWindow,
    minimizeWindow,
    reloadWindow,
    switchWorkspace,
    tileCurrentWorkspace,
    pushNotification,
    lockSystem,
    plugins,
  } = useOS();
  const ai = useAI();
  const customApps = useCustomApps();
  const s = useStrings(settings.language);

  const [cwdId, setCwdId] = useState<string | null>(null);
  const [virtualCwd, setVirtualCwd] = useState<string | null>(null);
  const [input, setInput] = useState('');
  const [cmdHistory, setCmdHistory] = useState<string[]>([]);
  const [historyIndex, setHistoryIndex] = useState(-1);
  const [envVars, setEnvVars] = useState<Record<string, string>>({
    OS: 'My-os',
    KERNEL: kernel.version,
    SHELL: '/bin/mysh',
    USER: settings.userName || 'user',
    HOME: '~',
    HOSTNAME: kernel.getSysctl()['kernel.hostname'],
    LANG: settings.language,
  });
  const [entries, setEntries] = useState<HistoryEntry[]>([
    {
      id: 1,
      type: 'sys',
      text: `${kernel.release} · ${kernel.version} (mysh POSIX shell)\n${s.terminalWelcome}`,
    },
  ]);

  const nextIdRef = useRef(2);
  const bottomRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [entries]);

  const cwdPath = () => virtualCwd || formatFolderPath(files, cwdId);

  const push = (type: HistoryEntry['type'], text: string) => {
    const id = nextIdRef.current++;
    setEntries((prev) => [...prev.slice(-MAX_BUFFER + 1), { id, type, text }]);
  };

  const expandVars = (str: string) =>
    str.replace(/\$([A-Z_][A-Z0-9_]*)/g, (_, name: string) => {
      if (name === 'PWD') return cwdPath();
      if (name === 'HOSTNAME') return kernel.getSysctl()['kernel.hostname'];
      if (name === 'UPTIME') return String(Math.floor(kernel.getUptimeSec()));
      return envVars[name] ?? '';
    });

  const dispatchSignal = (pid: number, sig: PosixSignal): { ok: boolean; msg: string } => {
    const proc = kernel.getProcesses(windows, settings.userName).find((p) => p.pid === pid);
    if (!proc) return { ok: false, msg: `kill: (${pid}) - No such process` };
    if (proc.isSystem) {
      if (proc.pid <= 2) {
        return { ok: false, msg: `kill: permission denied for kernel pid ${pid} (${proc.name})` };
      }
      if (sig === 'SIGKILL' || sig === 'SIGTERM') {
        const res = kernel.controlService(proc.name, 'stop');
        return { ok: res.ok, msg: res.message };
      }
      if (sig === 'SIGHUP') {
        const res = kernel.controlService(proc.name, 'restart');
        return { ok: res.ok, msg: res.message };
      }
      return { ok: false, msg: `kill: signal ${sig} not supported for service ${proc.name}` };
    }
    if (!proc.windowId) return { ok: false, msg: `kill: (${pid}) has no bound window` };

    kernel.log('PROC', 'info', `signal ${sig} -> pid=${pid} (${proc.name})`);
    switch (sig) {
      case 'SIGKILL':
      case 'SIGTERM':
        closeWindow(proc.windowId);
        return { ok: true, msg: `Sent ${sig} to pid ${pid} (${proc.name})` };
      case 'SIGSTOP':
        minimizeWindow(proc.windowId);
        return { ok: true, msg: `Stopped pid ${pid} (${proc.name})` };
      case 'SIGCONT':
      case 'SIGUSR1':
        if (proc.workspaceId) switchWorkspace(proc.workspaceId);
        focusWindow(proc.windowId);
        return { ok: true, msg: `Focused/resumed pid ${pid} (${proc.name})` };
      case 'SIGHUP':
        reloadWindow(proc.windowId);
        return { ok: true, msg: `Reloaded pid ${pid} (${proc.name})` };
      case 'SIGUSR2':
        pushNotification(`SIGUSR2 -> PID ${pid}`, `Pinged ${proc.name}`, 'info');
        return { ok: true, msg: `Pinged pid ${pid} (${proc.name})` };
    }
  };

  const writeToVfsFile = (targetName: string, body: string, append: boolean): { ok: boolean; msg: string } => {
    const clean = targetName.trim();
    if (!clean) return { ok: false, msg: 'Redirection missing target file.' };
    if (clean === '/dev/null') return { ok: true, msg: '' };
    if (clean.startsWith('/proc') || clean.startsWith('/sys')) {
      return { ok: false, msg: `${clean}: Read-only kernel filesystem` };
    }
    const active = getActiveFiles(files);
    const existing = active.find(
      (f) => f.parentId === cwdId && f.name === clean && f.type === 'file'
    );
    if (existing) {
      if (kernel.isNodeReadOnly(existing)) {
        return { ok: false, msg: `${clean}: Permission denied (read-only mode)` };
      }
      const next = append ? `${existing.content ?? ''}${existing.content ? '\n' : ''}${body}` : body;
      updateFileNode(existing.id, { content: next });
      kernel.recordSyscall('VFS', append ? 'write(APPEND)' : 'write(TRUNC)', clean);
      return { ok: true, msg: '' };
    }
    const res = createFileNode(clean, 'file', cwdId, body);
    if (res.error) return { ok: false, msg: res.error };
    kernel.recordSyscall('VFS', 'creat', clean);
    return { ok: true, msg: '' };
  };

  const executeStage = (
    rawStage: string,
    pipedInput: string | null,
    trace?: SyscallRecord[]
  ): { output: string; isError?: boolean; handled?: boolean } => {
    const t0 = performance.now();
    const recordTrace = (name: string, args: string, result: string) => {
      if (trace) {
        trace.push({
          name,
          args,
          result,
          durationUs: Math.max(1, Math.round((performance.now() - t0) * 1000)),
        });
      }
    };

    let stage = expandVars(rawStage.trim());
    if (!stage || stage.startsWith('#')) return { output: '' };

    // Handle output redirection (`>>` or `>`)
    let redirect: { mode: 'append' | 'write'; file: string } | null = null;
    const appendSplit = splitIgnoringQuotes(stage, '>>');
    if (appendSplit.length === 2) {
      stage = appendSplit[0].trim();
      redirect = { mode: 'append', file: unquote(appendSplit[1]) };
    } else {
      const writeSplit = splitIgnoringQuotes(stage, '>');
      if (writeSplit.length === 2) {
        stage = writeSplit[0].trim();
        redirect = { mode: 'write', file: unquote(writeSplit[1]) };
      }
    }

    const parts = stage.split(/\s+/);
    let cmd = parts[0];
    let arg = stage.slice(cmd.length).trim();

    // Alias expansion (non-recursive once)
    const aliases = kernel.getAliases();
    if (aliases[cmd]) {
      const expanded = `${aliases[cmd]}${arg ? ` ${arg}` : ''}`;
      const ep = expanded.split(/\s+/);
      cmd = ep[0];
      arg = expanded.slice(cmd.length).trim();
    }

    const lowerCmd = cmd.toLowerCase();
    const restParts = arg ? arg.split(/\s+/) : [];
    const active = getActiveFiles(files);
    const children = active.filter((f) => f.parentId === cwdId);

    const finalize = (res: { output: string; isError?: boolean; handled?: boolean }) => {
      if (redirect && !res.isError && !res.handled) {
        const w = writeToVfsFile(redirect.file, res.output, redirect.mode === 'append');
        if (!w.ok) {
          recordTrace('write', redirect.file, 'EACCES/ENOENT');
          return { output: w.msg, isError: true };
        }
        recordTrace('write', redirect.file, `${res.output.length}B`);
        return { output: '' };
      }
      return res;
    };

    // Custom enabled OS plugins
    const plugin = plugins.find((p) => p.enabled && p.command.toLowerCase() === lowerCmd);
    if (plugin) {
      const lines = plugin.script
        .split('\n')
        .map((l) => l.trim())
        .filter((l) => l && !l.startsWith('#'));
      const out: string[] = [];
      for (const sl of lines) {
        const r = executeStage(sl, null, trace);
        if (r.output) out.push(r.output);
      }
      return finalize({ output: out.join('\n') || `Ran plugin: ${plugin.command}` });
    }

    const readAnyFile = (target: string): { ok: boolean; content?: string; err?: string } => {
      const fullPath = target.startsWith('/')
        ? target
        : virtualCwd
          ? `${virtualCwd.replace(/\/+$/, '')}/${target}`
          : '';
      if (fullPath && /^\/(proc|etc|sys|dev)(\/|$)/.test(fullPath)) {
        const vf = kernel.readVirtualFile(fullPath, {
          files,
          storageEngine,
          userName: settings.userName,
        });
        if (vf !== null) {
          recordTrace('openat', fullPath, '0 (virtual)');
          return { ok: true, content: vf };
        }
        return { ok: false, err: `No such virtual file: ${fullPath}` };
      }
      const res = resolvePathToNode(files, cwdId, target);
      if (!res.exists || !res.node || res.node.type !== 'file') {
        return { ok: false, err: `file not found: ${target}` };
      }
      recordTrace('openat', res.node.name, `fd=3 inode=${deterministicInode(res.node.id)}`);
      return { ok: true, content: res.node.content ?? '' };
    };

    switch (lowerCmd) {
      case 'help':
        return finalize({
          output: [
            'My-os POSIX Shell (mysh) — MyKernel 6.12:',
            '  Kernel & System: uname [-a] | uptime | free | df | lscpu | hostname [name] | fastfetch',
            '                   dmesg [--clear|-l err|warn|info] | sysctl [-a|k=v] | strace <cmd>',
            '                   systemctl [status|start|stop|restart|enable|disable] [unit]',
            '  Processes:       ps [aux] | top | kill [-9|-15|-19|-18|-1] <pid> | pkill <app> | renice <pid> <n>',
            '  Scheduler:       crontab [-l | -a <sec> <cmd> | -r <id>]',
            '  Files & POSIX:   ls [-l|-a|-la] [path] | cd <path> | pwd | tree | find <term>',
            '                   stat <file> | chmod <octal> <file> | cat <file|/proc/*|/etc/*>',
            '                   mkdir | touch | cp | mv | rm [--dry-run] | trash | restore | diff <f1> <f2>',
            '  Text & Crypto:   grep | sort | uniq | head [n] | tail [n] | wc | cut | sed s/a/b/g | tee <f>',
            '                   base64 [-d] | sha256 <text|file>  (supports | , > , >> , && , $VAR)',
            '  Shell & OS:      alias [k=v] | unalias <k> | env | export K=V | history | run <file>',
            '                   open <app> | workspace <1|2|3> | tile | lock | notify <msg> | theme | lang | ai <req>',
          ].join('\n'),
        });

      case 'clear':
        setEntries([]);
        return { output: '', handled: true };

      case 'pwd':
        return finalize({ output: cwdPath() });

      case 'whoami':
        return finalize({ output: settings.userName || 'user' });

      case 'hostname':
        if (arg) {
          const r = kernel.setSysctl('kernel.hostname', arg);
          return finalize({ output: r.message, isError: !r.ok });
        }
        return finalize({ output: kernel.getSysctl()['kernel.hostname'] });

      case 'uname': {
        const host = kernel.getSysctl()['kernel.hostname'];
        if (arg === '-r') return finalize({ output: kernel.version });
        if (arg === '-s') return finalize({ output: 'My-os' });
        if (arg === '-n') return finalize({ output: host });
        return finalize({
          output: `My-os ${host} ${kernel.version} #1 SMP PREEMPT x86_64/wasm MyKernel`,
        });
      }

      case 'uptime': {
        const up = formatUptime(kernel.getUptimeSec());
        const la = kernel.getLoadAverage();
        return finalize({
          output: ` ${new Date().toLocaleTimeString()} up ${up}, 1 user, load average: ${la.one}, ${la.five}, ${la.fifteen}`,
        });
      }

      case 'lscpu':
        return finalize({
          output: kernel.readVirtualFile('/proc/cpuinfo', {
            files,
            storageEngine,
            userName: settings.userName,
          }) ?? '',
        });

      case 'free':
        return finalize({
          output: kernel.readVirtualFile('/proc/meminfo', {
            files,
            storageEngine,
            userName: settings.userName,
          }) ?? '',
        });

      case 'df': {
        const usedBytes = files.reduce((acc, f) => acc + (f.content?.length ?? 0), 0);
        return finalize({
          output: [
            'Filesystem        Size   Used   Use%  Mounted on',
            `vfs://${storageEngine.padEnd(11)} 5.0M  ${(usedBytes / 1024).toFixed(1).padStart(4)}K   ${Math.min(99, Math.max(1, Math.round((usedBytes / (5 * 1024 * 1024)) * 100))).toString().padStart(2)}%   /`,
            'proc               0      0      0%   /proc',
            'sysfs              0      0      0%   /sys',
            'devtmpfs           0      0      0%   /dev',
          ].join('\n'),
        });
      }

      case 'fastfetch':
      case 'neofetch': {
        const host = kernel.getSysctl()['kernel.hostname'];
        const cores = typeof navigator !== 'undefined' ? navigator.hardwareConcurrency || 2 : 2;
        const activeSvcs = kernel.getServices().filter((sv) => sv.active).length;
        const totalSvcs = kernel.getServices().length;
        return finalize({
          output: [
            `  ╭──────╮   ${settings.userName}@${host}`,
            `  │ ◈ My │   OS: ${kernel.release}`,
            `  │  OS  │   Kernel: ${kernel.version}`,
            `  ╰──────╯   Uptime: ${formatUptime(kernel.getUptimeSec())}`,
            `             Shell: mysh (POSIX compat)`,
            `             Cores: ${cores} logical`,
            `             Procs: ${kernel.getProcesses(windows, settings.userName).length} (${windows.length} windows)`,
            `             Services: ${activeSvcs}/${totalSvcs} active`,
            `             Syscalls: ${kernel.getSyscallCount()}`,
            `             VFS: ${active.length} inodes (${storageEngine})`,
            `             AI Engine: gemini-3.5-flash-lite`,
          ].join('\n'),
        });
      }

      case 'dmesg': {
        if (restParts[0] === '--clear' || restParts[0] === '-c') {
          kernel.clearDmesg();
          return finalize({ output: 'dmesg ring buffer cleared.' });
        }
        let level: KernelLogLevel | undefined;
        const lIdx = restParts.indexOf('-l');
        if (lIdx >= 0 && ['info', 'warn', 'err'].includes(restParts[lIdx + 1])) {
          level = restParts[lIdx + 1] as KernelLogLevel;
        }
        const entriesList = kernel.getDmesg(level).slice(-40);
        return finalize({
          output: entriesList
            .map(
              (e) =>
                `[${e.bootSeconds.toFixed(3).padStart(8)}] ${e.facility.padEnd(5)} ${e.level.toUpperCase().padEnd(4)} ${e.message}`
            )
            .join('\n') || '(empty)',
        });
      }

      case 'sysctl': {
        if (!arg || arg === '-a') {
          return finalize({
            output: Object.entries(kernel.getSysctl())
              .map(([k, v]) => `${k} = ${v}`)
              .join('\n'),
          });
        }
        const eq = arg.indexOf('=');
        if (eq > 0) {
          const k = arg.slice(0, eq).trim();
          const v = arg.slice(eq + 1).trim();
          const res = kernel.setSysctl(k, v);
          recordTrace('sysctl', k, res.ok ? v : 'EINVAL');
          return finalize({ output: res.message, isError: !res.ok });
        }
        const cfg = kernel.getSysctl() as unknown as Record<string, string | number>;
        if (!(arg in cfg)) {
          return finalize({ output: `sysctl: unknown key: ${arg}`, isError: true });
        }
        return finalize({ output: `${arg} = ${cfg[arg]}` });
      }

      case 'systemctl': {
        const sub = (restParts[0] || 'status').toLowerCase();
        const unit = restParts[1];
        if (sub === 'status' && !unit) {
          return finalize({
            output: kernel
              .getServices()
              .map(
                (sv) =>
                  `${sv.active ? '●' : '○'} ${sv.unit.padEnd(20)} ${(sv.active ? 'active' : 'inactive').padEnd(10)} ${(sv.enabled ? 'enabled' : 'disabled').padEnd(9)} pid=${sv.pid}`
              )
              .join('\n'),
          });
        }
        if (sub === 'status' && unit) {
          const found = kernel
            .getServices()
            .find((sv) => sv.id === unit.replace(/\.service$/i, '').toLowerCase());
          if (!found) return finalize({ output: `Unit ${unit} not found.`, isError: true });
          return finalize({
            output: [
              `● ${found.unit} - ${found.descriptionEn}`,
              `   Active: ${found.active ? 'active (running)' : 'inactive (dead)'}`,
              `   Loaded: ${found.enabled ? 'enabled' : 'disabled'}`,
              `   Main PID: ${found.pid} (restarts: ${found.restarts})`,
            ].join('\n'),
          });
        }
        if (['start', 'stop', 'restart', 'enable', 'disable'].includes(sub) && unit) {
          const res = kernel.controlService(
            unit,
            sub as 'start' | 'stop' | 'restart' | 'enable' | 'disable'
          );
          recordTrace('systemctl', `${sub} ${unit}`, res.ok ? '0' : 'ENOENT');
          return finalize({ output: res.message, isError: !res.ok });
        }
        return finalize({
          output: 'Usage: systemctl [status|start|stop|restart|enable|disable] [unit]',
          isError: true,
        });
      }

      case 'ps':
      case 'top': {
        const procs = kernel.getProcesses(windows, settings.userName);
        const header = '  PID  PPID USER       NI STAT SYSCALLS COMMAND';
        const rows = procs.map(
          (p) =>
            `${String(p.pid).padStart(5)} ${String(p.ppid).padStart(5)} ${p.user.slice(0, 10).padEnd(10)} ${String(p.nice).padStart(3)} ${p.state.padEnd(4)} ${String(p.syscalls).padStart(8)} ${p.cmd}`
        );
        return finalize({ output: [header, ...rows].join('\n') });
      }

      case 'kill': {
        if (restParts.length === 0) {
          return finalize({ output: 'Usage: kill [-9|-15|-19|-18|-1] <pid>', isError: true });
        }
        let sig: PosixSignal = 'SIGTERM';
        let pidStr = restParts[0];
        if (pidStr.startsWith('-')) {
          const flag = pidStr.slice(1).toUpperCase();
          pidStr = restParts[1] || '';
          if (flag === '9' || flag === 'KILL' || flag === 'SIGKILL') sig = 'SIGKILL';
          else if (flag === '19' || flag === 'STOP' || flag === 'SIGSTOP') sig = 'SIGSTOP';
          else if (flag === '18' || flag === 'CONT' || flag === 'SIGCONT') sig = 'SIGCONT';
          else if (flag === '1' || flag === 'HUP' || flag === 'SIGHUP') sig = 'SIGHUP';
          else if (flag === 'USR1' || flag === 'SIGUSR1') sig = 'SIGUSR1';
          else if (flag === 'USR2' || flag === 'SIGUSR2') sig = 'SIGUSR2';
          else sig = 'SIGTERM';
        }
        const pid = parseInt(pidStr, 10);
        if (Number.isNaN(pid)) return finalize({ output: `kill: invalid pid: ${pidStr}`, isError: true });
        const r = dispatchSignal(pid, sig);
        recordTrace('kill', `${pid}, ${sig}`, r.ok ? '0' : 'ESRCH');
        return finalize({ output: r.msg, isError: !r.ok });
      }

      case 'pkill': {
        const target = (restParts[0] || '').toLowerCase();
        if (!target) return finalize({ output: 'Usage: pkill <app>', isError: true });
        const matches = kernel
          .getProcesses(windows, settings.userName)
          .filter((p) => !p.isSystem && p.name.toLowerCase().includes(target));
        if (matches.length === 0) {
          return finalize({ output: `pkill: no matching process for "${target}"`, isError: true });
        }
        const msgs = matches.map((m) => dispatchSignal(m.pid, 'SIGTERM').msg);
        return finalize({ output: msgs.join('\n') });
      }

      case 'renice': {
        const pid = parseInt(restParts[0] || '', 10);
        const nice = parseInt(restParts[1] || '', 10);
        if (Number.isNaN(pid) || Number.isNaN(nice)) {
          return finalize({ output: 'Usage: renice <pid> <-20..19>', isError: true });
        }
        const r = kernel.setNice(pid, nice);
        return finalize({
          output: r.ok ? `pid ${pid} priority set to ${Math.max(-20, Math.min(19, nice))}` : r.error || 'Error',
          isError: !r.ok,
        });
      }

      case 'crontab': {
        const sub = restParts[0] || '-l';
        if (sub === '-l') {
          const jobs = kernel.getCronJobs();
          if (jobs.length === 0) return finalize({ output: '(no crontab entries)' });
          return finalize({
            output: jobs
              .map(
                (j) =>
                  `${j.id}  [${j.enabled ? 'ON ' : 'OFF'}] every ${j.intervalSec}s  runs=${j.runCount}  ${j.command}`
              )
              .join('\n'),
          });
        }
        if (sub === '-a') {
          const sec = parseInt(restParts[1] || '', 10);
          const cmdText = restParts.slice(2).join(' ');
          if (Number.isNaN(sec) || !cmdText) {
            return finalize({ output: 'Usage: crontab -a <seconds>=10+ <notify msg>', isError: true });
          }
          const job = kernel.addCronJob(cmdText.slice(0, 28), sec, cmdText);
          return finalize({ output: `Added cron job ${job.id} (every ${job.intervalSec}s)` });
        }
        if (sub === '-r') {
          const id = restParts[1];
          if (!id) return finalize({ output: 'Usage: crontab -r <id>', isError: true });
          kernel.removeCronJob(id);
          return finalize({ output: `Removed cron job ${id}` });
        }
        return finalize({ output: 'Usage: crontab [-l | -a <sec> <cmd> | -r <id>]', isError: true });
      }

      case 'ls': {
        const flags = new Set<string>();
        let targetArg = '';
        for (const p of restParts) {
          if (p.startsWith('-')) {
            p.slice(1).split('').forEach((c) => flags.add(c));
          } else {
            targetArg = p;
          }
        }
        const longFmt = flags.has('l');
        const showVirtual = targetArg.startsWith('/')
          ? targetArg
          : virtualCwd && !targetArg
            ? virtualCwd
            : null;
        if (showVirtual && /^\/(proc|etc|sys|dev)(\/|$)/.test(showVirtual)) {
          const vlist = kernel.listVirtualDir(showVirtual);
          if (vlist) {
            recordTrace('getdents64', showVirtual, `${vlist.length} entries`);
            return finalize({ output: vlist.join('\n') });
          }
        }

        const targetRes = targetArg
          ? resolvePathToNode(files, cwdId, targetArg)
          : { node: cwdId ? active.find((f) => f.id === cwdId) ?? null : null, exists: true };
        if (!targetRes.exists) return finalize({ output: `ls: not found: ${targetArg}`, isError: true });
        const parentId = targetRes.node ? targetRes.node.id : null;
        const list = active
          .filter((f) => f.parentId === parentId)
          .sort((a, b) =>
            a.type !== b.type ? (a.type === 'folder' ? -1 : 1) : a.name.localeCompare(b.name)
          );
        recordTrace('getdents64', targetArg || cwdPath(), `${list.length} entries`);
        if (list.length === 0) return finalize({ output: '(empty)' });
        if (longFmt) {
          const rows = list.map((f) => {
            const meta = kernel.getNodeMeta(f);
            const perm = formatOctalMode(meta.mode, f.type === 'folder');
            const sz = f.type === 'folder' ? 4096 : (f.content?.length ?? 0);
            const dt = new Date(f.updatedAt).toISOString().slice(0, 16).replace('T', ' ');
            return `${perm} ${meta.owner.slice(0, 8).padEnd(8)} ${meta.group.padEnd(6)} ${String(sz).padStart(6)} ${dt} ${f.name}${f.type === 'folder' ? '/' : ''}`;
          });
          return finalize({ output: rows.join('\n') });
        }
        return finalize({
          output: list.map((f) => (f.type === 'folder' ? `${f.name}/` : f.name)).join('\n'),
        });
      }

      case 'cd': {
        const dest = arg || '~';
        if (/^\/(proc|etc|sys|dev)(\/|$)/.test(dest)) {
          const vlist = kernel.listVirtualDir(dest);
          if (!vlist) return finalize({ output: `cd: virtual dir not found: ${dest}`, isError: true });
          setVirtualCwd(dest.replace(/\/+$/, ''));
          return finalize({ output: '' });
        }
        const res = resolvePathToNode(files, virtualCwd ? null : cwdId, dest);
        if (!res.exists || (res.node && res.node.type !== 'folder')) {
          return finalize({ output: `cd: folder not found: ${dest}`, isError: true });
        }
        setVirtualCwd(null);
        setCwdId(res.node ? res.node.id : null);
        return finalize({ output: '' });
      }

      case 'tree': {
        const rootNode = arg ? resolvePathToNode(files, cwdId, arg).node : cwdId ? active.find((f) => f.id === cwdId) ?? null : null;
        const lines: string[] = [rootNode ? `${rootNode.name}/` : '~/'];
        const walk = (parentId: string | null, prefix: string, depth: number) => {
          if (depth > 4) return;
          const items = active
            .filter((f) => f.parentId === parentId)
            .sort((a, b) => a.name.localeCompare(b.name));
          items.forEach((item, idx) => {
            const last = idx === items.length - 1;
            lines.push(`${prefix}${last ? '└── ' : '├── '}${item.name}${item.type === 'folder' ? '/' : ''}`);
            if (item.type === 'folder') walk(item.id, `${prefix}${last ? '    ' : '│   '}`, depth + 1);
          });
        };
        walk(rootNode ? rootNode.id : null, '', 0);
        return finalize({ output: lines.join('\n') });
      }

      case 'find': {
        const term = arg.toLowerCase();
        const matches = active
          .filter((f) => !term || f.name.toLowerCase().includes(term))
          .map((f) => `${formatFolderPath(files, f.parentId)}/${f.name}${f.type === 'folder' ? '/' : ''}`);
        return finalize({ output: matches.join('\n') || '(no matches)' });
      }

      case 'stat': {
        if (!arg) return finalize({ output: 'Usage: stat <file>', isError: true });
        const res = resolvePathToNode(files, cwdId, arg);
        if (!res.exists || !res.node) return finalize({ output: `stat: cannot stat '${arg}'`, isError: true });
        const n = res.node;
        const meta = kernel.getNodeMeta(n);
        return finalize({
          output: [
            `  File: ${n.name}`,
            `  Size: ${n.content?.length ?? 0}\tType: ${n.type}\tInode: ${deterministicInode(n.id)}`,
            `Access: (${meta.mode}/${formatOctalMode(meta.mode, n.type === 'folder')})\tUid: ${meta.owner}\tGid: ${meta.group}`,
            `Modify: ${n.updatedAt}`,
          ].join('\n'),
        });
      }

      case 'chmod': {
        if (restParts.length < 2) {
          return finalize({ output: 'Usage: chmod <octal e.g. 644|444|755> <file>', isError: true });
        }
        const mode = restParts[0];
        const target = restParts.slice(1).join(' ');
        const res = resolvePathToNode(files, cwdId, target);
        if (!res.exists || !res.node) {
          return finalize({ output: `chmod: cannot access '${target}'`, isError: true });
        }
        const c = kernel.setNodeMode(res.node.id, mode);
        return finalize({
          output: c.ok ? `Mode of '${res.node.name}' changed to 0${mode.slice(-3)}` : c.error || 'Error',
          isError: !c.ok,
        });
      }

      case 'mkdir': {
        if (!arg) return finalize({ output: 'Usage: mkdir <name>', isError: true });
        const res = createFileNode(arg, 'folder', cwdId);
        kernel.recordSyscall('VFS', 'mkdir', arg);
        return finalize(res.error ? { output: res.error, isError: true } : { output: `Created folder: ${arg}` });
      }

      case 'touch': {
        if (!arg) return finalize({ output: 'Usage: touch <name>', isError: true });
        const res = createFileNode(arg, 'file', cwdId, '');
        kernel.recordSyscall('VFS', 'touch', arg);
        return finalize(res.error ? { output: res.error, isError: true } : { output: `Created file: ${arg}` });
      }

      case 'cat': {
        if (!arg) return finalize({ output: pipedInput ?? '' });
        const r = readAnyFile(arg);
        if (!r.ok) return finalize({ output: `cat: ${r.err}`, isError: true });
        return finalize({ output: r.content ?? '' });
      }

      case 'diff': {
        if (restParts.length < 2) return finalize({ output: 'Usage: diff <file1> <file2>', isError: true });
        const a = readAnyFile(restParts[0]);
        const b = readAnyFile(restParts[1]);
        if (!a.ok) return finalize({ output: `diff: ${a.err}`, isError: true });
        if (!b.ok) return finalize({ output: `diff: ${b.err}`, isError: true });
        const al = (a.content ?? '').split('\n');
        const bl = (b.content ?? '').split('\n');
        const max = Math.max(al.length, bl.length);
        const diffs: string[] = [];
        for (let i = 0; i < max; i++) {
          if (al[i] !== bl[i]) {
            diffs.push(`@@ line ${i + 1} @@`);
            if (al[i] !== undefined) diffs.push(`- ${al[i]}`);
            if (bl[i] !== undefined) diffs.push(`+ ${bl[i]}`);
          }
        }
        return finalize({ output: diffs.length ? diffs.join('\n') : '(files are identical)' });
      }

      case 'echo':
        return finalize({ output: unquote(arg) });

      case 'date':
        return finalize({ output: new Date().toString() });

      case 'grep': {
        const term = unquote(arg).toLowerCase();
        if (!term) return finalize({ output: 'Usage: grep <pattern>', isError: true });
        const source = pipedInput ?? '';
        const matched = source.split('\n').filter((l) => l.toLowerCase().includes(term));
        return finalize({ output: matched.join('\n') || '(no matches)' });
      }

      case 'sort':
        return finalize({
          output: (pipedInput ?? '').split('\n').sort((a, b) => a.localeCompare(b)).join('\n'),
        });

      case 'uniq': {
        const lines = (pipedInput ?? '').split('\n');
        const out = lines.filter((l, i) => i === 0 || l !== lines[i - 1]);
        return finalize({ output: out.join('\n') });
      }

      case 'head': {
        const n = Math.max(1, parseInt(arg || '5', 10) || 5);
        return finalize({ output: (pipedInput ?? '').split('\n').slice(0, n).join('\n') });
      }

      case 'tail': {
        const n = Math.max(1, parseInt(arg || '5', 10) || 5);
        const lines = (pipedInput ?? '').split('\n');
        return finalize({ output: lines.slice(-n).join('\n') });
      }

      case 'wc': {
        const source = pipedInput ?? '';
        const lines = source ? source.split('\n').length : 0;
        const words = source.trim() ? source.trim().split(/\s+/).length : 0;
        const bytes = new TextEncoder().encode(source).length;
        return finalize({ output: `${lines} lines · ${words} words · ${bytes} bytes` });
      }

      case 'cut': {
        const field = Math.max(1, parseInt(restParts[0] || '1', 10) || 1);
        const delim = restParts[1] ? unquote(restParts[1]) : ' ';
        const out = (pipedInput ?? '')
          .split('\n')
          .map((l) => l.split(delim)[field - 1] ?? '')
          .join('\n');
        return finalize({ output: out });
      }

      case 'sed': {
        const m = arg.match(/^['"]?s\/([^/]*)\/([^/]*)\/([gi]*)['"]?$/);
        if (!m) return finalize({ output: "Usage: sed 's/old/new/g'", isError: true });
        try {
          const flags = m[3].includes('g') ? (m[3].includes('i') ? 'gi' : 'g') : m[3].includes('i') ? 'i' : '';
          const regex = new RegExp(m[1], flags);
          return finalize({ output: (pipedInput ?? '').replace(regex, m[2]) });
        } catch {
          return finalize({ output: 'sed: invalid pattern', isError: true });
        }
      }

      case 'tee': {
        if (!arg) return finalize({ output: 'Usage: tee <file>', isError: true });
        const text = pipedInput ?? '';
        const w = writeToVfsFile(arg, text, false);
        if (!w.ok) return finalize({ output: w.msg, isError: true });
        return finalize({ output: text });
      }

      case 'base64': {
        const source = pipedInput ?? restParts.filter((p) => p !== '-d').join(' ');
        try {
          if (restParts.includes('-d')) {
            const bytes = Uint8Array.from(atob(source.trim()), (c) => c.charCodeAt(0));
            return finalize({ output: new TextDecoder().decode(bytes) });
          }
          const bytes = new TextEncoder().encode(source);
          let bin = '';
          bytes.forEach((b) => {
            bin += String.fromCharCode(b);
          });
          return finalize({ output: btoa(bin) });
        } catch {
          return finalize({ output: 'base64: invalid input', isError: true });
        }
      }

      case 'cp': {
        if (restParts.length < 2) return finalize({ output: 'Usage: cp <src> <dest>', isError: true });
        const src = resolvePathToNode(files, cwdId, restParts[0]);
        if (!src.exists || !src.node || src.node.type !== 'file') {
          return finalize({ output: `cp: file not found: ${restParts[0]}`, isError: true });
        }
        const res = createFileNode(restParts[1], 'file', cwdId, src.node.content ?? '');
        kernel.recordSyscall('VFS', 'copy_file_range', `${restParts[0]} -> ${restParts[1]}`);
        return finalize(res.error ? { output: res.error, isError: true } : { output: `Copied ${restParts[0]} -> ${restParts[1]}` });
      }

      case 'mv': {
        if (restParts.length < 2) return finalize({ output: 'Usage: mv <src> <dest>', isError: true });
        const src = resolvePathToNode(files, cwdId, restParts[0]);
        if (!src.exists || !src.node) return finalize({ output: `mv: not found: ${restParts[0]}`, isError: true });
        if (kernel.isNodeReadOnly(src.node)) {
          return finalize({ output: `mv: Permission denied: ${src.node.name} is read-only`, isError: true });
        }
        const dest = resolvePathToNode(files, cwdId, restParts[1]);
        if (dest.exists && dest.node && dest.node.type === 'folder') {
          const res = updateFileNode(src.node.id, { parentId: dest.node.id });
          return finalize(res.ok ? { output: `Moved ${src.node.name} -> ${dest.node.name}/` } : { output: res.error || 'Error', isError: true });
        }
        const res = updateFileNode(src.node.id, { name: restParts[1] });
        return finalize(res.ok ? { output: `Renamed ${src.node.name} -> ${restParts[1]}` } : { output: res.error || 'Error', isError: true });
      }

      case 'rm': {
        if (!arg) return finalize({ output: 'Usage: rm [--dry-run] <name>', isError: true });
        const isDry = restParts[0] === '--dry-run';
        const targetName = isDry ? restParts.slice(1).join(' ') : arg;
        const target = children.find((f) => f.name === targetName);
        if (!target) return finalize({ output: `rm: not found: ${targetName}`, isError: true });
        if (kernel.isNodeReadOnly(target)) {
          return finalize({
            output: `rm: cannot remove '${targetName}': Read-only permission (${kernel.getNodeMeta(target).mode}). Use chmod 644 ${targetName}.`,
            isError: true,
          });
        }
        if (isDry) return finalize({ output: `[dry-run] Would move "${targetName}" to Trash.` });
        moveFileToTrash(target.id);
        kernel.recordSyscall('VFS', 'unlink', targetName);
        return finalize({ output: `Moved to Trash: ${targetName}` });
      }

      case 'alias': {
        if (!arg) {
          return finalize({
            output: Object.entries(kernel.getAliases())
              .map(([k, v]) => `alias ${k}='${v}'`)
              .join('\n') || '(no aliases)',
          });
        }
        const eq = arg.indexOf('=');
        if (eq <= 0) return finalize({ output: 'Usage: alias name=command', isError: true });
        const k = arg.slice(0, eq).trim();
        const v = unquote(arg.slice(eq + 1));
        kernel.setAlias(k, v);
        return finalize({ output: `alias ${k}='${v}'` });
      }

      case 'unalias':
        return finalize(
          kernel.removeAlias(arg)
            ? { output: `Removed alias: ${arg}` }
            : { output: `unalias: ${arg}: not found`, isError: true }
        );

      case 'env':
        return finalize({
          output: Object.entries(envVars)
            .map(([k, v]) => `${k}=${v}`)
            .join('\n'),
        });

      case 'export': {
        const eq = arg.indexOf('=');
        if (eq <= 0) return finalize({ output: 'Usage: export KEY=VALUE', isError: true });
        const k = arg.slice(0, eq).trim().toUpperCase();
        const v = unquote(arg.slice(eq + 1));
        setEnvVars((prev) => ({ ...prev, [k]: v }));
        return finalize({ output: `Exported ${k}=${v}` });
      }

      case 'history':
        return finalize({
          output: cmdHistory
            .slice()
            .reverse()
            .map((h, i) => `${String(i + 1).padStart(3)}  ${h}`)
            .join('\n') || '(empty)',
        });

      case 'trash': {
        const trashed = getTrashedFiles(files);
        return finalize({
          output: trashed.length === 0 ? '(trash is empty)' : trashed.map((t) => t.name).join('\n'),
        });
      }

      case 'restore': {
        const trashed = getTrashedFiles(files);
        const target = trashed.find((t) => t.name === arg);
        if (!target) return finalize({ output: `restore: not in trash: ${arg}`, isError: true });
        restoreFromTrash(target.id);
        return finalize({ output: `Restored: ${arg}` });
      }

      case 'undo':
        return finalize({ output: undo() ? 'Undid last file operation.' : 'Nothing to undo.' });

      case 'redo':
        return finalize({ output: redo() ? 'Redid file operation.' : 'Nothing to redo.' });

      case 'plugins':
        return finalize({
          output: plugins.length
            ? plugins.map((p) => `${p.command} [${p.enabled ? 'on' : 'off'}] - ${p.title}`).join('\n')
            : '(no plugins)',
        });

      case 'run': {
        const res = resolvePathToNode(files, cwdId, arg);
        if (!res.exists || !res.node || res.node.type !== 'file') {
          return finalize({ output: `run: script not found: ${arg}`, isError: true });
        }
        const lines = (res.node.content ?? '')
          .split('\n')
          .map((l) => l.trim())
          .filter((l) => l && !l.startsWith('#'));
        const out: string[] = [];
        for (const l of lines) {
          const r = executeStage(l, null, trace);
          if (r.output) out.push(r.output);
        }
        return finalize({ output: out.join('\n') || `Executed ${res.node.name}` });
      }

      case 'workspace': {
        const idx = parseInt(arg, 10) - 1;
        const targetWs = settings.workspaces[idx];
        if (!targetWs) return finalize({ output: 'Usage: workspace 1|2|3', isError: true });
        switchWorkspace(targetWs.id);
        return finalize({ output: `Switched to workspace ${idx + 1}` });
      }

      case 'tile':
        tileCurrentWorkspace();
        return finalize({ output: 'Tiled visible windows.' });

      case 'notify':
        if (!arg) return finalize({ output: 'Usage: notify <message>', isError: true });
        pushNotification(arg, undefined, 'info');
        return finalize({ output: 'Notification sent.' });

      case 'open': {
        const appArg = arg.toLowerCase() as AppId;
        if (!ALL_APP_IDS.includes(appArg)) {
          return finalize({ output: `Unknown app. Try: ${ALL_APP_IDS.join(', ')}`, isError: true });
        }
        openApp(appArg);
        recordTrace('execve', `/usr/bin/myos-${appArg}`, '0');
        return finalize({ output: `Opened ${appArg}` });
      }

      case 'lock':
        lockSystem();
        return finalize({ output: 'Screen locked.' });

      case 'theme':
        if (arg === 'dark' || arg === 'light') {
          updateSettings({ theme: arg });
          return finalize({ output: `Theme set to ${arg}` });
        }
        return finalize({ output: 'Usage: theme dark | light', isError: true });

      case 'lang':
        if (arg === 'ar' || arg === 'en' || arg === 'fr') {
          updateSettings({ language: arg });
          return finalize({ output: `Language set to ${arg}` });
        }
        return finalize({ output: 'Usage: lang ar | en | fr', isError: true });

      case 'git': {
        const sub = (parts[1] || 'status').toLowerCase();
        if (sub === 'init') {
          localGit.init();
          return finalize({ output: 'Initialized empty My-os Local Git repository.' });
        }
        if (sub === 'status') {
          const st = localGit.status(files);
          if (!st.initialized) return finalize({ output: 'Not a git repository. Run: git init' });
          return finalize({
            output: [
              `On branch ${st.branch}`,
              `Added: ${st.added.length ? st.added.join(', ') : 'none'}`,
              `Modified: ${st.modified.length ? st.modified.join(', ') : 'none'}`,
              `Deleted: ${st.deleted.length ? st.deleted.join(', ') : 'none'}`,
            ].join('\n'),
          });
        }
        if (sub === 'commit') {
          const msg = unquote(parts.slice(2).join(' ').replace(/^-m\s+/i, ''));
          const res = localGit.commit(files, msg, settings.userName);
          if (!res.ok) return finalize({ output: res.error || 'Commit failed', isError: true });
          return finalize({ output: `[${res.commit?.branch} ${res.commit?.id}] ${res.commit?.message}` });
        }
        if (sub === 'log') {
          const commits = localGit.log(12);
          if (!commits.length) return finalize({ output: 'No commits yet.' });
          return finalize({
            output: commits
              .map((c) => `${c.id} (${c.branch}) ${c.message} — ${new Date(c.timestamp).toLocaleString()}`)
              .join('\n'),
          });
        }
        if (sub === 'branch') {
          const bName = parts[2];
          if (!bName) {
            const st = localGit.getState();
            return finalize({ output: st.branches.map((b) => (b === st.branch ? `* ${b}` : `  ${b}`)).join('\n') });
          }
          const res = localGit.createBranch(bName);
          if (!res.ok) return finalize({ output: res.error || 'Branch failed', isError: true });
          return finalize({ output: `Switched to branch '${res.branch}'` });
        }
        if (sub === 'rollback' && parts[2]) {
          const target = localGit.getCommit(parts[2]);
          if (!target) return finalize({ output: `Commit ${parts[2]} not found.`, isError: true });
          let n = 0;
          for (const [id, entry] of Object.entries(target.snapshot)) {
            const exists = files.find((f) => f.id === id);
            if (exists) updateFileNode(id, { name: entry.name, content: entry.content });
            else createFileNode(entry.name, 'file', entry.parentId, entry.content);
            n++;
          }
          return finalize({ output: `Rolled back to ${target.id} (${n} files restored).` });
        }
        return finalize({ output: 'Usage: git init | status | commit -m "msg" | log | branch [name] | rollback <id>', isError: true });
      }

      case 'mypkg': {
        const sub = (parts[1] || 'list').toLowerCase();
        if (sub === 'list' || sub === 'ls') {
          if (!customApps.apps.length) return finalize({ output: 'No custom apps installed.' });
          return finalize({
            output: customApps.apps
              .map((a) => `${a.id}  v${a.versions.length}  ${a.nameEn} (${a.nameAr})`)
              .join('\n'),
          });
        }
        if (sub === 'info' && parts[2]) {
          const app = customApps.apps.find((a) => a.id === parts[2] || a.nameEn.toLowerCase().includes(parts[2].toLowerCase()));
          if (!app) return finalize({ output: `Package ${parts[2]} not found.`, isError: true });
          return finalize({
            output: `${app.nameEn} / ${app.nameAr}\nID: ${app.id}\nVersions: ${app.versions.length}\nPerms: ${app.permissions.join(', ') || 'none'}\nSize: ${app.html.length} bytes`,
          });
        }
        if (sub === 'remove' && parts[2]) {
          const app = customApps.getAppById(parts[2]);
          if (!app) return finalize({ output: `Package ${parts[2]} not found.`, isError: true });
          customApps.deleteApp(app.id);
          return finalize({ output: `Removed package ${app.nameEn} (${app.id})` });
        }
        if (sub === 'versions' && parts[2]) {
          const app = customApps.getAppById(parts[2]);
          if (!app) return finalize({ output: `Package ${parts[2]} not found.`, isError: true });
          return finalize({
            output: app.versions.map((v) => `v${v.version}  ${v.changelog}  (${v.createdAt})`).join('\n'),
          });
        }
        if (sub === 'rollback' && parts[2] && parts[3]) {
          const ok = customApps.rollbackAppVersion(parts[2], parseInt(parts[3], 10));
          return finalize({
            output: ok ? `Rolled back ${parts[2]} to v${parts[3]}` : 'Rollback failed.',
            isError: !ok,
          });
        }
        return finalize({ output: 'Usage: mypkg list | info <id> | versions <id> | rollback <id> <ver> | remove <id>', isError: true });
      }

      default:
        return finalize({ output: `mysh: command not found: ${cmd}. Type help.`, isError: true });
    }
  };

  const runPipeline = (pipelineStr: string, trace?: SyscallRecord[]): { output: string; isError: boolean; cleared: boolean } => {
    const stages = splitIgnoringQuotes(pipelineStr, '|').map((st) => st.trim()).filter(Boolean);
    let piped: string | null = null;
    let isError = false;
    let cleared = false;
    for (const st of stages) {
      const res = executeStage(st, piped, trace);
      if (res.handled) {
        cleared = true;
        break;
      }
      if (res.isError) {
        piped = res.output;
        isError = true;
        break;
      }
      piped = res.output;
    }
    return { output: piped ?? '', isError, cleared };
  };

  const runCommand = (raw: string) => {
    const line = raw.trim();
    const host = kernel.getSysctl()['kernel.hostname'];
    push('cmd', `${settings.userName || 'user'}@${host}:${cwdPath()} $ ${line}`);
    if (!line || line.startsWith('#')) return;

    setCmdHistory((prev) => [line, ...prev].slice(0, 80));
    setHistoryIndex(-1);

    // Async SHA-256 helper
    if (line.toLowerCase().startsWith('sha256')) {
      const arg = line.slice(6).trim();
      const targetNode = arg ? resolvePathToNode(files, cwdId, arg).node : null;
      const content = targetNode?.type === 'file' ? targetNode.content ?? '' : unquote(arg);
      if (!crypto?.subtle) {
        push('err', 'sha256: Web Crypto API unavailable');
        return;
      }
      void crypto.subtle
        .digest('SHA-256', new TextEncoder().encode(content))
        .then((buf) => {
          const hex = Array.from(new Uint8Array(buf))
            .map((b) => b.toString(16).padStart(2, '0'))
            .join('');
          push('out', `${hex}  ${targetNode ? targetNode.name : '-'}`);
        })
        .catch(() => push('err', 'sha256: hashing failed'));
      return;
    }

    // Async AI command translator (preview only, gemini-3.5-flash-lite)
    if (line.toLowerCase().startsWith('ai ')) {
      const reqText = line.slice(3).trim();
      if (!reqText) {
        push('err', 'Usage: ai <describe the command you want>');
        return;
      }
      if (ai.config.localOnly) {
        push('err', 'Local-Only mode is enabled. Disable it in Control Center to use ai commands.');
        return;
      }
      push('sys', 'Translating via gemini-3.5-flash-lite (preview only)...');
      void transformWithAI({
        text: reqText,
        task: 'Translate this request into a single valid My-os mysh command (available: ls -la, cd, pwd, tree, find, stat, chmod, cat /proc/*, diff, grep, sort, uniq, head, tail, wc, sed, sha256, ps, top, kill, pkill, renice, systemctl, sysctl, dmesg, crontab, fastfetch, strace, open <app>, workspace <1|2|3>, tile, lock, notify, theme, lang). Reply with the command on line 1 and one short explanation sentence on line 2.',
        systemInstruction: 'Output only the suggested command and concise explanation. Never claim it executed.',
        model: 'gemini-3.5-flash-lite',
      })
        .then((res) => {
          push('out', `[AI Preview · ${res.model}]\n${res.output}\n(Review before executing.)`);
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
        .catch((err) => push('err', err instanceof Error ? err.message : String(err)));
      return;
    }

    // strace wrapper
    if (line.toLowerCase().startsWith('strace ')) {
      const inner = line.slice(7).trim();
      const trace: SyscallRecord[] = [];
      const res = runPipeline(inner, trace);
      if (res.output) push(res.isError ? 'err' : 'out', res.output);
      const traceLines = trace.map(
        (t) => `${t.name}(${t.args}) = ${t.result} <${(t.durationUs / 1000).toFixed(3)}ms>`
      );
      push(
        'sys',
        traceLines.length
          ? `[strace]\n${traceLines.join('\n')}`
          : `[strace] command completed (no traced VFS/kernel syscalls)`
      );
      return;
    }

    // Chained commands with &&
    const chains = splitIgnoringQuotes(line, '&&').map((c) => c.trim()).filter(Boolean);
    for (const chunk of chains) {
      const res = runPipeline(chunk);
      if (res.cleared) break;
      if (res.output) push(res.isError ? 'err' : 'out', res.output);
      if (res.isError) break;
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
        'help', 'clear', 'pwd', 'ls', 'cd', 'tree', 'find', 'stat', 'chmod', 'mkdir', 'touch',
        'cat', 'diff', 'cp', 'mv', 'rm', 'trash', 'restore', 'undo', 'redo', 'grep', 'sort',
        'uniq', 'head', 'tail', 'wc', 'cut', 'sed', 'tee', 'base64', 'sha256', 'ps', 'top',
        'kill', 'pkill', 'renice', 'systemctl', 'sysctl', 'dmesg', 'strace', 'crontab',
        'uname', 'uptime', 'free', 'df', 'lscpu', 'hostname', 'fastfetch', 'neofetch',
        'alias', 'unalias', 'env', 'export', 'history', 'open', 'workspace', 'tile', 'lock',
        'notify', 'theme', 'lang', 'whoami', 'date', 'plugins', 'run', 'ai',
      ];
      const trimmed = input.trimStart();
      if (trimmed.startsWith('open ')) {
        const partial = trimmed.slice(5).toLowerCase();
        const match = ALL_APP_IDS.find((id) => id.startsWith(partial));
        if (match) setInput(`open ${match}`);
      } else if (trimmed.includes(' ')) {
        const idx = trimmed.lastIndexOf(' ');
        const prefix = trimmed.slice(0, idx + 1);
        const token = trimmed.slice(idx + 1).toLowerCase();
        const active = getActiveFiles(files).filter((f) => f.parentId === cwdId);
        const matchFile = active.find((f) => f.name.toLowerCase().startsWith(token));
        if (matchFile) {
          setInput(`${prefix}${matchFile.name}`);
        } else {
          const vpaths = ['/proc/', '/proc/version', '/proc/meminfo', '/proc/cpuinfo', '/proc/mounts', '/etc/os-release', '/etc/crontab', '/sys/kernel/version'];
          const mv = vpaths.find((p) => p.startsWith(token));
          if (mv) setInput(`${prefix}${mv}`);
        }
      } else {
        const match = baseCmds.find((c) => c.startsWith(trimmed.toLowerCase()));
        if (match) setInput(match);
      }
    }
  };

  const host = kernel.getSysctl()['kernel.hostname'];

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
                  : entry.type === 'sys'
                    ? 'text-amber-300/90'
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
        <span className="text-emerald-400 whitespace-nowrap">
          {settings.userName || 'user'}@{host}:{cwdPath()} $
        </span>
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
