import { useEffect, useState } from 'react';
import { Minus, Plus, X } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';
import { useCart } from '../hooks/useCart';
import { avisar } from '../lib/aviso';
import { formatearPrecio } from '../lib/formato';
import ProductoImagen from './ProductoImagen';

const CANTIDAD = 'flex size-9 cursor-pointer items-center justify-center rounded-chapa bg-cemento transition-colors hover:bg-micro disabled:cursor-not-allowed disabled:opacity-40';

function Linea({ item, ocupado, alCambiar, alQuitar }) {
  return (
    <li className={`flex gap-3 border-b border-cemento-2 py-4 last:border-0 ${ocupado ? 'opacity-50' : ''}`}>
      <span className="relative h-24 w-[4.8rem] shrink-0 overflow-hidden bg-turquesa">
        <ProductoImagen src={item.product_image} nombre={item.product_name || 'Producto'} categoria={item.product?.category} tamano="77px" className="size-full object-contain" />
      </span>
      <div className="flex min-w-0 flex-1 flex-col justify-between">
        <div className="flex items-start justify-between gap-3">
          <p className="font-bold leading-snug">{item.product_name}</p>
          <p className="angosta shrink-0">{formatearPrecio(item.subtotal)}</p>
        </div>
        <div className="flex items-center gap-2">
          <button disabled={ocupado} onClick={() => alCambiar(item.quantity - 1)} aria-label={`Disminuir cantidad de ${item.product_name}`} className={CANTIDAD}><Minus aria-hidden="true" className="size-4" strokeWidth={3} /></button>
          <span className="min-w-6 text-center font-bold">{item.quantity}</span>
          <button disabled={ocupado} onClick={() => alCambiar(item.quantity + 1)} aria-label={`Aumentar cantidad de ${item.product_name}`} className={CANTIDAD}><Plus aria-hidden="true" className="size-4" strokeWidth={3} /></button>
          <button disabled={ocupado} onClick={alQuitar} className="ml-auto cursor-pointer py-2 text-sm font-semibold text-rojo underline-offset-4 hover:underline disabled:cursor-not-allowed">Eliminar</button>
        </div>
      </div>
    </li>
  );
}

/** La bolsa de compras. Se abre por la derecha y parece un boleto de micro. */
export default function CartDrawer() {
  const { verCarrito, cerrarCarrito, items, fallo, totalItems, totalPrice, updateQuantity, removeItem, refreshCart } = useCart();
  const { isAuthenticated } = useAuth();
  const navegar = useNavigate();
  // Mientras se guarda un cambio, esa línea queda bloqueada.
  const [ocupados, setOcupados] = useState({});

  const conEspera = async (id, accion) => {
    if (ocupados[id]) return;
    setOcupados((previos) => ({ ...previos, [id]: true }));
    const { success, error } = await accion();
    setOcupados((previos) => ({ ...previos, [id]: false }));
    if (!success) avisar({ title: 'No se pudo cambiar', text: error, icon: 'warning' });
  };

  useEffect(() => {
    if (!verCarrito) return undefined;
    const alPresionar = (evento) => evento.key === 'Escape' && cerrarCarrito();
    window.addEventListener('keydown', alPresionar);
    return () => window.removeEventListener('keydown', alPresionar);
  }, [verCarrito, cerrarCarrito]);

  const irAlCatalogo = () => {
    cerrarCarrito();
    navegar('/#catalogo');
  };

  const pagar = async () => {
    if (!isAuthenticated) {
      await avisar({ title: 'Inicia Sesión', text: 'Debes estar autenticado para comprar.', icon: 'info' });
      window.location.href = '/mi-cuenta';
      return;
    }
    cerrarCarrito();
    window.location.href = '/tienda?checkout=true';
  };

  return (
    <>
      <div
        aria-hidden="true"
        onClick={cerrarCarrito}
        className={`fixed inset-0 z-[140] bg-asfalto/70 transition-opacity duration-300 ${verCarrito ? 'opacity-100' : 'pointer-events-none opacity-0'}`}
      />
      <div
        role="dialog"
        aria-label="Bolsa de compras"
        inert={!verCarrito}
        className={`fixed inset-y-0 right-0 z-[150] flex w-full max-w-md flex-col bg-papel text-asfalto transition-[translate,visibility] duration-500 ease-frenada ${verCarrito ? 'translate-x-0' : 'invisible translate-x-full'}`}
      >
        <div className="solera flex items-center justify-between px-5 py-4">
          <h2 className="letrero text-4xl">Tu bolsa ({totalItems})</h2>
          <button onClick={cerrarCarrito} aria-label="Cerrar bolsa de compras" className="flex size-11 cursor-pointer items-center justify-center rounded-chapa hover:bg-asfalto hover:text-micro">
            <X aria-hidden="true" className="size-6" strokeWidth={2.5} />
          </button>
        </div>

        {items.length === 0 ? (
          <div className="relative flex flex-1 flex-col overflow-hidden bg-[#4d9a95]">
            <img src="/calle/paradero-1100.webp" alt="" loading="lazy" className="absolute inset-x-0 bottom-0 h-3/5 w-full object-cover object-[78%_100%]" />
            <div className="relative bg-linear-to-b from-[#3b8680] from-70% to-transparent px-6 pb-24 pt-12 text-cal">
              <p className="letrero text-5xl">{fallo ? 'La micro viene atrasada' : 'Aquí no ha subido nadie'}</p>
              <p role={fallo ? 'alert' : undefined} className="mt-3 text-lg font-medium leading-snug">{fallo ? 'No pudimos cargar tu bolsa. El servidor puede estar despertando.' : 'Tu bolsa está vacía.'}</p>
              <button onClick={fallo ? refreshCart : irAlCatalogo} className="boton boton-micro mt-6">{fallo ? 'Reintentar' : 'Ver productos'}</button>
            </div>
          </div>
        ) : (
          <>
            <ul className="flex-1 overflow-y-auto px-5">
              {items.map((item) => (
                <Linea
                  key={item.id}
                  item={item}
                  ocupado={Boolean(ocupados[item.product_id])}
                  alCambiar={(cantidad) => conEspera(item.product_id, () => updateQuantity(item.product_id, cantidad))}
                  alQuitar={() => conEspera(item.product_id, () => removeItem(item.product_id))}
                />
              ))}
            </ul>
            <div className="border-t-2 border-dashed border-asfalto px-5 pb-6 pt-4">
              <p className="flex items-baseline justify-between">
                <span className="text-lg font-bold">Total</span>
                <span className="letrero text-5xl">{formatearPrecio(totalPrice)}</span>
              </p>
              <button onClick={pagar} className="boton boton-negro mt-4 min-h-14 w-full text-lg">Pagar ahora</button>
              <p className="mt-3 text-center text-sm font-medium text-humo">El envío se elige en el paso siguiente.</p>
            </div>
          </>
        )}
      </div>
    </>
  );
}
