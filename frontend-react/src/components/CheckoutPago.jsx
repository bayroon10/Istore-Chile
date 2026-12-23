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
      <div className="text-center p-6 bg-red-500/10 border border-red-500/20 rounded-2xl text-red-200">
        <p className="font-semibold mb-2 text-base">Pasarela Desactivada</p>
        <p className="text-xs text-red-300 mb-6">La clave pública de Stripe (VITE_STRIPE_PUBLISHABLE_KEY) no está configurada en producción.</p>
        <button
          onClick={cerrarModal}
          className="w-full py-3 px-6 rounded-xl bg-white/10 hover:bg-white/15 text-white font-bold transition-all text-sm"
        >
          Volver a la Tienda
        </button>
      </div>
    );
  }

  return (
    <Elements stripe={stripePromise}>
      <CheckoutForm total={total} cerrarModal={cerrarModal} onSuccess={onSuccess} />
    </Elements>
  );
}
