import { useEffect } from 'react';

/** Cambia el título de la pestaña y restaura el anterior al salir de la página. */
export default function useTituloPagina(titulo) {
  useEffect(() => {
    const anterior = document.title;
    document.title = `${titulo} | iStore Chile`;
    return () => {
      document.title = anterior;
    };
  }, [titulo]);
}
