import { lazy, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { useCart } from '../contexts/CartContext';
import CargaDiferida from './CargaDiferida';

// Stripe pesa y solo hace falta al pagar, así que se descarga al abrir esta ventana.
const CheckoutPago = lazy(() => import('./CheckoutPago'));

/**
 * Donde se paga: lo que hay en la bolsa o, con `pendiente`, un pedido que quedó sin pagar.
 * Al cerrarse, el teclado vuelve al botón de la referencia `volverA`.
 */
export default function VentanaPago({ pendiente, volverA, alCerrar }) {
  const ventana = useRef(null);
  const { totalPrice, refreshCart } = useCart();

  // Va fuera de la página, que queda sin uso mientras tanto. Los avisos se abren encima.
  useEffect(() => {
    const pagina = document.getElementById('root');
    const boton = volverA?.current;
    pagina.inert = true;
    document.body.style.overflow = 'hidden';
    ventana.current.focus();
    return () => {
      pagina.inert = false;
      document.body.style.overflow = '';
      boton?.focus();
    };
  }, [volverA]);

  // Si el pedido alcanzó a crearse, el servidor ya vació la bolsa.
  const terminar = () => {
    refreshCart();
    alCerrar();
  };

  return createPortal(
    <div ref={ventana} tabIndex={-1} role="dialog" aria-modal="true" aria-labelledby="titulo-pago" className="fixed inset-0 z-[100] flex overflow-y-auto bg-asfalto/85 p-3 outline-none sm:p-6">
      <div className="chapa m-auto w-full max-w-lg p-5 sm:p-8">
        <h2 id="titulo-pago" className="letrero text-5xl">{pendiente ? 'Paga tu pedido' : 'Checkout Seguro'}</h2>
        <p className="mt-2 font-medium text-humo">
          {pendiente && <b className="block text-asfalto">{pendiente.numero}</b>}
          Los datos de la tarjeta van directo a Stripe. Es una tienda de prueba: no se cobra nada.
        </p>
        <div className="mt-6">
          <CargaDiferida alCerrar={alCerrar}>
            <CheckoutPago total={totalPrice} pendiente={pendiente} cerrarModal={terminar} onSuccess={terminar} />
          </CargaDiferida>
        </div>
      </div>
    </div>,
    document.body,
  );
}
