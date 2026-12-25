import { useEffect, useState } from 'react';
import { Search } from 'lucide-react';
import { useSearchParams } from 'react-router-dom';
import Encabezado from '../components/Encabezado';
import Pedido from '../components/Pedido';
import Espera from '../components/terminal/Espera';
import { useCargaDelPanel, usePanel } from '../hooks/usePanel';
import useTituloPagina from '../hooks/useTituloPagina';
import { avisar } from '../lib/aviso';
import { formatearPrecio } from '../lib/formato';
import { normalizar } from '../lib/texto';
import { ESTADOS, estadoDe, traerTodo } from '../lib/terminal';

const FILTROS = [
  ['despachar', 'Por despachar', ['paid', 'processing']],
  ['pending', 'Sin pagar', ['pending']],
  ['shipped', 'Por entregar', ['shipped']],
  ['delivered', 'Entregados', ['delivered']],
  ['cancelled', 'Cancelados', ['cancelled']],
  ['todos', 'Todos', Object.keys(ESTADOS)],
];

const cargar = (api) => traerTodo(api, '/admin/orders');

function Entrega({ pedido: { shipping, customer } }) {
  return (
    <div className="grid gap-x-8 gap-y-1 wrap-anywhere border-b-2 border-dashed border-asfalto py-4 leading-snug sm:grid-cols-2">
      <p><b className="block text-lg">{shipping.name || customer?.name || 'Sin nombre'}</b>{shipping.phone}</p>
      <p>{shipping.street}<br />{[shipping.city, shipping.region].filter(Boolean).join(', ')}<span className="block font-medium text-humo">{shipping.method}</span></p>
    </div>
  );
}

export default function Pedidos() {
  useTituloPagina('Pedidos');
  const { api } = usePanel();
  const { datos: pedidos, fallo, cambiar, reintentar } = useCargaDelPanel(cargar);
  const [parametros] = useSearchParams();
  const [busqueda, setBusqueda] = useState(parametros.get('pedido') ?? '');
  const [filtro, setFiltro] = useState(busqueda ? 'todos' : 'despachar');
  const [moviendo, setMoviendo] = useState(null);
  const [aviso, setAviso] = useState(null);

  // El aviso de lo que se hizo se va solo; un error queda hasta la próxima acción.
  useEffect(() => {
    if (!aviso?.pedido) return undefined;
    const espera = setTimeout(() => setAviso(null), 9000);
    return () => clearTimeout(espera);
  }, [aviso]);

  if (!pedidos) return <Espera fallo={fallo} que="los pedidos" alReintentar={reintentar} />;

  const mover = async (pedido, status, deshaciendo = false) => {
    const total = formatearPrecio(pedido.total);
    const devolver = status === 'cancelled' && pedido.refundable;
    if (devolver) {
      const { isConfirmed } = await avisar({
        title: '¿Cancelar y devolver el pago?',
        text: `${total} vuelven a la tarjeta de ${pedido.shipping.name || 'quien compró'}. Esto no se puede deshacer.`,
        icon: 'warning',
        showCancelButton: true,
        confirmButtonText: 'Sí, devolver',
        cancelButtonText: 'Volver',
      });
      if (!isConfirmed) return;
    }
    setMoviendo(pedido.id);
    setAviso(null);
    try {
      const { data } = await api.put(`/admin/orders/${pedido.id}/status`, { status });
      cambiar((antes) => antes.map((p) => (p.id === data.id ? data : p)));
      const plata = data.refunded_at ? `. Devolviste ${total}` : devolver ? '. No había un cobro que devolver' : '';
      setAviso({ texto: `${data.shipping.name || data.order_number}: ${estadoDe(data).tablero}${plata}`, pedido: data, antes: deshaciendo || data.refunded_at ? null : pedido.status });
    } catch (error) {
      setAviso({ texto: `No se pudo cambiar. ${error.message}` });
    } finally {
      setMoviendo(null);
    }
  };

  const texto = normalizar(busqueda.trim());
  const calza = ({ order_number: numero, shipping, customer }) => normalizar(`${numero} ${shipping.name} ${shipping.city} ${customer?.name ?? ''}`).includes(texto);
  const buscados = pedidos.filter(calza);
  const [, elegido, estados] = FILTROS.find(([clave]) => clave === filtro);
  const visibles = buscados.filter(({ status }) => estados.includes(status));
  // En lo que espera por la tienda, primero lo que lleva más tiempo.
  if (filtro === 'despachar' || filtro === 'pending') visibles.reverse();

  return (
    <>
      <Encabezado titulo="Pedidos" bajo><p>Cada boleto avanza una parada por vez. Si te equivocas, puedes deshacerlo.</p></Encabezado>

      <div className="top-(--barra) z-20 flex flex-wrap lg:sticky items-center gap-2 border-b-2 border-cemento-2 bg-cemento px-3 py-3 sm:px-6 lg:px-12">
        <label className="relative max-xl:w-full xl:w-72">
          <Search aria-hidden="true" className="absolute left-3.5 top-3 size-5" strokeWidth={2.5} />
          <input type="search" aria-label="Buscar un pedido" placeholder="Número, nombre o ciudad" value={busqueda} onChange={(evento) => setBusqueda(evento.target.value)} className="h-11 w-full rounded-chapa bg-papel pl-11 pr-3 font-medium outline-none placeholder:text-humo focus:shadow-[inset_0_0_0_3px_var(--color-asfalto)]" />
        </label>
        <div role="group" aria-label="Filtrar por estado" className="-mx-3 flex min-w-0 flex-1 gap-1.5 overflow-x-auto px-3 [scrollbar-width:none] xl:mx-0 xl:px-0">
          {FILTROS.map(([clave, nombre, de]) => {
            const cuantos = buscados.filter(({ status }) => de.includes(status)).length;
            return (
              <button key={clave} aria-pressed={filtro === clave} onClick={() => setFiltro(clave)} className={`min-h-11 shrink-0 cursor-pointer rounded-chapa px-4 font-bold transition-colors ${filtro === clave ? 'bg-asfalto text-micro' : 'bg-papel hover:bg-micro'}`}>{nombre} ({cuantos})</button>
            );
          })}
        </div>
      </div>

      {visibles.length === 0 ? (
        <div className="px-4 py-24 text-center">
          <p className="letrero text-5xl">{filtro === 'despachar' && !texto ? 'Todo despachado' : 'Nada por aquí'}</p>
          <p className="mt-3 text-lg font-medium">{texto ? 'Ningún pedido calza con esa búsqueda.' : 'No hay pedidos en este estado.'}</p>
        </div>
      ) : (
        <>
          <h2 className="sr-only">{elegido}</h2>
          <ul aria-label="Pedidos" className="mx-auto grid max-w-[110rem] items-start gap-6 px-3 py-8 sm:px-6 lg:grid-cols-2 lg:px-12 lg:py-12">
            {visibles.map((pedido) => {
              const { siguiente, accion } = estadoDe(pedido);
              return (
                <li key={pedido.id}>
                  <Pedido pedido={pedido} detalle={<Entrega pedido={pedido} />}>
                    <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
                      {siguiente && <button onClick={() => mover(pedido, siguiente)} disabled={moviendo === pedido.id} className="boton boton-negro min-h-13! px-7! text-lg! max-sm:w-full">{accion}</button>}
                      {!pedido.refunded_at && (
                        <label className="ml-auto flex items-center gap-3 font-medium text-humo max-sm:w-full">
                          Cambiar a
                          <select value={pedido.status} onChange={(evento) => mover(pedido, evento.target.value)} disabled={moviendo === pedido.id} aria-label={`Estado del pedido ${pedido.order_number}`} className="h-11 cursor-pointer rounded-chapa bg-cemento px-3 font-bold text-asfalto max-sm:flex-1">
                            {Object.keys(ESTADOS).map((clave) => <option key={clave} value={clave}>{estadoDe(pedido, clave).nombre}</option>)}
                          </select>
                        </label>
                      )}
                    </div>
                  </Pedido>
                </li>
              );
            })}
          </ul>
        </>
      )}

      <div role="status" className="pointer-events-none fixed inset-x-0 bottom-5 z-40 flex justify-center px-3">
        {aviso && (
          <p className="tablero pointer-events-auto mx-0! flex items-center gap-5 wrap-anywhere px-5! py-3! text-base shadow-xl sm:text-lg">
            {aviso.texto}
            {aviso.antes && <button onClick={() => mover(aviso.pedido, aviso.antes, true)} className="cursor-pointer font-extrabold tracking-normal text-cal normal-case underline underline-offset-4">Deshacer</button>}
          </p>
        )}
      </div>
    </>
  );
}
