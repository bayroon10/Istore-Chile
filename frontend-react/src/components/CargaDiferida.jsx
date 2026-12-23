import { Component, Suspense } from 'react';

/**
 * Envuelve componentes cargados con React.lazy: muestra un indicador mientras
 * llegan y, si su archivo no se pudo descargar, un aviso en vez de dejar la página en blanco.
 */
export default class CargaDiferida extends Component {
  state = { fallo: false };

  static getDerivedStateFromError() {
    return { fallo: true };
  }

  render() {
    if (!this.state.fallo) {
      const cargando = (
        <div role="status" className="flex flex-col items-center justify-center gap-4 py-20 text-gray-400 text-sm font-bold">
          <div className="w-10 h-10 border-4 border-urban-blue border-t-transparent rounded-full animate-spin" />
          Cargando...
        </div>
      );
      return <Suspense fallback={cargando}>{this.props.children}</Suspense>;
    }

    return (
      <div role="alert" className="text-center py-16 px-6 space-y-6">
        <p className="text-gray-300 font-medium">No pudimos cargar esta sección.</p>
        <div className="flex flex-wrap justify-center gap-3">
          <button
            onClick={() => window.location.reload()}
            className="px-6 py-3 rounded-2xl bg-white text-black font-black text-sm hover:bg-blue-500 hover:text-white transition-all cursor-pointer"
          >
            Recargar la página
          </button>
          {this.props.alCerrar && (
            <button
              onClick={this.props.alCerrar}
              className="px-6 py-3 rounded-2xl bg-white/10 text-white font-black text-sm hover:bg-white/15 transition-all cursor-pointer"
            >
              Volver a la tienda
            </button>
          )}
        </div>
      </div>
    );
  }
}
