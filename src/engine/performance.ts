import { AppId } from '../types';

export interface AppPerfMetric {
  appId: AppId;
  lastOpenMs: number;
  openCount: number;
}

class PerformanceMonitor {
  private metrics = new Map<AppId, AppPerfMetric>();
  private lastSaveBytes = 0;
  private lastSaveEngine: 'indexeddb' | 'localstorage' = 'indexeddb';
  private lastSaveAt: string | null = null;

  recordAppOpen(appId: AppId, durationMs: number): void {
    const prev = this.metrics.get(appId);
    this.metrics.set(appId, {
      appId,
      lastOpenMs: Math.round(durationMs * 10) / 10,
      openCount: (prev?.openCount ?? 0) + 1,
    });
  }

  recordSave(bytes: number, engine: 'indexeddb' | 'localstorage'): void {
    this.lastSaveBytes = bytes;
    this.lastSaveEngine = engine;
    this.lastSaveAt = new Date().toISOString();
  }

  getMetrics(): AppPerfMetric[] {
    return Array.from(this.metrics.values());
  }

  getStorageSummary() {
    return {
      bytes: this.lastSaveBytes,
      engine: this.lastSaveEngine,
      savedAt: this.lastSaveAt,
    };
  }
}

export const perfMonitor = new PerformanceMonitor();
