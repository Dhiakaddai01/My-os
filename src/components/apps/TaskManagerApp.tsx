import React, { useEffect, useState } from 'react';
import { LayoutGrid, RotateCw, X } from 'lucide-react';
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
  } = useOS();
  const s = useStrings(settings.language);
  const [quota, setQuota] = useState<{ usage: number; quota: number } | null>(null);

  useEffect(() => {
    estimateStorageQuota().then(setQuota);
  }, [windows.length]);

  const metrics = perfMonitor.getMetrics();
  const storageSummary = perfMonitor.getStorageSummary();
  const formatKb = (bytes: number) =>
    bytes >= 1024 * 1024
      ? `${(bytes / (1024 * 1024)).toFixed(2)} MB`
      : `${(bytes / 1024).toFixed(1)} KB`;

  return (
    <div className="flex-1 flex flex-col overflow-hidden">
      {/* Real Engine Summary Row */}
      <div className="p-4 border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/50 grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div>
          <div className="text-[11px] text-slate-500 dark:text-slate-400">{s.storageEngine}</div>
          <div className="text-sm font-semibold font-mono-tabular uppercase mt-0.5">
            {storageEngine}
          </div>
        </div>
        <div>
          <div className="text-[11px] text-slate-500 dark:text-slate-400">{s.storageUsed}</div>
          <div className="text-sm font-semibold font-mono-tabular mt-0.5">
            {formatKb(storageSummary.bytes)}
          </div>
        </div>
        <div>
          <div className="text-[11px] text-slate-500 dark:text-slate-400">{s.taskManagerTitle}</div>
          <div className="text-sm font-semibold font-mono-tabular mt-0.5">{windows.length}</div>
        </div>
        <div className="flex items-center justify-start sm:justify-end">
          <button
            type="button"
            onClick={tileCurrentWorkspace}
            className="h-8 px-3 rounded-lg text-xs font-medium bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700 flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <LayoutGrid className="w-3.5 h-3.5" />
            <span>{s.tileWindows}</span>
          </button>
        </div>
      </div>

      {/* Quota bar if available from browser */}
      {quota && quota.quota > 0 && (
        <div className="px-4 py-2 border-b border-slate-200 dark:border-slate-800 text-[11px] text-slate-500 dark:text-slate-400 flex items-center justify-between tabular-nums">
          <span>
            {formatKb(quota.usage)} / {formatKb(quota.quota)}
          </span>
          <div className="w-36 h-1.5 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
            <div
              className="h-full bg-blue-600 rounded-full"
              style={{ width: `${Math.min(100, Math.max(1, (quota.usage / quota.quota) * 100))}%` }}
            />
          </div>
        </div>
      )}

      {/* Open Windows Table */}
      <div className="flex-1 overflow-y-auto os-scroll p-4">
        {windows.length === 0 ? (
          <div className="py-12 text-center text-sm text-slate-500 dark:text-slate-400">
            {s.noOpenWindows}
          </div>
        ) : (
          <table className="w-full text-xs border-collapse">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400">
                <th className="py-2 px-2 text-start font-medium">{s.name}</th>
                <th className="py-2 px-2 text-start font-medium hidden sm:table-cell">{s.workspace}</th>
                <th className="py-2 px-2 text-start font-medium hidden md:table-cell">{s.capabilities}</th>
                <th className="py-2 px-2 text-end font-medium">{s.openLatency}</th>
                <th className="py-2 px-2 text-end font-medium">{s.openCount}</th>
                <th className="py-2 px-2 w-24"></th>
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
                        <span className="font-medium text-slate-900 dark:text-slate-100">
                          {getAppLabel(win.appId, settings.language)}
                          {win.instanceNumber > 1 ? ` #${win.instanceNumber}` : ''}
                        </span>
                      </button>
                    </td>
                    <td className="py-2.5 px-2 text-slate-500 dark:text-slate-400 hidden sm:table-cell">
                      {ws ? (settings.language === 'ar' ? ws.nameAr : ws.nameEn) : win.workspaceId}
                    </td>
                    <td className="py-2.5 px-2 text-slate-500 dark:text-slate-400 hidden md:table-cell">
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
                          className="p-1.5 rounded-md text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200 dark:hover:bg-slate-700 cursor-pointer"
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
        )}
      </div>
    </div>
  );
};
