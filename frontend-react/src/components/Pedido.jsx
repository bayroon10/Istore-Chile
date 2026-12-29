import { Link } from 'react-router-dom';
import { diaCorto, formatearFecha, formatearPrecio, hora, unidades } from '../lib/formato';
import { etapasDe, proximaParada } from '../lib/seguimiento';
import Huellas from './Huellas';
import ProductoImagen from './ProductoImagen';

/** Enlace para opinar de un producto comprado o cambiar la opinión. */
function EnlaceOpinar({ item }) {
  return (
    <Link to={`/producto/${item.product_slug}#opinar`} className="enlace flex-wrap gap-x-2">
      {item.my_rating ? <Huellas nota={item.my_rating} /> : null}
      <span className="whitespace-nowrap">{item.my_rating ? 'Tu opinión' : 'Opinar'}<span className="sr-only"> de {item.product_name}</span></span>
    </Link>
  );
}

/**
 * Un pedido con forma de boleto. `detalle` va bajo la fecha y `children`, al final.
 * El servidor manda `product_slug` solo en los pedidos propios, y vacío si el producto ya no está en la tienda.
 */
export default function Pedido({ pedido, detalle, children }) {
  const etapas = etapasDe(pedido);
  const proxima = proximaParada(pedido);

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

      {etapas.length === 0 ? (
        <>
          <p className={`mt-5 inline-block px-3 py-1.5 font-bold ${pedido.status === 'cancelled' ? 'bg-rojo text-cal' : 'bg-micro'}`}>{pedido.status_label}</p>
          {pedido.refunded_at && <p className="mt-3 font-medium leading-snug">Devolvimos {formatearPrecio(pedido.total)} a la tarjeta el {diaCorto(pedido.refunded_at)} a las {hora(pedido.refunded_at)}.</p>}
        </>
      ) : (
        <ol aria-label={`Estado: ${pedido.status_label}`} className="paradas mt-10" style={{ '--va': etapas.findIndex(({ actual }) => actual) }}>
          {etapas.map(({ estado, nombre, pasada, actual, fecha }) => (
            <li key={estado} data-pasada={pasada} aria-current={actual ? 'step' : undefined} className={`text-xs leading-tight sm:text-base ${actual ? 'font-extrabold' : 'font-medium text-humo'}`}>
              {nombre}
              {fecha && <time dateTime={fecha} className="mt-1 block text-[0.6875rem] font-medium text-humo sm:text-sm">{diaCorto(fecha)} <span className="max-sm:block">{hora(fecha)}</span></time>}
            </li>
          ))}
        </ol>
      )}

      {/* Queda siempre en la página, para que un lector de pantalla avise cuando cambia. */}
      {etapas.length > 0 && 'next_stage_at' in pedido && (
        <p role="status" className="mt-5 font-medium leading-snug empty:hidden">
          {proxima && <><b>{proxima}.</b> Avanza solo, porque esta tienda no despacha de verdad.</>}
        </p>
      )}

      {pedido.items?.length > 0 && (
        <ul className="mt-6 divide-y-2 divide-cemento border-t-2 border-cemento">
          {pedido.items.map((item) => (
            <li key={item.id} className="flex items-center gap-4 py-3">
              <span className="relative flex h-16 w-[3.2rem] shrink-0 items-center justify-center overflow-hidden bg-turquesa">
                <ProductoImagen src={item.product_image} nombre={item.product_name} className="size-full object-contain" />
              </span>
              <div className="min-w-0 flex-1 wrap-anywhere leading-snug">
                <p className="font-bold">{item.product_name}</p>
                <p className="font-medium text-humo">{unidades(item.quantity)}</p>
                {etapas.length > 0 && item.product_slug && <EnlaceOpinar item={item} />}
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
