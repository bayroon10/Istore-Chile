import { ArrowRight } from 'lucide-react';
import { Link } from 'react-router-dom';

const PARADAS = [
  ['React 19', 'La vitrina. La micro se dibuja con WebGL y se mueve con GSAP.'],
  ['Laravel 12', 'La API de catálogo, bolsa, cuentas y pedidos.'],
  ['PostgreSQL', 'Cada compra descuenta el stock dentro de una transacción.'],
  ['Gemini', 'Santi decide qué herramienta usar: buscar, ver stock o preparar un pedido.'],
  ['Stripe', 'Pago de prueba que se puede reintentar sin duplicar el pedido.'],
  ['n8n', 'Avisa por fuera cuando un pedido queda pagado.'],
];

/** Resumen de las tecnologías, con enlaces a la explicación y al panel de prueba. */
export default function PorDentro() {
  return (
    <section aria-labelledby="titulo-dentro" className="asfalto sobre-oscuro overflow-hidden px-4 py-16 sm:px-6 lg:px-12 lg:py-24">
      <div className="mx-auto max-w-[100rem]">
        <div className="flex flex-wrap items-end justify-between gap-6">
          <h2 id="titulo-dentro" className="letrero pintura max-w-4xl text-[clamp(3.6rem,12vw,9rem)]">Así funciona por dentro</h2>
          <div className="flex flex-wrap gap-3">
            <Link to="/proyecto" className="boton boton-micro min-h-14 px-6 text-lg">Ver cómo se hizo <ArrowRight aria-hidden="true" className="size-5" /></Link>
            <Link to="/panel" className="boton boton-linea min-h-14 px-6 text-lg">Probar el panel</Link>
          </div>
        </div>

        <ol className="recorrido-tecnico mt-12 lg:mt-20">
          {PARADAS.map(([nombre, texto]) => (
            <li key={nombre}>
              <h3 className="letrero text-3xl text-micro sm:text-4xl">{nombre}</h3>
              <p className="mt-2 max-w-xs text-base font-medium leading-snug">{texto}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
