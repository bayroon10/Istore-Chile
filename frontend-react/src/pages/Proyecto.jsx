import { useEffect } from 'react';
import Footer from '../components/Footer';
import PruebaDeSanti from '../components/proyecto/PruebaDeSanti';
import Pruebalo from '../components/proyecto/Pruebalo';
import PuertasAdentro from '../components/proyecto/PuertasAdentro';
import Radiografia from '../components/proyecto/Radiografia';
import Recorridos from '../components/proyecto/Recorridos';
import useTituloPagina from '../hooks/useTituloPagina';

const HOYOS = [
  ['El catálogo aparecía vacío', 'Las tarjetas empezaban invisibles y la animación terminaba antes de que llegaran los datos. Ahora la animación es solo CSS y ningún producto puede quedar oculto.'],
  ['Dos compras a la vez, y una fallaba', 'El número del pedido se sacaba contando los del día, así que dos compras al mismo tiempo sacaban el mismo. De doce a la vez pasaban una o dos. Ahora lo pone la base de datos, que nunca lo repite, y pasan las doce.'],
  ['En el celular partía en blanco', 'Había que esperar todo el código para ver algo: 3,7 segundos en un celular lento simulado. Ahora la primera pantalla viene escrita en el HTML y aparece en 1,3.'],
  ['Santi se quedaba callado', 'El servidor esperaba la respuesta completa de la IA antes de contestar. Ahora la reenvía por partes, y se lee mientras se escribe.'],
  ['Santi no sabía quién eras', 'El chat se atendía sin mirar la sesión, y le pedía entrar a quien ya había entrado. Ahora reconoce tu cuenta, y por eso puede decirte en qué va un pedido.'],
  ['El stock no volvía', 'Un pedido sin pagar se quedaba con sus unidades para siempre. Ahora se anula después de una hora: primero el cobro en Stripe, para que nadie pague algo que ya no se le guarda, y después las unidades vuelven a la tienda.'],
  ['Todo dependía de la IA', 'Lo que se puede calcular con certeza ya no pasa por ella: es inmediato, gratis y no se equivoca al sumar.'],
];

const PIEZAS = [
  ['Interfaz', ['React 19', 'Vite', 'Tailwind CSS 4', 'WebGL 2', 'GSAP']],
  ['Servidor', ['Laravel 12', 'Sanctum', 'PostgreSQL', 'Docker']],
  ['Servicios', ['Gemini', 'Stripe', 'Cloudinary', 'Brevo', 'n8n']],
  ['Pruebas', ['Playwright', 'PHPUnit']],
  ['Publicación', ['Vercel', 'Render', 'Neon']],
];

/** Cómo está hecha la tienda, para quien la visita como proyecto. */
export default function Proyecto() {
  useTituloPagina('Cómo está hecho');

  // Con un enlace como /proyecto#prueba, la página se dibuja después de que el navegador buscó esa parte.
  useEffect(() => { document.getElementById(window.location.hash.slice(1))?.scrollIntoView(); }, []);

  return (
    <>
      <article>
        <Radiografia />

        <div className="bg-asfalto text-cal sobre-oscuro">
          <div className="mx-auto grid max-w-[100rem] gap-x-20 gap-y-10 px-4 py-14 sm:px-6 lg:grid-cols-[minmax(0,6fr)_minmax(0,5fr)] lg:px-12 lg:py-20">
            <div>
              <p className="max-w-3xl text-2xl font-semibold leading-snug sm:text-3xl">
                iStore es un proyecto personal de demostración. No vende de verdad, pero la bolsa, los pedidos, el pago de prueba y el asistente funcionan.
              </p>
              <a href="https://github.com/Bayroon10/Istore-Chile" target="_blank" rel="noreferrer" className="boton boton-micro mt-8 min-h-14 px-6 text-lg">Ver el código en GitHub</a>
            </div>
            <p className="max-w-xl text-lg font-medium leading-relaxed text-[#cfc9bb] lg:justify-self-end">
              Mueve la línea de arriba: al otro lado, la micro está escrita con el código que la mueve. La portada es una sola foto con un mapa que guarda qué tan lejos está cada punto. Un programa de WebGL lo recorre para mover la cámara: por eso puedes subirte sin que haya un video ni un modelo 3D.
            </p>
          </div>
        </div>

        <Recorridos />
        <Pruebalo />
        <PruebaDeSanti />
        <PuertasAdentro />

        <section aria-labelledby="hoyos" className="mx-auto max-w-[100rem] px-4 py-20 sm:px-6 lg:px-12 lg:py-28">
          <h2 id="hoyos" className="letrero text-[clamp(3.6rem,10vw,9rem)]">Hoyos en el camino</h2>
          <dl className="mt-10 lg:mt-14">
            {HOYOS.map(([problema, solucion]) => (
              <div key={problema} className="grid gap-x-16 gap-y-3 border-t-[3px] border-asfalto py-8 lg:grid-cols-2">
                <dt className="letrero text-4xl sm:text-5xl">{problema}</dt>
                <dd className="max-w-2xl text-lg font-medium leading-relaxed sm:text-xl">{solucion}</dd>
              </div>
            ))}
          </dl>
        </section>

        <section aria-labelledby="piezas" className="pared-alta sobre-oscuro overflow-hidden text-cal [--muro:#1c4e9a]">
          <div className="mx-auto max-w-[100rem] px-4 py-20 sm:px-6 lg:px-12 lg:py-28">
            <h2 id="piezas" className="text-2xl font-bold">Las piezas</h2>
            <dl className="mt-8 space-y-7">
              {PIEZAS.map(([parte, nombres]) => (
                <div key={parte} className="grid gap-x-10 gap-y-1 lg:grid-cols-[9rem_minmax(0,1fr)] lg:items-baseline">
                  <dt className="font-bold text-micro">{parte}</dt>
                  <dd><ul className="letrero flex flex-wrap gap-x-[0.45em] gap-y-1 text-[clamp(2.6rem,7vw,6.5rem)] normal-case!">{nombres.map((nombre) => <li key={nombre}>{nombre}</li>)}</ul></dd>
                </div>
              ))}
            </dl>
          </div>
        </section>
      </article>
      <Footer />
    </>
  );
}
