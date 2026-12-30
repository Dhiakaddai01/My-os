import React from 'react';
import { AlertTriangle, RotateCw, X } from 'lucide-react';

interface Props {
  appLabel: string;
  reloadLabel: string;
  closeLabel: string;
  onReload: () => void;
  onClose: () => void;
  children: React.ReactNode;
}

interface State {
  hasError: boolean;
  message: string;
}

export class WindowErrorBoundary extends React.Component<Props, State> {
  state: State = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, message: error?.message || 'Unexpected error' };
  }

  componentDidCatch(): void {
    // Error isolated to this window frame
  }

  handleRetry = () => {
    this.setState({ hasError: false, message: '' });
    this.props.onReload();
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex-1 flex flex-col items-center justify-center p-6 text-center gap-3 bg-slate-50/90 dark:bg-slate-900/90 text-slate-900 dark:text-slate-100">
          <div className="w-12 h-12 rounded-[16px] bg-rose-500/15 border border-rose-500/25 flex items-center justify-center">
            <AlertTriangle className="w-6 h-6 text-rose-500" />
          </div>
          <div className="text-sm font-semibold">{this.props.appLabel}</div>
          <p className="text-xs text-slate-500 dark:text-slate-400 max-w-xs break-words">
            {this.state.message}
          </p>
          <div className="flex items-center gap-2 mt-2">
            <button
              type="button"
              onClick={this.handleRetry}
              className="h-8 px-4 rounded-full text-xs font-semibold bg-slate-900 text-white dark:bg-white dark:text-slate-900 flex items-center gap-1.5 cursor-pointer"
            >
              <RotateCw className="w-3.5 h-3.5" />
              <span>{this.props.reloadLabel}</span>
            </button>
            <button
              type="button"
              onClick={this.props.onClose}
              className="h-8 px-4 rounded-full text-xs font-medium border border-slate-300 dark:border-slate-700 flex items-center gap-1.5 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
              <span>{this.props.closeLabel}</span>
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
