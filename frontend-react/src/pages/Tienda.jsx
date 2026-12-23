import { lazy, useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import CargaDiferida from '../components/CargaDiferida';
import Footer from '../components/Footer';
import Portada from '../components/Portada';
import ArmaTuSetup from '../components/inicio/ArmaTuSetup';
import Catalogo from '../components/inicio/Catalogo';
import Fachadas from '../components/inicio/Fachadas';
import PorDentro from '../components/inicio/PorDentro';
import PreguntaSanti from '../components/inicio/PreguntaSanti';
import { useCart } from '../contexts/CartContext';

// Stripe pesa y solo hace falta al pagar, así que se descarga al abrir el checkout.
const CheckoutPago = lazy(() => import('../components/CheckoutPago'));

function VentanaPago({ alCerrar }) {
  const ventana = useRef(null);
  const { totalPrice, refreshCart } = useCart();

  useEffect(() => {
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = ''; };
  }, []);

  // Si el pedido alcanzó a crearse, el servidor ya vació la bolsa.
  const terminar = () => {
    refreshCart();
    alCerrar();
  };

  return (
    <div ref={ventana} role="dialog" aria-modal="true" aria-labelledby="titulo-pago" className="fixed inset-0 z-[100] flex overflow-y-auto bg-asfalto/85 p-3 sm:p-6">
      <div className="chapa m-auto w-full max-w-lg p-5 sm:p-8">
        <h2 id="titulo-pago" className="letrero text-5xl">Checkout Seguro</h2>
        <p className="mt-2 font-medium text-humo">Los datos de la tarjeta van directo a Stripe. Es una tienda de prueba: no se cobra nada.</p>
        <div className="mt-6">
          <CargaDiferida alCerrar={alCerrar}>
            <CheckoutPago total={totalPrice} cerrarModal={terminar} onSuccess={terminar} />
          </CargaDiferida>
        </div>
      </div>
    </div>
  );
}

export default function Tienda() {
  const [parametros] = useSearchParams();
  // La bolsa manda aquí con ?checkout=true.
  const [pagando, setPagando] = useState(parametros.get('checkout') === 'true');

  return (
    <>
      {pagando && <VentanaPago alCerrar={() => setPagando(false)} />}
      <Portada />
      <Fachadas />
      <Catalogo />
      <PreguntaSanti />
      <ArmaTuSetup />
      <PorDentro />
      <Footer />
    </>
  );
}
