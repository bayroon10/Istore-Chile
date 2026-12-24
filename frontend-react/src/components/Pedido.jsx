import { Link } from 'react-router-dom';
import { formatearFecha, formatearPrecio } from '../lib/formato';
import Huellas from './Huellas';
import ProductoImagen from './ProductoImagen';

// El pedido avanza por estas paradas. Pendiente es antes de la primera y cancelado queda fuera del recorrido.
const PARADAS = [['paid', 'Pagado'], ['processing', 'Preparando'], ['shipped', 'En camino'], ['delivered', 'Entregado']];

/** Lleva al cartel del producto, donde quien lo compró deja su opinión o cambia la que ya dejó. */
function EnlaceOpinar({ item }) {
  return (
    <Link to={`/producto/${item.product_slug}#opinar`} className="enlace flex-wrap gap-x-2">
      {item.my_rating ? <Huellas nota={item.my_rating} /> : null}
      <span className="whitespace-nowrap">{item.my_rating ? 'Tu opinión' : 'Opinar'}<span className="sr-only"> de {item.product_name}</span></span>
    </Link>
  );
}

/**
 * Un pedido impreso como boleto de micro. `detalle` va bajo la fecha y lo que esté adentro, al pie.
 * El servidor manda `product_slug` solo en los pedidos propios, y vacío si el producto ya no está en la tienda.
 */
export default function Pedido({ pedido, detalle, children }) {
  const parada = PARADAS.findIndex(([estado]) => estado === pedido.status);

  return (
    <article className="boleto px-5 py-9 sm:px-9">
      <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-3 border-b-2 border-dashed border-asfalto pb-5">
        <div>
          <h3 className="muy-angosta text-2xl">Pedido {pedido.order_number}</h3>
          <p className="font-medium text-humo">{formatearFecha(pedido.created_at)}</p>
        </div>
        <p className="letrero text-5xl">{formatearPrecio(pedido.total)}</p>
      </div>

      {detalle}

      {parada < 0 ? (
        <p className={`mt-5 inline-block px-3 py-1.5 font-bold ${pedido.status === 'cancelled' ? 'bg-rojo text-cal' : 'bg-micro'}`}>{pedido.status_label}</p>
      ) : (
        <ol aria-label={`Estado: ${pedido.status_label}`} className="paradas mt-6">
          {PARADAS.map(([estado, nombre], i) => (
            <li key={estado} data-pasada={i <= parada} aria-current={i === parada ? 'step' : undefined} className={`text-xs leading-tight sm:text-base ${i === parada ? 'font-extrabold' : 'font-medium text-humo'}`}>{nombre}</li>
          ))}
        </ol>
      )}

      {pedido.items?.length > 0 && (
        <ul className="mt-6 divide-y-2 divide-cemento border-t-2 border-cemento">
          {pedido.items.map((item) => (
            <li key={item.id} className="flex items-center gap-4 py-3">
              <span className="relative flex h-16 w-[3.2rem] shrink-0 items-center justify-center overflow-hidden bg-turquesa">
                <ProductoImagen src={item.product_image} nombre={item.product_name} className="size-full object-contain" />
              </span>
              <div className="min-w-0 flex-1 leading-snug">
                <p className="font-bold">{item.product_name}</p>
                <p className="font-medium text-humo">{item.quantity === 1 ? '1 unidad' : `${item.quantity} unidades`}</p>
                {parada >= 0 && item.product_slug && <EnlaceOpinar item={item} />}
              </div>
              <p className="angosta text-lg">{formatearPrecio(item.subtotal)}</p>
            </li>
          ))}
        </ul>
      )}

      {children}
    </article>
  );
}
