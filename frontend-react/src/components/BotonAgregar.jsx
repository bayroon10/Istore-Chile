import { useState } from 'react';
import Swal from 'sweetalert2';
import { useCart } from '../contexts/CartContext';

const ESTILOS = {
  agotado: 'opacity-50 grayscale cursor-not-allowed bg-white text-black',
  loading: 'bg-white/10 text-gray-400 cursor-not-allowed',
  success: 'bg-emerald-500 text-white',
  error: 'bg-red-500/20 text-red-400 border border-red-500/30 animate-shake',
  listo: 'bg-white text-black hover:bg-blue-500 hover:text-white hover:shadow-neon-blue cursor-pointer',
};

const TEXTOS = {
  agotado: 'AGOTADO',
  loading: 'AÑADIENDO...',
  success: '✓ AÑADIDO',
  error: 'ERROR — REINTENTAR',
  listo: 'AÑADIR A LA BOLSA',
};

/** Agrega una unidad del producto y abre la bolsa. Lo usan las tarjetas y la página del producto. */
export default function BotonAgregar({ producto, className = '' }) {
  const { addItem, abrirCarrito } = useCart();
  const [estado, setEstado] = useState('listo');
  const visible = producto.stock > 0 ? estado : 'agotado';

  const agregar = async () => {
    setEstado('loading');
    const resultado = await addItem(producto.id);
    setEstado(resultado.success ? 'success' : 'error');
    setTimeout(() => setEstado('listo'), 1500);

    if (resultado.success) {
      abrirCarrito();
    } else {
      Swal.fire({
        title: 'Error',
        text: resultado.error,
        icon: 'warning',
        background: '#000',
        color: '#fff',
        confirmButtonColor: '#3b82f6',
      });
    }
  };

  return (
    <button
      onClick={() => visible === 'listo' && agregar()}
      disabled={visible === 'agotado' || visible === 'loading'}
      className={`w-full px-2 py-3 sm:py-4 rounded-2xl font-black uppercase text-[11px] sm:text-xs tracking-wide sm:tracking-widest transition-all duration-300 flex items-center justify-center gap-2 ${ESTILOS[visible]} ${className}`}
    >
      {visible === 'loading' && <span className="w-3.5 h-3.5 border-2 border-current border-t-transparent rounded-full animate-spin" />}
      {TEXTOS[visible]}
    </button>
  );
}
