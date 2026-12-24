import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { usePanel } from '../../hooks/usePanel';
import { formatearPrecio } from '../../lib/formato';
import { ESTADOS, haceCuanto } from '../../lib/terminal';

// Primero lo que espera por la tienda, y dentro de cada estado, lo que lleva más tiempo.
const TURNO = ['paid', 'processing', 'pending', 'shipped'];
const LUZ = { pending: 'text-[#ff7a66]', shipped: 'text-[#86e873]' };
const FILAS = 6;
const ZONA = 'America/Santiago';

function Reloj() {
  const [ahora, setAhora] = useState(() => new Date());
  useEffect(() => {
    const reloj = setInterval(() => setAhora(new Date()), 5000);
    return () => clearInterval(reloj);
  }, []);
  return (
    <time dateTime={ahora.toISOString()} className="flex flex-wrap items-baseline gap-x-[0.5em]">
      <span className="text-[0.42em]">{ahora.toLocaleDateString('es-CL', { weekday: 'short', day: 'numeric', month: 'short', timeZone: ZONA })}</span>
      {ahora.toLocaleTimeString('es-CL', { hour: '2-digit', minute: '2-digit', hour12: false, timeZone: ZONA })}
    </time>
  );
}

/** El tablero de luces del terminal: los pedidos que todavía no llegan a destino. */
export default function Salidas({ pedidos, nivel = 1 }) {
  const Titulo = `h${nivel}`;
  const { base } = usePanel();
  const activos = pedidos
    .filter(({ status }) => TURNO.includes(status))
    .sort((a, b) => TURNO.indexOf(a.status) - TURNO.indexOf(b.status) || new Date(a.created_at) - new Date(b.created_at));
  const visibles = activos.slice(0, FILAS);

  return (
    <div className="salidas">
      <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-2 text-[clamp(2.1rem,5.4vw,4.75rem)] leading-none">
        <Titulo>Salidas</Titulo>
        <Reloj />
      </div>
      {visibles.length === 0 ? (
        <p className="py-10 text-xl sm:text-3xl">Sin pedidos en espera</p>
      ) : (
        <table className="mt-5 w-full text-left text-base sm:text-xl xl:text-2xl">
          <thead className="text-[0.7em] text-[#c98a35]">
            <tr>
              <th scope="col" className="max-md:hidden">Espera</th>
              <th scope="col">Cliente</th>
              <th scope="col" className="max-sm:hidden">Destino</th>
              <th scope="col">Estado</th>
              <th scope="col" className="max-lg:hidden lg:text-right">Total</th>
            </tr>
          </thead>
          <tbody>
            {visibles.map((pedido, i) => (
              <tr key={pedido.id} data-stagger style={{ '--orden': i * 2 }} className={LUZ[pedido.status]}>
                <td className="whitespace-nowrap max-md:hidden">{haceCuanto(pedido.created_at)}</td>
                <td>
                  <Link to={`${base}/pedidos?pedido=${pedido.order_number}`} className="outline-none after:absolute after:inset-0 hover:text-cal focus-visible:text-cal focus-visible:underline">
                    {pedido.shipping?.name || pedido.customer?.name || 'Sin nombre'}
                    <span className="sr-only">, pedido {pedido.order_number}</span>
                  </Link>
                </td>
                <td className="max-sm:hidden">{pedido.shipping?.city}</td>
                <td className="whitespace-nowrap">{ESTADOS[pedido.status].tablero}</td>
                <td className="whitespace-nowrap max-lg:hidden lg:text-right">{formatearPrecio(pedido.total)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      {activos.length > FILAS && <p className="relative z-[1] mt-4 text-base sm:text-xl"><Link to={`${base}/pedidos`} className="underline underline-offset-4 hover:text-cal">Hay {activos.length - FILAS} más</Link></p>}
    </div>
  );
}
