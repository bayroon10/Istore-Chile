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
        <div role="status" className="flex flex-col items-center justify-center gap-4 py-24 font-bold">
          <span className="size-10 animate-spin rounded-full border-4 border-current border-t-transparent" />
          Cargando...
        </div>
      );
      return <Suspense fallback={cargando}>{this.props.children}</Suspense>;
    }

    return (
      <div role="alert" className="space-y-6 px-6 py-20 text-center">
        <p className="text-lg font-semibold">No pudimos cargar esta sección.</p>
        <div className="flex flex-wrap justify-center gap-3">
          <button onClick={() => window.location.reload()} className="boton boton-negro">Recargar la página</button>
          {this.props.alCerrar && <button onClick={this.props.alCerrar} className="boton boton-linea">Volver a la tienda</button>}
        </div>
      </div>
    );
  }
}
