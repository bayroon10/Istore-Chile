import { useEffect } from 'react';
import { useLocation, useNavigationType } from 'react-router-dom';

/** Al abrir otra página parte desde arriba, o desde el ancla (#catalogo) si la hay. */
export default function DesplazarAlNavegar() {
  const { pathname, hash } = useLocation();
  const tipo = useNavigationType();

  useEffect(() => {
    if (hash) {
      document.getElementById(hash.slice(1))?.scrollIntoView();
    } else if (tipo !== 'POP') {
      // Con «Atrás» (POP) el navegador recupera la posición por su cuenta.
      window.scrollTo(0, 0);
    }
  }, [pathname, hash, tipo]);

  return null;
}
