import React from 'react';
import { RefreshCw, ShieldAlert, Trash2 } from 'lucide-react';

interface State {
  hasError: boolean;
  message: string;
}

export class KernelErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  state: State = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, message: error?.message || 'Unknown runtime exception' };
  }

  componentDidCatch(): void {
    // Prevent blank screen crashes globally
  }

  handleRecover = () => {
    this.setState({ hasError: false, message: '' });
  };

  handleSafeCacheClearAndReload = () => {
    try {
      localStorage.removeItem('my_os_workspace_v2_fallback');
    } catch {
      // Ignore storage restrictions
    }
    window.location.reload();
  };

  handleHardReload = () => {
    window.location.reload();
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="fixed inset-0 flex items-center justify-center p-6 bg-slate-950 text-slate-100">
          <div className="w-full max-w-md rounded-[30px] p-7 bg-white/8 backdrop-blur-2xl border border-white/15 text-center space-y-4 shadow-2xl">
            <div className="w-14 h-14 mx-auto rounded-[18px] bg-amber-500/20 border border-amber-400/30 flex items-center justify-center">
              <ShieldAlert className="w-7 h-7 text-amber-400" />
            </div>
            <h1 className="text-lg font-semibold">My-os 27 Recovery Mode</h1>
            <p className="text-xs text-slate-300 break-words leading-relaxed">
              {this.state.message}
            </p>
            <p className="text-[11px] text-slate-400">
              ملفاتك ومهامك وإعداداتك محفوظة بأمان في التخزين المحلي.
            </p>
            <div className="flex flex-wrap items-center justify-center gap-2 pt-2">
              <button
                type="button"
                onClick={this.handleRecover}
                className="h-9 px-4 rounded-full text-xs font-semibold bg-blue-600 hover:bg-blue-700 text-white cursor-pointer"
              >
                محاولة الاستعادة
              </button>
              <button
                type="button"
                onClick={this.handleHardReload}
                className="h-9 px-4 rounded-full text-xs font-medium bg-white/10 hover:bg-white/18 border border-white/15 flex items-center gap-1.5 cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>إعادة التشغيل</span>
              </button>
              <button
                type="button"
                onClick={this.handleSafeCacheClearAndReload}
                className="h-9 px-4 rounded-full text-xs font-medium bg-rose-500/18 hover:bg-rose-500/28 border border-rose-400/25 text-rose-200 flex items-center gap-1.5 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>تنظيف الكاش</span>
              </button>
            </div>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
