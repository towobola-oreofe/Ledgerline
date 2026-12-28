import { Component, type ErrorInfo, type ReactNode } from 'react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<Props, State> {
  public state: State = {
    hasError: false,
    message: '',
  };

  public static getDerivedStateFromError(error: Error): State {
    let readable = error.message || 'An unexpected error occurred.';
    try {
      const parsed = JSON.parse(error.message) as { error?: string; operationType?: string; path?: string };
      if (parsed && parsed.error) {
        readable = `Unable to complete ${parsed.operationType || 'operation'}${
          parsed.path ? ` (${parsed.path})` : ''
        }: ${parsed.error}`;
      }
    } catch {
      // keep raw message
    }
    return { hasError: true, message: readable };
  }

  public componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('Uncaught app error:', error, info);
  }

  public render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#F6F7F9] dark:bg-[#0B1120] flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-white dark:bg-[#111827] border border-[#E2E6EC] dark:border-[#1F2937] rounded-xl p-8">
            <h1 className="font-display text-xl font-bold text-[#0F172A] dark:text-[#F1F5F9]">
              Something went wrong
            </h1>
            <p className="mt-2 text-sm text-[#475569] dark:text-[#CBD5E1] leading-relaxed">
              {this.state.message}
            </p>
            <button
              type="button"
              onClick={() => {
                this.setState({ hasError: false, message: '' });
                window.location.reload();
              }}
              className="mt-6 px-4 py-2 text-sm font-medium text-white bg-[#1D4ED8] dark:bg-[#2563EB] rounded-lg hover:bg-[#1E40AF] dark:hover:bg-[#1D4ED8] transition-colors whitespace-nowrap"
            >
              Reload Ledgerline
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
