import React from 'react';

type Props = { children: React.ReactNode; label?: string };
type State = { hasError: boolean; message?: string };

export class ErrorBoundary extends React.Component<Props, State> {
  state: State = { hasError: false };

  static getDerivedStateFromError(error: unknown): State {
    const message = error instanceof Error ? error.message : 'Ocurrió un error inesperado.';
    return { hasError: true, message };
  }

  componentDidCatch(error: unknown, info: unknown) {
    console.error('[ErrorBoundary]', error, info);
  }

  private handleReload = () => {
    window.location.reload();
  };

  private handleResetView = () => {
    try {
      sessionStorage.removeItem('gabee_admin_session_v1');
    } catch {}
    this.setState({ hasError: false, message: undefined });
    window.location.hash = '#/';
    window.location.reload();
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#FAF7F2] flex items-center justify-center p-6">
          <div className="w-full max-w-lg rounded-2xl border border-[#E5DAC8] bg-white p-6 shadow-sm text-center">
            <h2 className="font-['Cinzel'] text-xl font-bold text-[#5D3704] mb-2">Algo salió mal</h2>
            <p className="font-['Marcellus'] text-sm text-[#7A6655] mb-4">
              {this.props.label ? ('Se produjo un error en ' + this.props.label + '. ') : ''}
              Puedes recargar la página para continuar. Tus datos guardados se mantienen.
            </p>
            {this.state.message && (
              <p className="text-[11px] text-[#8A6A5A] bg-[#FAF7F2] border border-[#EFE5D7] rounded-lg p-2 mb-4 break-words">
                {this.state.message}
              </p>
            )}
            <div className="flex gap-2 justify-center">
              <button
                type="button"
                onClick={this.handleReload}
                className="px-4 py-2 rounded-xl bg-[#5D3704] text-white font-['Cinzel'] text-xs font-bold"
              >
                Recargar página
              </button>
              <button
                type="button"
                onClick={this.handleResetView}
                className="px-4 py-2 rounded-xl border border-[#D4AF37]/60 bg-[#F5EBE1] text-[#5D3704] font-['Cinzel'] text-xs font-bold"
              >
                Volver al inicio
              </button>
            </div>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
