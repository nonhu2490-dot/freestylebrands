import React from 'react';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error?.message || 'Ocorreu um erro inesperado na aplicação.',
    };
  }

  render() {
    if (this.state.hasError) {
      let friendly = 'Algo não saiu como esperado ao carregar os dados da loja.';
      if (this.state.message.includes('Missing or insufficient permissions')) {
        friendly = 'Permissão insuficiente para esta operação. Verifique sua conta de acesso.';
      }
      return (
        <div className="min-h-screen bg-[#FBF7F2] flex items-center justify-center px-6">
          <div className="max-w-md w-full bg-white border border-[#EDE8E2] rounded-xl p-8 text-center shadow-sm">
            <h2 className="font-display text-3xl text-[#1A2A4A] mb-3">FREESTYLE BRANDS</h2>
            <p className="text-sm text-[#2C2B29]/80 mb-6 leading-relaxed">{friendly}</p>
            <button
              type="button"
              onClick={() => window.location.assign('/')}
              className="px-6 py-3 bg-[#1A2A4A] text-white text-sm font-medium rounded-lg hover:bg-[#C5A15A] transition-colors"
            >
              Voltar para a Loja
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
