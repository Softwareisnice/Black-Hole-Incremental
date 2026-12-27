import React from 'react';

interface State {
  hasError: boolean;
  errorMessage: string;
}

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  public state: State = {
    hasError: false,
    errorMessage: '',
  };

  public static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      errorMessage: error.message || 'Unknown error.',
    };
  }

  public componentDidCatch(error: Error, info: React.ErrorInfo): void {
    console.error('ErrorBoundary caught error:', error, info);
  }

  public render(): React.ReactNode {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#0b0f17] text-[#f4efe6] flex items-center justify-center p-6">
          <div className="max-w-lg w-full bg-[#121a28] border border-[#d4a24c]/30 rounded-xl p-8 text-center">
            <h1 className="font-display text-2xl font-semibold text-[#f2be6b] mb-3">
              Singularity Paused
            </h1>
            <p className="text-sm text-[#98a4b8] mb-6 leading-relaxed">
              An unexpected error occurred while running Black Hole Incremental. Your latest saved progress is safe.
            </p>
            <div className="text-xs font-mono-num bg-[#0b0f17] border border-white/10 rounded-lg p-3 text-left text-[#d9845b] mb-6 break-words max-h-36 overflow-auto">
              {this.state.errorMessage}
            </div>
            <button
              onClick={() => window.location.reload()}
              className="px-5 py-2.5 rounded-lg bg-[#d4a24c] text-[#0b0f17] font-semibold text-sm hover:bg-[#e8be6c] transition-colors"
            >
              Reload
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
