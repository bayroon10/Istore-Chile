import { useEffect, useState } from 'react';
import useMedia from '../../hooks/useMedia';
import { formatearPrecio } from '../../lib/formato';
import BotonAgregar from '../BotonAgregar';

/** En el celular, el precio y el botón vuelven a aparecer abajo cuando los originales ya no se ven. */
export default function BarraCompra({ producto, original }) {
  const [quedoArriba, setQuedoArriba] = useState(false);
  const enCelular = useMedia('(max-width: 47.99rem)');
  const visible = enCelular && quedoArriba && producto.stock > 0;

  useEffect(() => {
    // El margen de abajo cuenta como visible: así también se nota cuando la página salta de un punto a otro.
    const observador = new IntersectionObserver(([entrada]) => setQuedoArriba(!entrada.isIntersecting), { rootMargin: '0px 0px 1000000px 0px' });
    observador.observe(original.current);
    return () => observador.disconnect();
  }, [original]);

  // Los botones flotantes se corren hacia arriba para no taparla.
  useEffect(() => {
    if (!visible) return undefined;
    document.documentElement.style.setProperty('--bajo', '4.5rem');
    return () => document.documentElement.style.removeProperty('--bajo');
  }, [visible]);

  if (!visible) return null;
  return (
    <div className="solera fixed inset-x-0 bottom-0 z-[70] flex h-18 items-center gap-3 border-t-4 border-asfalto px-4">
      <p className="min-w-0 flex-1 leading-none">
        <span className="block truncate text-sm font-semibold">{producto.name}</span>
        <span className="angosta mt-1 block text-xl">{formatearPrecio(producto.price)}</span>
      </p>
      <BotonAgregar producto={producto} texto="Agregar" className="shrink-0" />
    </div>
  );
}
