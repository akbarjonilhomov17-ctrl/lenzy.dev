import { Component, type ErrorInfo, type ReactNode } from 'react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  errorMessage: string;
}

export class ErrorBoundary extends Component<Props, State> {
  public state: State = {
    hasError: false,
    errorMessage: '',
  };

  public static getDerivedStateFromError(error: Error): State {
    return { hasError: true, errorMessage: error.message };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('Application boundary caught error:', error, errorInfo);
  }

  public render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#050507] text-[#F4F4F6] flex items-center justify-center p-6">
          <div className="glass-panel rounded-2xl max-w-md w-full p-8 text-center">
            <h2 className="text-xl font-semibold mb-2">Kutilmagan xatolik yuz berdi</h2>
            <p className="text-sm text-zinc-400 mb-6">
              Ilovani qayta yuklab ko‘ring. Agar muammo davom etsa, birozdan so‘ng urinib ko‘ring.
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-5 py-2.5 text-sm font-medium rounded-xl bg-blue-600 hover:bg-blue-500 text-white transition-colors"
            >
              Sahifani yangilash
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
