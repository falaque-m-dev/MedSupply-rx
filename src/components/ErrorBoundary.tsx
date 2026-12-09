import React from 'react';

interface ErrorBoundaryProps {
  children: React.ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = { hasError: false, message: '' };

  static getDerivedStateFromError(error: unknown): ErrorBoundaryState {
    return {
      hasError: true,
      message: error instanceof Error ? error.message : 'Unexpected interface error',
    };
  }

  componentDidCatch(error: unknown) {
    console.error('MedSupply UI error:', error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center p-6 bg-[#c5d4d0] text-teal-950">
          <div
            role="alert"
            className="max-w-md w-full rounded-3xl bg-white/90 p-6 border border-white shadow-xl"
          >
            <h1 className="text-lg font-bold">Something went wrong</h1>
            <p className="text-sm mt-2 text-teal-900/80">
              {import.meta.env.DEV
                ? this.state.message
                : 'An unexpected interface error occurred. Reload to restore the operations console.'}
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-4 px-4 py-2 rounded-xl bg-[#0b2824] text-white text-sm font-medium hover:bg-[#123d37]"
            >
              Reload MedSupply
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
