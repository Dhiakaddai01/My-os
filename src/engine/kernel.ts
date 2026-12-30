import { AppId, FileNode, WindowState } from '../types';
import { APP_REGISTRY } from './appRegistry';

export type KernelFacility = 'KERN' | 'VFS' | 'PROC' | 'SCHED' | 'SEC' | 'CRON' | 'IPC' | 'SYS';
export type KernelLogLevel = 'info' | 'warn' | 'err';
export type PosixSignal = 'SIGTERM' | 'SIGKILL' | 'SIGSTOP' | 'SIGCONT' | 'SIGHUP' | 'SIGUSR1' | 'SIGUSR2';

export interface DmesgEntry {
  seq: number;
  bootSeconds: number;
  level: KernelLogLevel;
  facility: KernelFacility;
  message: string;
  at: string;
}

export interface KernelProcess {
  pid: number;
  ppid: number;
  name: string;
  cmd: string;
  user: string;
  state: 'R' | 'S' | 'T';
  nice: number;
  appId?: AppId;
  windowId?: string;
  workspaceId?: string;
  capabilities: string[];
  syscalls: number;
  startedAt: number;
  isSystem: boolean;
}

export interface KernelService {
  id: string;
  unit: string;
  descriptionAr: string;
  descriptionEn: string;
  active: boolean;
  enabled: boolean;
  pid: number;
  startedAt: number;
  restarts: number;
}

export interface CronJob {
  id: string;
  label: string;
  intervalSec: number;
  command: string;
  enabled: boolean;
  lastRunAt: string | null;
  runCount: number;
}

export interface SysctlConfig {
  'kernel.hostname': string;
  'kernel.max_windows': number;
  'kernel.strict_perms': 0 | 1;
  'kernel.audit_syscalls': 0 | 1;
  'kernel.dmesg_level': 'info' | 'warn' | 'err';
  'vm.swappiness': number;
  'fs.protected_trash': 0 | 1;
}

export interface VfsNodeMeta {
  mode: string; // e.g. '0644', '0755', '0444'
  owner: string;
  group: string;
}

const KEYS = {
  services: 'myos_kernel_services_v1',
  sysctl: 'myos_kernel_sysctl_v1',
  vfsMeta: 'myos_kernel_vfs_meta_v1',
  cron: 'myos_kernel_cron_v1',
  aliases: 'myos_kernel_aliases_v1',
};

const DEFAULT_SYSCTL: SysctlConfig = {
  'kernel.hostname': 'myos-workstation',
  'kernel.max_windows': 24,
  'kernel.strict_perms': 1,
  'kernel.audit_syscalls': 1,
  'kernel.dmesg_level': 'info',
  'vm.swappiness': 35,
  'fs.protected_trash': 1,
};

function createDefaultServices(bootMs: number): KernelService[] {
  return [
    {
      id: 'myinit',
      unit: 'myinit.service',
      descriptionAr: 'نواة التهيئة وإدارة النظام (PID 1)',
      descriptionEn: 'Kernel init & supervisor (PID 1)',
      active: true,
      enabled: true,
      pid: 1,
      startedAt: bootMs,
      restarts: 0,
    },
    {
      id: 'vfs-syncd',
      unit: 'vfs-syncd.service',
      descriptionAr: 'خادم مزامنة نظام الملفات الافتراضي',
      descriptionEn: 'Virtual filesystem persistence daemon',
      active: true,
      enabled: true,
      pid: 3,
      startedAt: bootMs,
      restarts: 0,
    },
    {
      id: 'compositor',
      unit: 'compositor.service',
      descriptionAr: 'محرك تركيب النوافذ وتقسيم الشاشة',
      descriptionEn: 'Window compositor & snap layout engine',
      active: true,
      enabled: true,
      pid: 4,
      startedAt: bootMs,
      restarts: 0,
    },
    {
      id: 'crond',
      unit: 'crond.service',
      descriptionAr: 'مجدول المهام الدورية في الخلفية',
      descriptionEn: 'Background cron task scheduler',
      active: true,
      enabled: true,
      pid: 6,
      startedAt: bootMs,
      restarts: 0,
    },
    {
      id: 'sandboxd',
      unit: 'sandboxd.service',
      descriptionAr: 'عازل تشغيل التطبيقات المخصصة',
      descriptionEn: 'Isolated custom app sandbox manager',
      active: true,
      enabled: true,
      pid: 7,
      startedAt: bootMs,
      restarts: 0,
    },
    {
      id: 'ai-proxyd',
      unit: 'ai-proxyd.service',
      descriptionAr: 'وسيط الذكاء المدمج (gemini-3.5-flash-lite)',
      descriptionEn: 'Embedded AI bridge (gemini-3.5-flash-lite)',
      active: true,
      enabled: true,
      pid: 8,
      startedAt: bootMs,
      restarts: 0,
    },
  ];
}

const MAX_DMESG = 260;

function safeReadJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function safeWriteJson(key: string, value: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota issues
  }
}

export function deterministicInode(id: string): number {
  let hash = 2166136261;
  for (let i = 0; i < id.length; i++) {
    hash ^= id.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return 10000 + (Math.abs(hash) % 899999);
}

export function formatOctalMode(mode: string, isDir: boolean): string {
  const clean = /^[0-7]{3,4}$/.test(mode) ? mode.slice(-3) : isDir ? '755' : '644';
  const digits = clean.split('').map((c) => parseInt(c, 10));
  const perms = digits
    .map((d) => `${d & 4 ? 'r' : '-'}${d & 2 ? 'w' : '-'}${d & 1 ? 'x' : '-'}`)
    .join('');
  return `${isDir ? 'd' : '-'}${perms}`;
}

export interface SyscallRecord {
  name: string;
  args: string;
  result: string;
  durationUs: number;
}

class MyKernel {
  readonly version = '6.12.0-myos-posix';
  readonly release = 'My-os 27 (Liquid Kernel)';
  readonly bootTimeMs = Date.now();

  private dmesgSeq = 1;
  private dmesgBuffer: DmesgEntry[] = [];
  private syscallCount = 0;
  private ipcEventCount = 0;
  private listeners = new Set<() => void>();

  private windowPidMap = new Map<string, number>();
  private pidNiceMap = new Map<number, number>();
  private pidSyscallsMap = new Map<number, number>();
  private nextPid = 100;

  private services: KernelService[] = [];
  private sysctl: SysctlConfig = { ...DEFAULT_SYSCTL };
  private vfsMeta: Record<string, VfsNodeMeta> = {};
  private cronJobs: CronJob[] = [];
  private aliases: Record<string, string> = {};

  private initialized = false;
  private currentWindows: WindowState[] = [];
  private currentUser = 'user';
  private lastSyscallTick = 0;
  private recentSyscallsPerSec = 0;

  private ensureInit(): void {
    if (this.initialized) return;
    this.initialized = true;

    const savedSysctl = safeReadJson<Partial<SysctlConfig>>(KEYS.sysctl, {});
    this.sysctl = {
      ...DEFAULT_SYSCTL,
      ...savedSysctl,
      'kernel.hostname': String(savedSysctl['kernel.hostname'] || DEFAULT_SYSCTL['kernel.hostname'])
        .replace(/[^a-zA-Z0-9._-]/g, '')
        .slice(0, 48) || DEFAULT_SYSCTL['kernel.hostname'],
      'kernel.max_windows': Math.max(4, Math.min(64, Number(savedSysctl['kernel.max_windows']) || 24)),
      'vm.swappiness': Math.max(0, Math.min(100, Number(savedSysctl['vm.swappiness']) || 35)),
    };

    const defaults = createDefaultServices(this.bootTimeMs);
    const savedSvcs = safeReadJson<Array<Partial<KernelService>>>(KEYS.services, []);
    this.services = defaults.map((def) => {
      const match = savedSvcs.find((s) => s.id === def.id);
      if (!match) return def;
      return {
        ...def,
        active: def.id === 'myinit' ? true : typeof match.active === 'boolean' ? match.active : def.active,
        enabled: typeof match.enabled === 'boolean' ? match.enabled : def.enabled,
        restarts: typeof match.restarts === 'number' ? match.restarts : 0,
      };
    });

    this.vfsMeta = safeReadJson<Record<string, VfsNodeMeta>>(KEYS.vfsMeta, {});
    this.cronJobs = safeReadJson<CronJob[]>(KEYS.cron, []);
    this.aliases = safeReadJson<Record<string, string>>(KEYS.aliases, {
      ll: 'ls -la',
      la: 'ls -a',
      cls: 'clear',
      sysinfo: 'fastfetch',
      ports: 'systemctl status',
    });

    this.log('KERN', 'info', `Booting ${this.release} kernel ${this.version}`);
    this.log('PROC', 'info', 'PID 1 (myinit) initialized core supervisor subsystems');
    this.log('VFS', 'info', 'Mounted virtual root (/), /proc, /sys, /dev, /etc');
    this.log('SEC', 'info', `strict_perms=${this.sysctl['kernel.strict_perms']}, isolated sandboxd active`);
  }

  subscribe(fn: () => void): () => void {
    this.ensureInit();
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  private emit(): void {
    this.ipcEventCount += 1;
    this.listeners.forEach((fn) => {
      try {
        fn();
      } catch {
        // Isolate subscriber errors
      }
    });
  }

  getUptimeSec(): number {
    return Math.max(0, (Date.now() - this.bootTimeMs) / 1000);
  }

  getSyscallCount(): number {
    return this.syscallCount;
  }

  getIpcEventCount(): number {
    return this.ipcEventCount;
  }

  recordSyscall(facility: KernelFacility, name: string, detail?: string, pid?: number): void {
    this.ensureInit();
    this.syscallCount += 1;
    const now = Date.now();
    if (now - this.lastSyscallTick > 1000) {
      this.recentSyscallsPerSec = 1;
      this.lastSyscallTick = now;
    } else {
      this.recentSyscallsPerSec += 1;
    }
    if (pid) {
      this.pidSyscallsMap.set(pid, (this.pidSyscallsMap.get(pid) ?? 0) + 1);
    }
    if (this.sysctl['kernel.audit_syscalls'] && detail) {
      this.log(facility, 'info', `${name}: ${detail}`);
    }
  }

  log(facility: KernelFacility, level: KernelLogLevel, message: string): void {
    this.ensureInit();
    const entry: DmesgEntry = {
      seq: this.dmesgSeq++,
      bootSeconds: Number(this.getUptimeSec().toFixed(3)),
      level,
      facility,
      message: String(message || '').slice(0, 260),
      at: new Date().toISOString(),
    };
    this.dmesgBuffer.push(entry);
    if (this.dmesgBuffer.length > MAX_DMESG) {
      this.dmesgBuffer = this.dmesgBuffer.slice(-MAX_DMESG);
    }
    this.emit();
  }

  getDmesg(filterLevel?: KernelLogLevel): DmesgEntry[] {
    this.ensureInit();
    if (!filterLevel) return [...this.dmesgBuffer];
    return this.dmesgBuffer.filter((e) => e.level === filterLevel);
  }

  clearDmesg(): void {
    this.ensureInit();
    this.dmesgBuffer = [];
    this.log('KERN', 'info', 'Ring buffer cleared by operator');
  }

  syncWindows(windows: WindowState[], userName: string): void {
    this.ensureInit();
    this.currentWindows = windows;
    this.currentUser = userName || 'user';

    const aliveIds = new Set(windows.map((w) => w.id));

    // Register new windows as PIDs
    for (const w of windows) {
      if (!this.windowPidMap.has(w.id)) {
        const pid = this.nextPid++;
        this.windowPidMap.set(w.id, pid);
        this.pidNiceMap.set(pid, 0);
        this.pidSyscallsMap.set(pid, 1);
        this.log('PROC', 'info', `spawn pid=${pid} ppid=4 app=${w.appId} ws=${w.workspaceId}`);
      }
    }

    // Reap closed windows
    for (const [winId, pid] of Array.from(this.windowPidMap.entries())) {
      if (!aliveIds.has(winId)) {
        this.windowPidMap.delete(winId);
        this.pidNiceMap.delete(pid);
        this.pidSyscallsMap.delete(pid);
        this.log('PROC', 'info', `exit pid=${pid} status=0 (reaped)`);
      }
    }
  }

  getProcesses(windows?: WindowState[], userName?: string): KernelProcess[] {
    this.ensureInit();
    const wins = windows ?? this.currentWindows;
    const usr = userName ?? this.currentUser;

    const systemProcs: KernelProcess[] = [
      {
        pid: 1,
        ppid: 0,
        name: 'myinit',
        cmd: '/sbin/myinit --system',
        user: 'root',
        state: 'S',
        nice: -20,
        capabilities: ['CAP_SYS_ADMIN', 'CAP_SYS_BOOT'],
        syscalls: this.syscallCount + 12,
        startedAt: this.bootTimeMs,
        isSystem: true,
      },
      {
        pid: 2,
        ppid: 0,
        name: 'kthreadd',
        cmd: '[kthreadd]',
        user: 'root',
        state: 'S',
        nice: 0,
        capabilities: ['CAP_SYS_RESOURCE'],
        syscalls: 8,
        startedAt: this.bootTimeMs,
        isSystem: true,
      },
      ...this.services
        .filter((s) => s.pid !== 1)
        .map((svc) => ({
          pid: svc.pid,
          ppid: 1,
          name: svc.id,
          cmd: `/usr/lib/myos/${svc.unit}`,
          user: 'root',
          state: (svc.active ? 'S' : 'T') as 'S' | 'T',
          nice: svc.id === 'compositor' ? -5 : 0,
          capabilities: ['CAP_IPC_LOCK'],
          syscalls: svc.restarts + (svc.active ? 5 : 0),
          startedAt: svc.startedAt,
          isSystem: true,
        })),
    ];

    const appProcs: KernelProcess[] = wins.map((w) => {
      let pid = this.windowPidMap.get(w.id);
      if (!pid) {
        pid = this.nextPid++;
        this.windowPidMap.set(w.id, pid);
      }
      const entry = APP_REGISTRY[w.appId];
      return {
        pid,
        ppid: 4,
        name: w.appId,
        cmd: `/usr/bin/myos-${w.appId}${w.payload?.customAppId ? ` --app=${w.payload.customAppId}` : ''}`,
        user: usr,
        state: w.isMinimized ? 'T' : 'R',
        nice: this.pidNiceMap.get(pid) ?? 0,
        appId: w.appId,
        windowId: w.id,
        workspaceId: w.workspaceId,
        capabilities: entry?.capabilities ?? [],
        syscalls: this.pidSyscallsMap.get(pid) ?? 1,
        startedAt: this.bootTimeMs,
        isSystem: false,
      };
    });

    return [...systemProcs, ...appProcs].sort((a, b) => a.pid - b.pid);
  }

  getPidForWindow(windowId: string): number | undefined {
    return this.windowPidMap.get(windowId);
  }

  setNice(pid: number, niceValue: number): { ok: boolean; error?: string } {
    this.ensureInit();
    const clamped = Math.max(-20, Math.min(19, Math.round(niceValue)));
    const proc = this.getProcesses().find((p) => p.pid === pid);
    if (!proc) return { ok: false, error: `renice: no such process: ${pid}` };
    if (proc.isSystem && pid <= 2) {
      return { ok: false, error: `renice: permission denied for kernel pid ${pid}` };
    }
    this.pidNiceMap.set(pid, clamped);
    this.log('SCHED', 'info', `renice pid=${pid} (${proc.name}) nice=${clamped}`);
    this.emit();
    return { ok: true };
  }

  // Services (systemctl)
  getServices(): KernelService[] {
    this.ensureInit();
    return this.services.map((s) => ({ ...s }));
  }

  controlService(
    unitOrId: string,
    action: 'start' | 'stop' | 'restart' | 'enable' | 'disable'
  ): { ok: boolean; message: string } {
    this.ensureInit();
    const clean = unitOrId.trim().replace(/\.service$/i, '').toLowerCase();
    const idx = this.services.findIndex((s) => s.id.toLowerCase() === clean);
    if (idx === -1) {
      return { ok: false, message: `Unit ${unitOrId} not found.` };
    }
    const svc = this.services[idx];
    if (svc.id === 'myinit' && (action === 'stop' || action === 'disable')) {
      return { ok: false, message: 'Refusing to stop PID 1 (myinit.service).' };
    }

    if (action === 'start') {
      svc.active = true;
      svc.startedAt = Date.now();
    } else if (action === 'stop') {
      svc.active = false;
    } else if (action === 'restart') {
      svc.active = true;
      svc.startedAt = Date.now();
      svc.restarts += 1;
    } else if (action === 'enable') {
      svc.enabled = true;
    } else if (action === 'disable') {
      svc.enabled = false;
    }

    safeWriteJson(KEYS.services, this.services);
    this.log('SYS', 'info', `systemctl ${action} ${svc.unit} -> active=${svc.active} enabled=${svc.enabled}`);
    this.emit();
    return {
      ok: true,
      message: `${svc.unit}: ${svc.active ? 'active (running)' : 'inactive (dead)'} · ${svc.enabled ? 'enabled' : 'disabled'}`,
    };
  }

  isServiceActive(id: string): boolean {
    this.ensureInit();
    return this.services.find((s) => s.id === id)?.active ?? false;
  }

  // sysctl
  getSysctl(): SysctlConfig {
    this.ensureInit();
    return { ...this.sysctl };
  }

  setSysctl(key: string, rawVal: string): { ok: boolean; message: string } {
    this.ensureInit();
    if (!(key in this.sysctl)) {
      return { ok: false, message: `sysctl: cannot stat /proc/sys/${key.replace(/\./g, '/')}: No such key` };
    }
    const k = key as keyof SysctlConfig;
    if (k === 'kernel.hostname') {
      const clean = rawVal.replace(/[^a-zA-Z0-9._-]/g, '').slice(0, 48);
      if (!clean) return { ok: false, message: 'Invalid hostname' };
      this.sysctl[k] = clean;
    } else if (k === 'kernel.max_windows') {
      const n = parseInt(rawVal, 10);
      if (Number.isNaN(n) || n < 4 || n > 64) {
        return { ok: false, message: 'kernel.max_windows must be between 4 and 64' };
      }
      this.sysctl[k] = n;
    } else if (k === 'vm.swappiness') {
      const n = parseInt(rawVal, 10);
      if (Number.isNaN(n) || n < 0 || n > 100) {
        return { ok: false, message: 'vm.swappiness must be between 0 and 100' };
      }
      this.sysctl[k] = n;
    } else if (k === 'kernel.dmesg_level') {
      if (rawVal !== 'info' && rawVal !== 'warn' && rawVal !== 'err') {
        return { ok: false, message: 'kernel.dmesg_level must be info | warn | err' };
      }
      this.sysctl[k] = rawVal;
    } else {
      const b = rawVal === '1' || rawVal === 'true' ? 1 : rawVal === '0' || rawVal === 'false' ? 0 : null;
      if (b === null) return { ok: false, message: `${key} must be 0 or 1` };
      this.sysctl[k] = b;
    }

    safeWriteJson(KEYS.sysctl, this.sysctl);
    this.log('SYS', 'info', `sysctl ${k} = ${this.sysctl[k]}`);
    this.emit();
    return { ok: true, message: `${k} = ${this.sysctl[k]}` };
  }

  // VFS POSIX Metadata (chmod/stat)
  getNodeMeta(node: FileNode): VfsNodeMeta {
    this.ensureInit();
    const existing = this.vfsMeta[node.id];
    if (existing) return existing;
    return {
      mode: node.type === 'folder' ? '0755' : '0644',
      owner: this.currentUser,
      group: 'users',
    };
  }

  setNodeMode(nodeId: string, octalMode: string): { ok: boolean; error?: string } {
    this.ensureInit();
    const normalized = octalMode.trim().replace(/^0+/, '') || '0';
    if (!/^[0-7]{3}$/.test(normalized)) {
      return { ok: false, error: `chmod: invalid mode: '${octalMode}' (use 3 octal digits, e.g. 644, 755, 444)` };
    }
    const prev = this.vfsMeta[nodeId] || { mode: '0644', owner: this.currentUser, group: 'users' };
    this.vfsMeta[nodeId] = { ...prev, mode: `0${normalized}` };
    safeWriteJson(KEYS.vfsMeta, this.vfsMeta);
    this.log('SEC', 'info', `chmod 0${normalized} inode=${deterministicInode(nodeId)}`);
    this.emit();
    return { ok: true };
  }

  isNodeReadOnly(node: FileNode): boolean {
    if (!this.sysctl['kernel.strict_perms']) return false;
    const mode = this.getNodeMeta(node).mode.slice(-3);
    const ownerDigit = parseInt(mode[0] || '6', 10);
    return (ownerDigit & 2) === 0;
  }

  // Cron scheduler
  getCronJobs(): CronJob[] {
    this.ensureInit();
    return this.cronJobs.map((j) => ({ ...j }));
  }

  addCronJob(label: string, intervalSec: number, command: string): CronJob {
    this.ensureInit();
    const job: CronJob = {
      id: `cron-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
      label: label.trim().slice(0, 60) || command.slice(0, 40),
      intervalSec: Math.max(10, Math.min(86400, Math.round(intervalSec))),
      command: command.trim().slice(0, 160),
      enabled: true,
      lastRunAt: null,
      runCount: 0,
    };
    this.cronJobs = [...this.cronJobs, job].slice(-25);
    safeWriteJson(KEYS.cron, this.cronJobs);
    this.log('CRON', 'info', `Added job "${job.label}" every ${job.intervalSec}s`);
    this.emit();
    return job;
  }

  toggleCronJob(id: string): void {
    this.ensureInit();
    this.cronJobs = this.cronJobs.map((j) => (j.id === id ? { ...j, enabled: !j.enabled } : j));
    safeWriteJson(KEYS.cron, this.cronJobs);
    this.emit();
  }

  removeCronJob(id: string): void {
    this.ensureInit();
    this.cronJobs = this.cronJobs.filter((j) => j.id !== id);
    safeWriteJson(KEYS.cron, this.cronJobs);
    this.log('CRON', 'info', `Removed job ${id}`);
    this.emit();
  }

  markCronJobExecuted(id: string): void {
    this.ensureInit();
    const now = new Date().toISOString();
    this.cronJobs = this.cronJobs.map((j) =>
      j.id === id ? { ...j, lastRunAt: now, runCount: j.runCount + 1 } : j
    );
    safeWriteJson(KEYS.cron, this.cronJobs);
    this.emit();
  }

  // Shell aliases
  getAliases(): Record<string, string> {
    this.ensureInit();
    return { ...this.aliases };
  }

  setAlias(name: string, expansion: string): void {
    this.ensureInit();
    const clean = name.trim().replace(/[^a-zA-Z0-9_-]/g, '');
    if (!clean) return;
    this.aliases[clean] = expansion.trim();
    safeWriteJson(KEYS.aliases, this.aliases);
    this.emit();
  }

  removeAlias(name: string): boolean {
    this.ensureInit();
    if (!(name in this.aliases)) return false;
    delete this.aliases[name];
    safeWriteJson(KEYS.aliases, this.aliases);
    this.emit();
    return true;
  }

  // Virtual Kernel Files (/proc, /etc, /sys, /dev)
  listVirtualDir(path: string): string[] | null {
    this.ensureInit();
    const norm = path.replace(/\/+$/, '') || '/';
    if (norm === '/proc') {
      const pids = this.getProcesses().map((p) => String(p.pid));
      return ['cmdline', 'cpuinfo', 'loadavg', 'meminfo', 'mounts', 'services', 'uptime', 'version', ...pids];
    }
    if (norm === '/etc') {
      return ['crontab', 'fstab', 'hostname', 'os-release', 'passwd', 'sysctl.conf'];
    }
    if (norm === '/sys') {
      return ['kernel/'];
    }
    if (norm === '/sys/kernel') {
      return ['ipc_events', 'ostype', 'release', 'syscalls', 'version'];
    }
    if (norm === '/dev') {
      return ['null', 'random', 'zero'];
    }
    const pidDir = norm.match(/^\/proc\/(\d+)$/);
    if (pidDir) {
      const pid = parseInt(pidDir[1], 10);
      if (this.getProcesses().some((p) => p.pid === pid)) {
        return ['cmdline', 'status'];
      }
    }
    return null;
  }

  readVirtualFile(
    path: string,
    ctx: { files: FileNode[]; storageEngine: string; userName: string }
  ): string | null {
    this.ensureInit();
    const norm = path.replace(/\/+$/, '');
    const cores = typeof navigator !== 'undefined' ? navigator.hardwareConcurrency || 2 : 2;
    const mem =
      typeof performance !== 'undefined' && 'memory' in performance
        ? (performance as unknown as { memory?: { usedJSHeapSize: number; jsHeapSizeLimit: number } }).memory
        : undefined;

    if (norm === '/proc/version') {
      return `MyKernel version ${this.version} (${ctx.userName}@${this.sysctl['kernel.hostname']}) #1 SMP PREEMPT`;
    }
    if (norm === '/proc/uptime') {
      const up = this.getUptimeSec();
      return `${up.toFixed(2)} ${(up * cores * 0.72).toFixed(2)}`;
    }
    if (norm === '/proc/cmdline') {
      return `root=vfs://${ctx.storageEngine} quiet splash security=sandboxd ai.model=gemini-3.5-flash-lite`;
    }
    if (norm === '/proc/cpuinfo') {
      const platform = typeof navigator !== 'undefined' ? navigator.platform : 'web-wasm';
      return Array.from({ length: Math.min(cores, 4) })
        .map(
          (_, i) =>
            `processor\t: ${i}\nmodel name\t: Browser Virtual Core (${platform})\ncpu cores\t: ${cores}\nflags\t\t: posix vfs sandbox pwa`
        )
        .join('\n\n');
    }
    if (norm === '/proc/meminfo') {
      const totalKb = mem ? Math.round(mem.jsHeapSizeLimit / 1024) : 0;
      const usedKb = mem ? Math.round(mem.usedJSHeapSize / 1024) : 0;
      const vfsBytes = ctx.files.reduce((acc, f) => acc + (f.content?.length ?? 0), 0);
      return [
        mem ? `HeapTotal:       ${totalKb} kB` : `HeapTotal:       (unavailable in this browser)`,
        mem ? `HeapUsed:        ${usedKb} kB` : `HeapUsed:        (unavailable in this browser)`,
        `VfsInodes:       ${ctx.files.length}`,
        `VfsContentBytes: ${vfsBytes} B`,
        `Swappiness:      ${this.sysctl['vm.swappiness']}`,
      ].join('\n');
    }
    if (norm === '/proc/loadavg') {
      const activeProcs = this.getProcesses().filter((p) => p.state === 'R').length;
      const totalProcs = this.getProcesses().length;
      const load1 = (this.recentSyscallsPerSec / 10 + activeProcs * 0.08).toFixed(2);
      const load5 = (activeProcs * 0.06).toFixed(2);
      const load15 = (activeProcs * 0.04).toFixed(2);
      return `${load1} ${load5} ${load15} ${activeProcs}/${totalProcs} ${this.nextPid - 1}`;
    }
    if (norm === '/proc/mounts') {
      return [
        `vfs://${ctx.storageEngine} / myvfs rw,relatime,utf8 0 0`,
        `proc /proc proc ro,nosuid,nodev 0 0`,
        `sysfs /sys sysfs ro,nosuid,nodev 0 0`,
        `devtmpfs /dev devtmpfs rw,nosuid 0 0`,
      ].join('\n');
    }
    if (norm === '/proc/services') {
      return this.services
        .map((s) => `${s.unit.padEnd(22)} ${s.active ? 'active' : 'inactive'} ${s.enabled ? 'enabled' : 'disabled'} pid=${s.pid}`)
        .join('\n');
    }
    if (norm === '/etc/os-release') {
      return [
        `NAME="My-os"`,
        `VERSION="27 (Liquid Glass + POSIX Kernel)"`,
        `ID=myos`,
        `ID_LIKE=linux`,
        `PRETTY_NAME="${this.release}"`,
        `KERNEL="${this.version}"`,
        `AI_MODEL="gemini-3.5-flash-lite"`,
      ].join('\n');
    }
    if (norm === '/etc/hostname') return this.sysctl['kernel.hostname'];
    if (norm === '/etc/fstab') {
      return `# <file system> <mount point> <type> <options>\nvfs://${ctx.storageEngine} / myvfs rw,atomic 0 1\nproc /proc proc defaults 0 0\nsysfs /sys sysfs ro 0 0`;
    }
    if (norm === '/etc/passwd') {
      return `root:x:0:0:System Supervisor:/root:/bin/mysh\n${ctx.userName}:x:1000:1000:My-os Operator:/home/${ctx.userName}:/bin/mysh`;
    }
    if (norm === '/etc/crontab') {
      if (this.cronJobs.length === 0) return '# (no cron jobs configured)';
      return this.cronJobs
        .map((j) => `${j.enabled ? 'ON ' : 'OFF'} */${j.intervalSec}s  ${j.command}  # ${j.label}`)
        .join('\n');
    }
    if (norm === '/etc/sysctl.conf') {
      return Object.entries(this.sysctl)
        .map(([k, v]) => `${k} = ${v}`)
        .join('\n');
    }
    if (norm === '/sys/kernel/version') return this.version;
    if (norm === '/sys/kernel/ostype') return 'My-os (Linux-compat)';
    if (norm === '/sys/kernel/release') return this.release;
    if (norm === '/sys/kernel/syscalls') return String(this.syscallCount);
    if (norm === '/sys/kernel/ipc_events') return String(this.ipcEventCount);
    if (norm === '/dev/null' || norm === '/dev/zero') return '';
    if (norm === '/dev/random') {
      const buf = new Uint8Array(16);
      if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
        crypto.getRandomValues(buf);
      }
      return Array.from(buf)
        .map((b) => b.toString(16).padStart(2, '0'))
        .join('');
    }

    const pidMatch = norm.match(/^\/proc\/(\d+)\/(status|cmdline)$/);
    if (pidMatch) {
      const pid = parseInt(pidMatch[1], 10);
      const proc = this.getProcesses().find((p) => p.pid === pid);
      if (!proc) return null;
      if (pidMatch[2] === 'cmdline') return proc.cmd;
      return [
        `Name:\t${proc.name}`,
        `State:\t${proc.state} (${proc.state === 'R' ? 'running' : proc.state === 'T' ? 'stopped' : 'sleeping'})`,
        `Pid:\t${proc.pid}`,
        `PPid:\t${proc.ppid}`,
        `Uid:\t${proc.user === 'root' ? 0 : 1000}`,
        `Nice:\t${proc.nice}`,
        `Syscalls:\t${proc.syscalls}`,
        `Caps:\t${proc.capabilities.join(',') || 'none'}`,
      ].join('\n');
    }

    return null;
  }

  getLoadAverage(): { one: string; five: string; fifteen: string } {
    const activeProcs = this.getProcesses().filter((p) => p.state === 'R').length;
    return {
      one: (this.recentSyscallsPerSec / 10 + activeProcs * 0.08).toFixed(2),
      five: (activeProcs * 0.06).toFixed(2),
      fifteen: (activeProcs * 0.04).toFixed(2),
    };
  }
}

export const kernel = new MyKernel();
