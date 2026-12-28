import React, { useEffect, useState } from 'react';
import { Download, LayoutGrid, RotateCw, Trash2, X } from 'lucide-react';
import { useOS } from '../../context/OSContext';
import { APP_REGISTRY, getAppLabel } from '../../engine/appRegistry';
import { perfMonitor } from '../../engine/performance';
import { estimateStorageQuota } from '../../engine/storage';
import { useStrings } from '../../i18n';
import { AppIcon } from '../AppIcon';

export const TaskManagerApp: React.FC<{ windowId: string }> = () => {
  const {
    settings,
    storageEngine,
    windows,
    focusWindow,
    reloadWindow,
    closeWindow,
    tileCurrentWorkspace,
    switchWorkspace,
    kernelLogs,
    clearKernelLogs,
  } = useOS();
  const s = useStrings(settings.language);
  const [tab, setTab] = useState<'apps' | 'logs'>('apps');
  const [quota, setQuota] = useState<{ usage: number; quota: number } | null>(null);
  const [swActive, setSwActive] = useState<string>('checking');

  useEffect(() => {
    estimateStorageQuota().then(setQuota);
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker
        .getRegistrations()
        .then((regs) => setSwActive(regs.length > 0 ? 'active' : 'ready'))
        .catch(() => setSwActive('unavailable'));
    } else {
      setSwActive('unsupported');
    }
  }, [windows.length]);

  const exportDiagnostics = () => {
    const report = {
      generatedAt: new Date().toISOString(),
      storageEngine,
      serviceWorker: swActive,
      openWindows: windows.map((w) => ({ appId: w.appId, workspaceId: w.workspaceId, minimized: w.isMinimized })),
      metrics: perfMonitor.getMetrics(),
      storageSummary: perfMonitor.getStorageSummary(),
      quota,
      kernelLogsCount: kernelLogs.length,
      recentLogs: kernelLogs.slice(-20),
    };
    const blob = new Blob([JSON.stringify(report, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `myos-diagnostics-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const metrics = perfMonitor.getMetrics();
  const storageSummary = perfMonitor.getStorageSummary();
  const formatKb = (bytes: number) =>
    bytes >= 1024 * 1024
      ? `${(bytes / (1024 * 1024)).toFixed(2)} MB`
      : `${(bytes / 1024).toFixed(1)} KB`;

  return (
    <div className="flex-1 flex flex-col overflow-hidden">
      {/* Tabs */}
      <div className="px-4 py-2 border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/50 flex items-center justify-between gap-2">
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => setTab('apps')}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium cursor-pointer ${
              tab === 'apps'
                ? 'text-white'
                : 'text-slate-600 dark:text-slate-400 hover:bg-slate-200/70 dark:hover:bg-slate-800'
            }`}
            style={tab === 'apps' ? { backgroundColor: 'var(--os-accent)' } : undefined}
          >
            {s.taskManagerTitle} ({windows.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('logs')}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium cursor-pointer ${
              tab === 'logs'
                ? 'text-white'
                : 'text-slate-600 dark:text-slate-400 hover:bg-slate-200/70 dark:hover:bg-slate-800'
            }`}
            style={tab === 'logs' ? { backgroundColor: 'var(--os-accent)' } : undefined}
          >
            {s.diagnosticsTab} ({kernelLogs.length})
          </button>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={exportDiagnostics}
            className="h-7 px-2.5 rounded-lg text-xs font-medium border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-1.5 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">JSON</span>
          </button>
          {tab === 'apps' ? (
            <button
              type="button"
              onClick={tileCurrentWorkspace}
              className="h-7 px-2.5 rounded-lg text-xs font-medium border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-1.5 cursor-pointer"
            >
              <LayoutGrid className="w-3.5 h-3.5" />
              <span>{s.tileWindows}</span>
            </button>
          ) : (
            kernelLogs.length > 0 && (
              <button
                type="button"
                onClick={clearKernelLogs}
                className="h-7 px-2.5 rounded-lg text-xs font-medium text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 flex items-center gap-1 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>{s.clearLog}</span>
              </button>
            )
          )}
        </div>
      </div>

      {/* Real Storage Summary */}
      <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
        <div>
          <div className="text-[11px] text-slate-500">{s.storageEngine}</div>
          <div className="font-semibold font-mono-tabular uppercase mt-0.5">{storageEngine}</div>
        </div>
        <div>
          <div className="text-[11px] text-slate-500">{s.storageUsed}</div>
          <div className="font-semibold font-mono-tabular mt-0.5">{formatKb(storageSummary.bytes)}</div>
        </div>
        <div className="col-span-2 flex items-center gap-3">
          {quota && quota.quota > 0 && (
            <div className="w-full space-y-1">
              <div className="flex justify-between text-[10px] text-slate-500 font-mono-tabular">
                <span>{formatKb(quota.usage)}</span>
                <span>{formatKb(quota.quota)}</span>
              </div>
              <div className="w-full h-1.5 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                <div
                  className="h-full bg-blue-600 rounded-full"
                  style={{ width: `${Math.min(100, Math.max(1, (quota.usage / quota.quota) * 100))}%` }}
                />
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Body */}
      <div className="flex-1 overflow-y-auto os-scroll p-4">
        {tab === 'apps' ? (
          windows.length === 0 ? (
            <div className="py-12 text-center text-sm text-slate-500">{s.noOpenWindows}</div>
          ) : (
            <table className="w-full text-xs border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500">
                  <th className="py-2 px-2 text-start font-medium">{s.name}</th>
                  <th className="py-2 px-2 text-start font-medium hidden sm:table-cell">{s.workspace}</th>
                  <th className="py-2 px-2 text-start font-medium hidden md:table-cell">{s.capabilities}</th>
                  <th className="py-2 px-2 text-end font-medium">{s.openLatency}</th>
                  <th className="py-2 px-2 text-end font-medium">{s.openCount}</th>
                  <th className="py-2 px-2 w-20"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
                {windows.map((win) => {
                  const metric = metrics.find((m) => m.appId === win.appId);
                  const ws = settings.workspaces.find((w) => w.id === win.workspaceId);
                  const caps = APP_REGISTRY[win.appId].capabilities;
                  return (
                    <tr key={win.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                      <td className="py-2.5 px-2">
                        <button
                          type="button"
                          onClick={() => {
                            switchWorkspace(win.workspaceId);
                            focusWindow(win.id);
                          }}
                          className="flex items-center gap-2 cursor-pointer"
                        >
                          <AppIcon appId={win.appId} size="sm" />
                          <span className="font-medium">
                            {getAppLabel(win.appId, settings.language)}
                            {win.instanceNumber > 1 ? ` #${win.instanceNumber}` : ''}
                          </span>
                        </button>
                      </td>
                      <td className="py-2.5 px-2 text-slate-500 hidden sm:table-cell">
                        {ws ? (settings.language === 'ar' ? ws.nameAr : settings.language === 'fr' ? ws.nameFr || ws.nameEn : ws.nameEn) : win.workspaceId}
                      </td>
                      <td className="py-2.5 px-2 text-slate-500 hidden md:table-cell">
                        {caps.length > 0 ? caps.join(', ') : '—'}
                      </td>
                      <td className="py-2.5 px-2 text-end font-mono-tabular">
                        {metric ? `${metric.lastOpenMs} ms` : '—'}
                      </td>
                      <td className="py-2.5 px-2 text-end font-mono-tabular">
                        {metric?.openCount ?? 1}
                      </td>
                      <td className="py-2.5 px-2">
                        <div className="flex items-center justify-end gap-1">
                          <button
                            type="button"
                            onClick={() => reloadWindow(win.id)}
                            title={s.reloadWindow}
                            className="p-1.5 rounded-md text-slate-500 hover:bg-slate-200 dark:hover:bg-slate-700 cursor-pointer"
                          >
                            <RotateCw className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => closeWindow(win.id)}
                            title={s.forceClose}
                            className="p-1.5 rounded-md text-slate-500 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/50 cursor-pointer"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )
        ) : kernelLogs.length === 0 ? (
          <div className="py-12 text-center text-sm text-slate-500">{s.noLogs}</div>
        ) : (
          <div className="space-y-2 font-mono-tabular text-xs">
            {kernelLogs.map((log) => (
              <div
                key={log.id}
                className="p-3 rounded-lg border border-slate-200 dark:border-slate-800 flex items-start justify-between gap-3"
              >
                <div className="min-w-0">
                  <span
                    className={`font-semibold uppercase me-2 ${
                      log.level === 'error'
                        ? 'text-rose-500'
                        : log.level === 'warning'
                          ? 'text-amber-500'
                          : 'text-sky-500'
                    }`}
                  >
                    [{log.source}]
                  </span>
                  <span className="break-words">{log.message}</span>
                </div>
                <span className="text-[10px] text-slate-400 shrink-0">
                  {new Date(log.createdAt).toLocaleTimeString()}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
