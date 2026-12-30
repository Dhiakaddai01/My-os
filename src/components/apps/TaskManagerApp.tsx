import React, { useEffect, useState } from 'react';
import {
  Clock,
  Cpu,
  Download,
  LayoutGrid,
  Pause,
  Play,
  Plus,
  RotateCw,
  Server,
  SlidersHorizontal,
  Terminal,
  Trash2,
  X,
} from 'lucide-react';
import { useOS } from '../../context/OSContext';
import { useCustomApps } from '../../context/CustomAppsContext';
import { APP_REGISTRY, getAppLabel } from '../../engine/appRegistry';
import { kernel } from '../../engine/kernel';
import { perfMonitor } from '../../engine/performance';
import { estimateStorageQuota } from '../../engine/storage';
import { useStrings } from '../../i18n';
import { AppIcon } from '../AppIcon';
import { CustomAppIcon } from '../CustomAppIcon';

type MonitorTab = 'processes' | 'services' | 'dmesg' | 'sysctl' | 'cron' | 'perf';

export const TaskManagerApp: React.FC<{ windowId: string }> = () => {
  const {
    settings,
    storageEngine,
    files,
    windows,
    focusWindow,
    minimizeWindow,
    reloadWindow,
    closeWindow,
    tileCurrentWorkspace,
    switchWorkspace,
    openApp,
    kernelLogs,
    clearKernelLogs,
  } = useOS();
  const customApps = useCustomApps();
  const s = useStrings(settings.language);
  const isAr = settings.language === 'ar';

  const [tab, setTab] = useState<MonitorTab>('processes');
  const [quota, setQuota] = useState<{ usage: number; quota: number } | null>(null);
  const [, setTick] = useState(0);
  const [dmesgFilter, setDmesgFilter] = useState<'all' | 'info' | 'warn' | 'err'>('all');
  const [cronSec, setCronSec] = useState('60');
  const [cronCmd, setCronCmd] = useState('notify تذكير دوري من النظام');
  const [fps, setFps] = useState(60);

  useEffect(() => {
    const unsub = kernel.subscribe(() => setTick((t) => t + 1));
    const timer = window.setInterval(() => setTick((t) => t + 1), 2000);
    return () => {
      unsub();
      window.clearInterval(timer);
    };
  }, []);

  useEffect(() => {
    if (tab !== 'perf') return;
    let frames = 0;
    let last = performance.now();
    let rafId = 0;
    const loop = (now: number) => {
      frames++;
      if (now - last >= 1000) {
        setFps(Math.round((frames * 1000) / (now - last)));
        frames = 0;
        last = now;
      }
      rafId = requestAnimationFrame(loop);
    };
    rafId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(rafId);
  }, [tab]);

  useEffect(() => {
    estimateStorageQuota().then(setQuota);
  }, [windows.length]);

  const procs = kernel.getProcesses(windows, settings.userName);
  const services = kernel.getServices();
  const sysctl = kernel.getSysctl();
  const cronJobs = kernel.getCronJobs();
  const dmesg = kernel.getDmesg(dmesgFilter === 'all' ? undefined : dmesgFilter);
  const metrics = perfMonitor.getMetrics();
  const storageSummary = perfMonitor.getStorageSummary();
  const load = kernel.getLoadAverage();
  const cores = typeof navigator !== 'undefined' ? navigator.hardwareConcurrency || 2 : 2;

  const formatKb = (bytes: number) =>
    bytes >= 1024 * 1024
      ? `${(bytes / (1024 * 1024)).toFixed(2)} MB`
      : `${(bytes / 1024).toFixed(1)} KB`;

  const exportDiagnostics = () => {
    const report = {
      generatedAt: new Date().toISOString(),
      kernel: kernel.version,
      storageEngine,
      uptimeSec: kernel.getUptimeSec(),
      syscalls: kernel.getSyscallCount(),
      processes: procs,
      services,
      sysctl,
      dmesg: dmesg.slice(-50),
      metrics,
      storageSummary,
      quota,
      recentKernelLogs: kernelLogs.slice(-20),
    };
    const blob = new Blob([JSON.stringify(report, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `myos-kernel-report-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="flex-1 flex flex-col overflow-hidden bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100">
      {/* Header Tabs */}
      <div className="px-3 py-2 border-b border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-900/60 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1 overflow-x-auto">
          {(
            [
              { id: 'processes', ar: `العمليات (${procs.length})`, en: `Processes (${procs.length})`, Icon: Cpu },
              { id: 'services', ar: `الخدمات (${services.length})`, en: `Services (${services.length})`, Icon: Server },
              { id: 'dmesg', ar: `النواة (${dmesg.length})`, en: `dmesg (${dmesg.length})`, Icon: Terminal },
              { id: 'sysctl', ar: 'sysctl', en: 'sysctl', Icon: SlidersHorizontal },
              { id: 'cron', ar: `Cron (${cronJobs.length})`, en: `Cron (${cronJobs.length})`, Icon: Clock },
              { id: 'perf', ar: 'الأداء (FPS)', en: 'Performance', Icon: Cpu },
            ] as const
          ).map(({ id, ar, en, Icon }) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              className={`px-2.5 py-1.5 rounded-lg text-[11px] font-medium flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${
                tab === id
                  ? 'text-white'
                  : 'text-slate-600 dark:text-slate-400 hover:bg-slate-200/70 dark:hover:bg-slate-800'
              }`}
              style={tab === id ? { backgroundColor: 'var(--os-accent)' } : undefined}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{isAr ? ar : en}</span>
            </button>
          ))}
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => openApp('terminal')}
            className="h-7 px-2.5 rounded-lg text-[11px] font-medium border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-1 cursor-pointer"
          >
            <Terminal className="w-3 h-3" />
            <span className="hidden sm:inline">mysh</span>
          </button>
          <button
            type="button"
            onClick={exportDiagnostics}
            className="h-7 px-2.5 rounded-lg text-[11px] font-medium border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-1 cursor-pointer"
          >
            <Download className="w-3 h-3" />
            <span className="hidden sm:inline">JSON</span>
          </button>
          {tab === 'processes' && (
            <button
              type="button"
              onClick={tileCurrentWorkspace}
              className="h-7 px-2.5 rounded-lg text-[11px] font-medium border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-1 cursor-pointer"
            >
              <LayoutGrid className="w-3 h-3" />
              <span className="hidden sm:inline">{s.tileWindows}</span>
            </button>
          )}
        </div>
      </div>

      {/* Real Kernel Summary Bar */}
      <div className="px-4 py-2.5 border-b border-slate-200 dark:border-slate-800 grid grid-cols-2 sm:grid-cols-5 gap-3 text-[11px] bg-slate-50/40 dark:bg-slate-900/30">
        <div>
          <div className="text-[10px] text-slate-500">Kernel</div>
          <div className="font-semibold font-mono-tabular truncate">{kernel.version}</div>
        </div>
        <div>
          <div className="text-[10px] text-slate-500">{isAr ? 'معدل الحمل / الأنوية' : 'Load / Cores'}</div>
          <div className="font-semibold font-mono-tabular">
            {load.one} · {cores}c
          </div>
        </div>
        <div>
          <div className="text-[10px] text-slate-500">Syscalls / VFS</div>
          <div className="font-semibold font-mono-tabular">
            {kernel.getSyscallCount()} · {files.length} inodes
          </div>
        </div>
        <div>
          <div className="text-[10px] text-slate-500">{s.storageEngine}</div>
          <div className="font-semibold font-mono-tabular uppercase">
            {storageEngine} · {formatKb(storageSummary.bytes)}
          </div>
        </div>
        <div className="col-span-2 sm:col-span-1 flex items-center">
          {quota && quota.quota > 0 && (
            <div className="w-full space-y-1">
              <div className="flex justify-between text-[10px] text-slate-500 font-mono-tabular">
                <span>{formatKb(quota.usage)}</span>
                <span>{Math.min(100, Math.round((quota.usage / quota.quota) * 100))}%</span>
              </div>
              <div className="w-full h-1.5 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                <div
                  className="h-full bg-sky-500 rounded-full"
                  style={{ width: `${Math.min(100, Math.max(2, (quota.usage / quota.quota) * 100))}%` }}
                />
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Body */}
      <div className="flex-1 overflow-y-auto os-scroll p-3 sm:p-4">
        {tab === 'processes' && (
          <table className="w-full text-xs border-collapse">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 text-[11px]">
                <th className="py-2 px-2 text-start font-medium">PID</th>
                <th className="py-2 px-2 text-start font-medium">{s.name}</th>
                <th className="py-2 px-2 text-start font-medium hidden sm:table-cell">User</th>
                <th className="py-2 px-2 text-center font-medium">State</th>
                <th className="py-2 px-2 text-end font-medium hidden md:table-cell">Nice</th>
                <th className="py-2 px-2 text-end font-medium hidden md:table-cell">Syscalls</th>
                <th className="py-2 px-2 text-end font-medium">{isAr ? 'إشارات' : 'Signals'}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
              {procs.map((proc) => {
                const win = proc.windowId ? windows.find((w) => w.id === proc.windowId) : undefined;
                const customApp =
                  win && win.appId === 'customapp'
                    ? customApps.getAppById(win.payload?.customAppId)
                    : undefined;
                const metric = proc.appId ? metrics.find((m) => m.appId === proc.appId) : undefined;
                return (
                  <tr key={proc.pid} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                    <td className="py-2 px-2 font-mono-tabular text-slate-500">{proc.pid}</td>
                    <td className="py-2 px-2">
                      {win ? (
                        <button
                          type="button"
                          onClick={() => {
                            switchWorkspace(win.workspaceId);
                            focusWindow(win.id);
                          }}
                          className="flex items-center gap-2 cursor-pointer"
                        >
                          {customApp ? (
                            <CustomAppIcon icon={customApp.icon} color={customApp.color} size="sm" />
                          ) : (
                            <AppIcon appId={win.appId} size="sm" />
                          )}
                          <span className="font-medium truncate max-w-[160px]">
                            {customApp
                              ? isAr
                                ? customApp.nameAr
                                : customApp.nameEn
                              : getAppLabel(win.appId, settings.language)}
                          </span>
                        </button>
                      ) : (
                        <span className="font-mono text-[11px] text-slate-600 dark:text-slate-300">
                          {proc.name}
                          <span className="ms-1.5 text-[10px] text-slate-400">
                            ({APP_REGISTRY.terminal ? 'sys' : ''})
                          </span>
                        </span>
                      )}
                    </td>
                    <td className="py-2 px-2 text-slate-500 hidden sm:table-cell font-mono text-[11px]">
                      {proc.user}
                    </td>
                    <td className="py-2 px-2 text-center font-mono">
                      <span
                        className={`px-1.5 py-0.5 rounded text-[10px] font-semibold ${
                          proc.state === 'R'
                            ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                            : proc.state === 'T'
                              ? 'bg-amber-500/15 text-amber-600 dark:text-amber-400'
                              : 'bg-slate-500/15 text-slate-500'
                        }`}
                      >
                        {proc.state}
                      </span>
                    </td>
                    <td className="py-2 px-2 text-end font-mono-tabular hidden md:table-cell">
                      {proc.isSystem && proc.pid <= 2 ? (
                        proc.nice
                      ) : (
                        <select
                          value={proc.nice}
                          onChange={(e) => kernel.setNice(proc.pid, Number(e.target.value))}
                          className="bg-transparent border border-slate-200 dark:border-slate-700 rounded px-1 py-0.5 text-[10px] cursor-pointer"
                        >
                          {[-10, -5, 0, 5, 10, 19].map((n) => (
                            <option key={n} value={n} className="bg-white dark:bg-slate-900">
                              {n}
                            </option>
                          ))}
                        </select>
                      )}
                    </td>
                    <td className="py-2 px-2 text-end font-mono-tabular hidden md:table-cell text-slate-500">
                      {proc.syscalls}
                      {metric ? <span className="text-[10px] text-slate-400 ms-1">({metric.lastOpenMs}ms)</span> : null}
                    </td>
                    <td className="py-2 px-2">
                      <div className="flex items-center justify-end gap-1">
                        {win ? (
                          <>
                            <button
                              type="button"
                              onClick={() => minimizeWindow(win.id)}
                              title="SIGSTOP (Minimize)"
                              className="p-1 rounded hover:bg-amber-500/15 text-slate-500 hover:text-amber-600 cursor-pointer"
                            >
                              <Pause className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => reloadWindow(win.id)}
                              title="SIGHUP (Reload)"
                              className="p-1 rounded hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-500 cursor-pointer"
                            >
                              <RotateCw className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => closeWindow(win.id)}
                              title="SIGKILL (Close)"
                              className="p-1 rounded hover:bg-rose-500/15 text-slate-500 hover:text-rose-600 cursor-pointer"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          </>
                        ) : proc.pid > 2 ? (
                          <button
                            type="button"
                            onClick={() => kernel.controlService(proc.name, 'restart')}
                            title="Restart service"
                            className="p-1 rounded hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-500 cursor-pointer"
                          >
                            <RotateCw className="w-3.5 h-3.5" />
                          </button>
                        ) : (
                          <span className="text-[10px] text-slate-400 font-mono">kern</span>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}

        {tab === 'services' && (
          <div className="space-y-2">
            {services.map((svc) => (
              <div
                key={svc.id}
                className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/40 flex flex-wrap items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <div className="text-xs font-bold font-mono flex items-center gap-2">
                    <span
                      className={`w-2 h-2 rounded-full ${svc.active ? 'bg-emerald-500' : 'bg-slate-400'}`}
                    />
                    <span>{svc.unit}</span>
                    <span className="text-[10px] font-normal text-slate-400">
                      pid={svc.pid} · restarts={svc.restarts}
                    </span>
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                    {isAr ? svc.descriptionAr : svc.descriptionEn}
                  </div>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => kernel.controlService(svc.id, 'restart')}
                    className="h-7 px-2.5 rounded-lg text-[11px] font-medium bg-slate-200/70 dark:bg-slate-800 hover:bg-slate-300 dark:hover:bg-slate-700 cursor-pointer"
                  >
                    {isAr ? 'إعادة تشغيل' : 'Restart'}
                  </button>
                  {svc.id !== 'myinit' && (
                    <button
                      type="button"
                      onClick={() => kernel.controlService(svc.id, svc.active ? 'stop' : 'start')}
                      className={`h-7 px-2.5 rounded-lg text-[11px] font-semibold cursor-pointer ${
                        svc.active
                          ? 'bg-amber-500/15 text-amber-700 dark:text-amber-300 hover:bg-amber-500/25'
                          : 'bg-emerald-600 text-white hover:bg-emerald-500'
                      }`}
                    >
                      {svc.active ? (isAr ? 'إيقاف' : 'Stop') : isAr ? 'تشغيل' : 'Start'}
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}

        {tab === 'dmesg' && (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1">
                {(['all', 'info', 'warn', 'err'] as const).map((lvl) => (
                  <button
                    key={lvl}
                    type="button"
                    onClick={() => setDmesgFilter(lvl)}
                    className={`px-2.5 py-1 rounded-full text-[10px] font-semibold uppercase cursor-pointer ${
                      dmesgFilter === lvl
                        ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900'
                        : 'bg-slate-200/70 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    {lvl}
                  </button>
                ))}
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    kernel.clearDmesg();
                    clearKernelLogs();
                  }}
                  className="h-7 px-2.5 rounded-lg text-[11px] font-medium text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 flex items-center gap-1 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>{s.clearLog}</span>
                </button>
              </div>
            </div>

            <div className="rounded-xl bg-slate-950 text-slate-100 p-3 font-mono text-[11px] space-y-1 max-h-[340px] overflow-y-auto os-scroll" dir="ltr">
              {dmesg.slice().reverse().map((e) => (
                <div key={e.seq} className="flex items-start gap-2 leading-relaxed">
                  <span className="text-slate-500 shrink-0">[{e.bootSeconds.toFixed(3).padStart(7)}]</span>
                  <span className="text-sky-400 shrink-0 w-12">{e.facility}</span>
                  <span
                    className={`shrink-0 w-9 font-semibold ${
                      e.level === 'err' ? 'text-rose-400' : e.level === 'warn' ? 'text-amber-400' : 'text-emerald-400'
                    }`}
                  >
                    {e.level.toUpperCase()}
                  </span>
                  <span className="text-slate-200 break-words">{e.message}</span>
                </div>
              ))}
            </div>
          </div>
        )}

        {tab === 'sysctl' && (
          <div className="space-y-2.5">
            {Object.entries(sysctl).map(([k, v]) => (
              <div
                key={k}
                className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/40 flex flex-wrap items-center justify-between gap-3"
              >
                <div className="font-mono text-xs font-semibold text-slate-800 dark:text-slate-200">
                  {k}
                </div>
                {k === 'kernel.strict_perms' || k === 'kernel.audit_syscalls' || k === 'fs.protected_trash' ? (
                  <button
                    type="button"
                    onClick={() => kernel.setSysctl(k, v === 1 ? '0' : '1')}
                    className={`px-3 py-1 rounded-full text-[11px] font-semibold cursor-pointer ${
                      v === 1 ? 'bg-emerald-600 text-white' : 'bg-slate-300 dark:bg-slate-700 text-slate-800 dark:text-slate-200'
                    }`}
                  >
                    {v === 1 ? '1 (ON)' : '0 (OFF)'}
                  </button>
                ) : k === 'kernel.dmesg_level' ? (
                  <select
                    value={String(v)}
                    onChange={(e) => kernel.setSysctl(k, e.target.value)}
                    className="h-8 px-2 rounded-lg text-xs border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 cursor-pointer"
                  >
                    <option value="info">info</option>
                    <option value="warn">warn</option>
                    <option value="err">err</option>
                  </select>
                ) : (
                  <input
                    type={typeof v === 'number' ? 'number' : 'text'}
                    defaultValue={String(v)}
                    onBlur={(e) => kernel.setSysctl(k, e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') kernel.setSysctl(k, (e.target as HTMLInputElement).value);
                    }}
                    className="h-8 w-44 px-2.5 rounded-lg text-xs font-mono border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 outline-none focus:ring-2 focus:ring-sky-500/40"
                  />
                )}
              </div>
            ))}
          </div>
        )}

        {tab === 'cron' && (
          <div className="space-y-3">
            <div className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/40 flex flex-col sm:flex-row gap-2">
              <input
                type="number"
                min={10}
                max={86400}
                value={cronSec}
                onChange={(e) => setCronSec(e.target.value)}
                placeholder="Seconds"
                className="h-8 sm:w-28 px-2.5 rounded-lg text-xs font-mono border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
              />
              <input
                type="text"
                value={cronCmd}
                onChange={(e) => setCronCmd(e.target.value)}
                placeholder="notify تذكير دوري"
                className="flex-1 h-8 px-2.5 rounded-lg text-xs font-mono border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
              />
              <button
                type="button"
                onClick={() => {
                  const sec = parseInt(cronSec, 10) || 60;
                  if (!cronCmd.trim()) return;
                  kernel.addCronJob(cronCmd.slice(0, 26), sec, cronCmd.trim());
                }}
                className="h-8 px-3 rounded-lg text-xs font-semibold bg-sky-600 hover:bg-sky-500 text-white flex items-center justify-center gap-1 cursor-pointer shrink-0"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>{isAr ? 'إضافة مهمة' : 'Add Job'}</span>
              </button>
            </div>

            {cronJobs.length === 0 ? (
              <div className="py-10 text-center text-xs text-slate-500">
                {isAr
                  ? 'لا توجد مهام مجدولة بعد. أضف مهمة notify أو استخدم crontab -a في الطرفية.'
                  : 'No scheduled cron jobs yet. Add one above or use crontab -a in mysh.'}
              </div>
            ) : (
              <div className="space-y-2">
                {cronJobs.map((job) => (
                  <div
                    key={job.id}
                    className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-semibold font-mono truncate">{job.command}</div>
                      <div className="text-[10px] text-slate-500">
                        every {job.intervalSec}s · runs={job.runCount}
                        {job.lastRunAt ? ` · last=${new Date(job.lastRunAt).toLocaleTimeString()}` : ''}
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => kernel.toggleCronJob(job.id)}
                        className="p-1.5 rounded-lg hover:bg-slate-200 dark:hover:bg-slate-800 cursor-pointer"
                        title={job.enabled ? 'Pause' : 'Resume'}
                      >
                        {job.enabled ? (
                          <Pause className="w-3.5 h-3.5 text-amber-500" />
                        ) : (
                          <Play className="w-3.5 h-3.5 text-emerald-500" />
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => kernel.removeCronJob(job.id)}
                        className="p-1.5 rounded-lg hover:bg-rose-500/15 text-rose-500 cursor-pointer"
                        title="Delete"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
        {tab === 'perf' && (() => {
          const perfMem = (performance as unknown as { memory?: { usedJSHeapSize: number; jsHeapSizeLimit: number } }).memory;
          const domNodes = typeof document !== 'undefined' ? document.getElementsByTagName('*').length : 0;
          return (
            <div className="space-y-4">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/50">
                  <div className="text-[11px] text-slate-500">Live FPS</div>
                  <div className={`text-2xl font-bold font-mono-tabular mt-1 ${fps >= 50 ? 'text-emerald-500' : fps >= 30 ? 'text-amber-500' : 'text-rose-500'}`}>
                    {fps}
                  </div>
                </div>
                <div className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/50">
                  <div className="text-[11px] text-slate-500">JS Heap</div>
                  <div className="text-lg font-bold font-mono-tabular mt-1">
                    {perfMem ? `${Math.round(perfMem.usedJSHeapSize / (1024 * 1024))} MB` : 'N/A'}
                  </div>
                  {perfMem && (
                    <div className="text-[10px] text-slate-400">
                      / {Math.round(perfMem.jsHeapSizeLimit / (1024 * 1024))} MB
                    </div>
                  )}
                </div>
                <div className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/50">
                  <div className="text-[11px] text-slate-500">DOM Nodes</div>
                  <div className="text-2xl font-bold font-mono-tabular mt-1">{domNodes}</div>
                </div>
                <div className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/50">
                  <div className="text-[11px] text-slate-500">{isAr ? 'النوافذ المفتوحة' : 'Open Windows'}</div>
                  <div className="text-2xl font-bold font-mono-tabular mt-1">{windows.length}</div>
                </div>
              </div>
              <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 text-xs space-y-1.5">
                <div className="font-semibold">{isAr ? 'ملخص المحرك والتخزين' : 'Engine & Storage Summary'}</div>
                <div className="text-slate-500 font-mono-tabular">
                  Engine: {storageEngine} · CPU Cores: {cores} · Files: {files.length} · Custom Apps: {customApps.apps.length}
                </div>
                <div className="text-slate-500 font-mono-tabular">
                  Quota: {quota ? `${formatKb(quota.usage)} / ${formatKb(quota.quota)}` : 'estimating...'}
                </div>
              </div>
            </div>
          );
        })()}
      </div>
    </div>
  );
};
