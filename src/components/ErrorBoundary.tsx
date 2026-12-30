import React from 'react';
import { AlertTriangle, RotateCcw, ShieldAlert, Stethoscope } from 'lucide-react';
import { kernel } from '../engine/kernel';

interface WindowErrorBoundaryProps {
  windowId: string;
  appId: string;
  language?: string;
  onReload?: () => void;
  onClose?: () => void;
  onOpenDoctor?: () => void;
  children: React.ReactNode;
}

interface BoundaryState {
  hasError: boolean;
  message: string;
}

export class WindowErrorBoundary extends React.Component<WindowErrorBoundaryProps, BoundaryState> {
  state: BoundaryState = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): BoundaryState {
    return { hasError: true, message: error?.message || 'Unknown rendering error' };
  }

  componentDidCatch(error: Error): void {
    kernel.log('SEC', 'err', `sandbox caught crash in ${this.props.appId}: ${error?.message || error}`);
  }

  render() {
    if (!this.state.hasError) return this.props.children;
    const isAr = this.props.language === 'ar';
    return (
      <div className="flex-1 flex flex-col items-center justify-center p-6 text-center bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 gap-3">
        <div className="w-12 h-12 rounded-2xl bg-rose-500/15 text-rose-500 flex items-center justify-center">
          <AlertTriangle className="w-6 h-6" />
        </div>
        <div className="space-y-1 max-w-md">
          <h3 className="text-sm font-semibold">
            {isAr
              ? 'تم عزل خطأ داخل هذا التطبيق لحماية النظام'
              : 'Error isolated inside this app sandbox'}
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 font-mono-tabular break-words">
            {this.state.message}
          </p>
        </div>
        <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
          <button
            type="button"
            onClick={() => {
              this.setState({ hasError: false, message: '' });
              this.props.onReload?.();
            }}
            className="h-8 px-3 rounded-lg bg-blue-600 text-white text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer hover:bg-blue-700"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>{isAr ? 'إعادة تحميل النافذة' : 'Reload Window'}</span>
          </button>
          {this.props.onOpenDoctor && (
            <button
              type="button"
              onClick={this.props.onOpenDoctor}
              className="h-8 px-3 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <Stethoscope className="w-3.5 h-3.5 text-emerald-500" />
              <span>{isAr ? 'طبيب النظام' : 'System Doctor'}</span>
            </button>
          )}
          {this.props.onClose && (
            <button
              type="button"
              onClick={this.props.onClose}
              className="h-8 px-3 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium cursor-pointer hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              {isAr ? 'إغلاق' : 'Close'}
            </button>
          )}
        </div>
      </div>
    );
  }
}

interface RootBoundaryState {
  hasError: boolean;
  message: string;
}

export class RootErrorBoundary extends React.Component<
  { children: React.ReactNode },
  RootBoundaryState
> {
  state: RootBoundaryState = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): RootBoundaryState {
    return { hasError: true, message: error?.message || 'Fatal UI exception' };
  }

  componentDidCatch(error: Error): void {
    kernel.log('KERN', 'err', `root boundary caught: ${error?.message || error}`);
  }

  render() {
    if (!this.state.hasError) return this.props.children;
    return (
      <div className="min-h-screen w-screen flex items-center justify-center bg-slate-950 text-slate-100 p-6">
        <div className="max-w-md w-full rounded-2xl border border-slate-800 bg-slate-900 p-6 space-y-4">
          <div className="flex items-center gap-3 text-amber-400">
            <ShieldAlert className="w-7 h-7 shrink-0" />
            <div>
              <h1 className="text-base font-semibold">My-os Safe Recovery</h1>
              <p className="text-xs text-slate-400">النظام التقط خطأً حرجاً وتوقف لحماية بياناتك</p>
            </div>
          </div>
          <p className="text-xs font-mono-tabular text-rose-300 bg-rose-950/40 border border-rose-900/50 rounded-lg p-3 break-words">
            {this.state.message}
          </p>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="h-9 px-4 rounded-lg bg-blue-600 hover:bg-blue-700 text-xs font-semibold text-white cursor-pointer"
            >
              Reload My-os
            </button>
            <button
              type="button"
              onClick={() => {
                window.location.href = `${window.location.pathname}?safemode=1`;
              }}
              className="h-9 px-4 rounded-lg border border-amber-500/40 text-amber-300 hover:bg-amber-500/10 text-xs font-semibold cursor-pointer"
            >
              Boot Safe Mode
            </button>
          </div>
        </div>
      </div>
    );
  }
}
