import { useState } from 'react';
import { Check } from 'lucide-react';
import { useCart } from '../hooks/useCart';
import { avisar } from '../lib/aviso';

const ESTILOS = {
  agotado: 'bg-cemento-2 text-humo',
  loading: 'bg-asfalto-3 text-cal',
  success: 'bg-verde text-cal',
  error: 'bg-rojo text-cal animate-shake',
  listo: 'boton-negro',
};

const TEXTOS = {
  agotado: 'Agotado',
  loading: 'Añadiendo…',
  success: 'Añadido',
  error: 'No se pudo. Reintentar',
  listo: 'Añadir a la bolsa',
};

/** Agrega una unidad del producto y abre la bolsa. `texto` cambia el del botón cuando hay poco espacio. */
export default function BotonAgregar({ producto, className = '', texto = TEXTOS.listo }) {
  const { addItem, abrirCarrito } = useCart();
  const [estado, setEstado] = useState('listo');
  const visible = producto.stock > 0 ? estado : 'agotado';

  const agregar = async () => {
    setEstado('loading');
    const resultado = await addItem(producto);
    setEstado(resultado.success ? 'success' : 'error');
    setTimeout(() => setEstado('listo'), 1500);

    if (resultado.success) abrirCarrito();
    else avisar({ title: 'No se pudo agregar', text: resultado.error, icon: 'warning' });
  };

  return (
    <button
      onClick={() => visible === 'listo' && agregar()}
      disabled={visible === 'agotado'}
      aria-busy={visible === 'loading'}
      className={`boton ${ESTILOS[visible]} ${className}`}
    >
      {visible === 'loading' && <span className="size-4 animate-spin rounded-full border-2 border-current border-t-transparent" />}
      {visible === 'success' && <Check aria-hidden="true" className="size-4" strokeWidth={3} />}
      {visible === 'listo' ? texto : TEXTOS[visible]}
    </button>
  );
}
