import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useCart } from '../../hooks/useCart';
import api from '../../lib/api';
import { avisar } from '../../lib/aviso';
import { abrirSanti } from '../../lib/santi';
import { pausarIA } from '../../lib/santi/charla';

function Prueba({ titulo, children, boton, alProbar, ocupado = false }) {
  return (
    <li className="grid items-center gap-x-12 gap-y-4 border-t-[3px] border-asfalto py-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_22rem]">
      <h3 className="letrero text-5xl sm:text-6xl">{titulo}</h3>
      <div className="max-w-xl text-lg font-medium leading-snug sm:text-xl">{children}</div>
      <button onClick={alProbar} disabled={ocupado} className="boton boton-negro min-h-14 px-6 text-lg lg:justify-self-end">{boton}</button>
    </li>
  );
}

/** Cosas que se pueden comprobar sin leer el código. */
export default function Pruebalo() {
  const navegar = useNavigate();
  const { totalItems, addItem } = useCart();
  const [comprando, setComprando] = useState(false);
  const [medida, setMedida] = useState({ estado: 'listo' });

  // Con la bolsa vacía le pone lo más barato que quede, y abre el pago.
  const comprar = async () => {
    setComprando(true);
    try {
      if (totalItems === 0) {
        const { data } = await api.get('/products?sort=price_asc');
        const { success, error } = await addItem(data.find(({ stock }) => stock > 0));
        if (!success) throw new Error(error);
      }
      navegar('/tienda?checkout=true');
    } catch (error) {
      avisar({ title: 'No se pudo empezar la compra', text: error.message, icon: 'error' });
      setComprando(false);
    }
  };

  const medir = async () => {
    setMedida({ estado: 'midiendo' });
    const inicio = performance.now();
    try {
      await api.get('/products');
      setMedida({ estado: 'medido', ms: Math.round(performance.now() - inicio) });
    } catch {
      setMedida({ estado: 'fallo' });
    }
  };

  const tablero = {
    midiendo: 'Midiendo… Si estaba dormido, puede tardar cerca de un minuto.',
    medido: `El servidor respondió en ${medida.ms < 1000 ? `${medida.ms} ms` : `${(medida.ms / 1000).toFixed(1).replace('.', ',')} segundos`}`,
    fallo: 'Todavía no responde. Prueba otra vez en un momento.',
  }[medida.estado];

  return (
    <section aria-labelledby="pruebalo" className="solera">
      <div className="mx-auto max-w-[100rem] px-4 py-20 sm:px-6 lg:px-12 lg:py-28">
        <h2 id="pruebalo" className="letrero text-[clamp(4rem,13vw,12rem)]">Pruébalo tú</h2>
        <ul className="mt-10 lg:mt-14">
          <Prueba titulo="Haz una compra" boton={comprando ? 'Un momento…' : 'Ir a pagar algo'} alProbar={comprar} ocupado={comprando}>
            <p>No necesitas cuenta. Un botón llena tus datos con otros inventados, la tarjeta es de prueba y no se cobra nada. Después mira cómo avanza el pedido, o cancélalo antes de que lo preparen.</p>
          </Prueba>
          <Prueba titulo="Pide un setup" boton="Setup para streaming con 800 mil" alProbar={() => abrirSanti('Ármame un setup para streaming con 800 mil')}>
            <p>Dile para qué lo usarás y cuánto quieres gastar. Después cambia solo el presupuesto.</p>
          </Prueba>
          <Prueba titulo="Apaga la IA" boton="Apagarla y preguntar" alProbar={() => { pausarIA(); abrirSanti('¿Qué cambia entre RAM y SSD?'); }}>
            <p>Se cae a propósito durante un minuto. Santi te responde igual, con lo que sabe por su cuenta.</p>
          </Prueba>
          <Prueba titulo="Mide el servidor" boton="Medir ahora" alProbar={medir} ocupado={medida.estado === 'midiendo'}>
            <p>Pide el catálogo al servidor real y toma el tiempo desde tu conexión.</p>
            <p role="status" className={tablero ? 'tablero mt-3 ml-0! text-base' : ''}>{tablero}</p>
          </Prueba>
        </ul>
      </div>
    </section>
  );
}
