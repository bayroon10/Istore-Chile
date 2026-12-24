import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Panel } from '../../hooks/usePanel';
import servidor, { mirar } from '../../lib/demo/servidor';
import Salidas from '../terminal/Salidas';
import Semana from '../terminal/Semana';

const DE_PRUEBA = { api: servidor, base: '/panel' };

const DETALLES = [
  'El tablero pone primero lo que lleva más tiempo esperando.',
  'Cada pedido avanza de parada en parada, y se puede deshacer.',
  'El stock se cambia en la misma lista y se guarda solo.',
  'Son las mismas páginas que usa quien administra. Solo cambia el servidor: el de prueba vive en la memoria de tu navegador.',
];

/** La entrada al panel de prueba, con dos de sus piezas a la vista. Si ya lo usaste, muestran cómo quedó. */
export default function PuertasAdentro() {
  const [{ pedidos, semana }] = useState(mirar);

  return (
    <section aria-labelledby="adentro" className="sobre-oscuro bg-asfalto text-cal">
      <Panel value={DE_PRUEBA}>
        <div className="mx-auto max-w-[100rem] px-4 pb-10 pt-20 sm:px-6 lg:px-12 lg:pt-28">
          <h2 id="adentro" className="letrero text-[clamp(3.6rem,10vw,9rem)]">Puertas adentro</h2>
          <div className="mt-5 flex flex-wrap items-end justify-between gap-6">
            <p className="max-w-2xl text-xl font-medium leading-relaxed">La tienda también se administra, y puedes probarlo sin cuenta: despacha un pedido, cambia el stock o revisa una opinión. Los pedidos son inventados y nada llega a la tienda.</p>
            <Link to="/panel" className="boton boton-micro min-h-14 px-6 text-lg">Entrar al panel</Link>
          </div>
          <div className="mt-10"><Salidas pedidos={pedidos} nivel={3} /></div>
        </div>
        <div className="grid xl:grid-cols-[7fr_5fr]">
          <Semana dias={semana} nivel={3} />
          <ul className="solera flex flex-col justify-center gap-7 px-4 py-14 text-xl font-semibold leading-snug text-asfalto sm:px-6 lg:px-12 lg:text-2xl">
            {DETALLES.map((detalle) => <li key={detalle}>{detalle}</li>)}
          </ul>
        </div>
      </Panel>
    </section>
  );
}
