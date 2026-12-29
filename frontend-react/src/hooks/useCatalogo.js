import { useEffect, useState } from 'react';
import api from '../lib/api';
import { filtrarCopia } from '../lib/catalogo';

let pedido = null;

function pedirCatalogo() {
  pedido ??= api.get('/products?per_page=100')
    .then(({ data }) => data)
    .catch((error) => {
      pedido = null;
      throw error;
    });
  return pedido;
}

/** Todo el catálogo: primero la copia guardada y luego los datos del servidor. */
export default function useCatalogo() {
  const [estado, setEstado] = useState({ productos: filtrarCopia(), alDia: false, fallo: false });

  useEffect(() => {
    let vigente = true;
    const pedir = () => pedirCatalogo()
      .then((productos) => vigente && setEstado({ productos, alDia: true, fallo: false }))
      .catch(() => vigente && setEstado((previo) => ({ ...previo, fallo: true })));
    pedir();
    window.addEventListener('online', pedir);
    return () => {
      vigente = false;
      window.removeEventListener('online', pedir);
    };
  }, []);

  return estado;
}
