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
        <div className="flex-1 flex flex-col items-center justify-center p-6 text-center gap-3 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100">
          <AlertTriangle className="w-8 h-8 text-rose-500" />
          <div className="text-sm font-semibold">{this.props.appLabel}</div>
          <p className="text-xs text-slate-500 dark:text-slate-400 max-w-xs break-words">
            {this.state.message}
          </p>
          <div className="flex items-center gap-2 mt-2">
            <button
              type="button"
              onClick={this.handleRetry}
              className="px-3 py-1.5 rounded-lg text-xs font-medium bg-slate-900 text-white dark:bg-white dark:text-slate-900 flex items-center gap-1.5 cursor-pointer"
            >
              <RotateCw className="w-3.5 h-3.5" />
              <span>{this.props.reloadLabel}</span>
            </button>
            <button
              type="button"
              onClick={this.props.onClose}
              className="px-3 py-1.5 rounded-lg text-xs font-medium border border-slate-300 dark:border-slate-700 flex items-center gap-1.5 cursor-pointer"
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
