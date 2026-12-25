import { useEffect, useRef } from 'react';
import { useLocation, useNavigationType } from 'react-router-dom';
import { paginaLista } from '../lib/transicion';

/** Al abrir otra página parte desde arriba, o desde el ancla (#catalogo) si la hay. El teclado parte en lo nuevo. */
export default function DesplazarAlNavegar() {
  const { pathname, hash, key, state } = useLocation();
  const tipo = useNavigationType();
  const anterior = useRef(pathname);

  // Va antes que las páginas: si una quiere el foco en otra parte, se lo lleva.
  useEffect(() => {
    if (anterior.current === pathname) return;
    anterior.current = pathname;
    document.querySelector('main').focus({ preventScroll: true });
  }, [pathname]);

  useEffect(() => {
    // Los filtros cambian la dirección sin mover la página.
    if (state?.quieto) return;
    if (hash) {
      document.getElementById(hash.slice(1))?.scrollIntoView();
    } else if (tipo !== 'POP') {
      // Con «Atrás» (POP) el navegador recupera la posición por su cuenta.
      window.scrollTo(0, 0);
    }
    paginaLista();
  }, [pathname, hash, key, tipo, state]);

  return null;
}
