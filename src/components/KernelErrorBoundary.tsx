import React from 'react';
import { RotateCw, ShieldAlert } from 'lucide-react';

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

  handleHardReload = () => {
    window.location.reload();
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="fixed inset-0 flex flex-col items-center justify-center p-6 bg-slate-950 text-slate-100 text-center gap-4">
          <ShieldAlert className="w-12 h-12 text-amber-400" />
          <h1 className="text-xl font-semibold">My-os Recovery Mode</h1>
          <p className="text-sm text-slate-400 max-w-md break-words">
            {this.state.message}
          </p>
          <p className="text-xs text-slate-500 max-w-md">
            Your files and settings remain safely persisted in local storage.
          </p>
          <div className="flex items-center gap-3 mt-2">
            <button
              type="button"
              onClick={this.handleRecover}
              className="px-4 py-2 rounded-lg text-sm font-medium bg-blue-600 hover:bg-blue-700 text-white cursor-pointer"
            >
              Try Recover
            </button>
            <button
              type="button"
              onClick={this.handleHardReload}
              className="px-4 py-2 rounded-lg text-sm font-medium border border-slate-700 hover:bg-slate-800 flex items-center gap-2 cursor-pointer"
            >
              <RotateCw className="w-4 h-4" />
              <span>Reload System</span>
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
