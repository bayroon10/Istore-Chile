import { loadStripe } from '@stripe/stripe-js';
import { Elements } from '@stripe/react-stripe-js';
import CheckoutForm from './CheckoutForm';

// Este archivo se carga con React.lazy: Stripe se descarga recién al abrir el pago.
const key = import.meta.env.VITE_STRIPE_PUBLISHABLE_KEY;
if (!key) {
  console.warn("⚠️ [iStore] Warning: VITE_STRIPE_PUBLISHABLE_KEY is not defined. Stripe checkout will be unavailable.");
}
const stripePromise = key ? loadStripe(key) : null;

export default function CheckoutPago({ total, cerrarModal, onSuccess }) {
  if (!stripePromise) {
    return (
      <div className="bg-micro p-6">
        <p className="text-lg font-bold">El pago está desactivado</p>
        <p className="mt-1 font-medium leading-snug">Falta configurar la clave pública de Stripe (VITE_STRIPE_PUBLISHABLE_KEY).</p>
        <button onClick={cerrarModal} className="boton boton-negro mt-4 w-full">Volver a la tienda</button>
      </div>
    );
  }

  return (
    <Elements stripe={stripePromise}>
      <CheckoutForm total={total} cerrarModal={cerrarModal} onSuccess={onSuccess} />
    </Elements>
  );
}
