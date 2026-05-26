import React from 'react';

interface Props {
  children: React.ReactNode;
}

interface State {
  hasError: boolean;
  message: string;
}

class ErrorBoundary extends React.Component<Props, State> {
  constructor(props: Props) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, message: error.message };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo) {
    console.error('[ErrorBoundary]', error, info.componentStack);
  }

  handleReset = () => {
    this.setState({ hasError: false, message: '' });
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#0b1326] flex items-center justify-center p-6">
          <div className="bg-slate-800/60 border border-rose-700/50 rounded-xl p-8 max-w-md w-full text-center">
            <span
              className="material-symbols-outlined text-rose-400 mb-4 block"
              style={{ fontSize: '48px', fontFamily: 'Material Symbols Outlined' }}
            >
              error
            </span>
            <h2 className="text-xl font-bold text-slate-100 mb-2">Algo salió mal</h2>
            <p className="text-sm text-slate-400 mb-6 font-mono break-words">{this.state.message}</p>
            <button
              onClick={this.handleReset}
              className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white text-sm font-medium rounded-lg transition-colors"
            >
              Reintentar
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}

export default ErrorBoundary;
