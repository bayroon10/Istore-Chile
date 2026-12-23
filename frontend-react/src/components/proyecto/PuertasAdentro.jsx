import Salidas from '../terminal/Salidas';
import Semana from '../terminal/Semana';

const HORA = 3_600_000;
const AHORA = Date.now();

// Pedidos inventados: el panel de verdad pide una cuenta de administración.
const PEDIDOS = [
  ['paid', 'Camila', 'Valdivia', 51, 1803980],
  ['paid', 'Benjamín', 'Iquique', 3, 233970],
  ['processing', 'Antonia', 'Valparaíso', 6, 2153960],
  ['pending', 'Matías', 'Rancagua', 26, 903980],
  ['shipped', 'Sofía', 'Punta Arenas', 74, 353980],
  ['shipped', 'Diego', 'Temuco', 30, 2483970],
].map(([status, name, city, horas, total], id) => ({ id, order_number: `demo-${id}`, status, shipping: { name, city }, total, created_at: new Date(AHORA - horas * HORA) }));

const NOMBRES = ['Dom', 'Lun', 'Mar', 'Mie', 'Jue', 'Vie', 'Sab'];
const DIAS = [903980, 1650000, 0, 2310000, 1203980, 3957940, 2484000].map((ingresos, i) => {
  const dia = new Date(AHORA - (6 - i) * 24 * HORA);
  return { dia: NOMBRES[dia.getDay()], fecha: dia.toLocaleDateString('es-CL', { day: '2-digit', month: '2-digit' }).replace('-', '/'), ingresos };
});

const DETALLES = [
  'El tablero pone primero lo que lleva más tiempo esperando.',
  'La micro de cada día llega más lejos mientras más se vendió.',
  'El stock se cambia en la misma lista y se guarda solo.',
  'Cada pedido avanza de parada en parada, y se puede deshacer.',
];

/** El panel de administración para quien no tiene cuenta: las mismas piezas, con datos inventados. */
export default function PuertasAdentro() {
  return (
    <section aria-labelledby="adentro" className="sobre-oscuro bg-asfalto text-cal">
      <div className="mx-auto max-w-[100rem] px-4 pb-10 pt-20 sm:px-6 lg:px-12 lg:pt-28">
        <h2 id="adentro" className="letrero text-[clamp(3.6rem,10vw,9rem)]">Puertas adentro</h2>
        <p className="mt-5 max-w-2xl text-xl font-medium leading-relaxed">La tienda también se administra. Así se ve el panel por dentro, aquí con pedidos inventados.</p>
        <div inert aria-hidden="true" className="mt-10"><Salidas pedidos={PEDIDOS} /></div>
      </div>
      <div className="grid xl:grid-cols-[7fr_5fr]">
        <div inert aria-hidden="true"><Semana dias={DIAS} /></div>
        <ul className="solera flex flex-col justify-center gap-7 px-4 py-14 text-xl font-semibold leading-snug text-asfalto sm:px-6 lg:px-12 lg:text-2xl">
          {DETALLES.map((detalle) => <li key={detalle}>{detalle}</li>)}
        </ul>
      </div>
    </section>
  );
}
