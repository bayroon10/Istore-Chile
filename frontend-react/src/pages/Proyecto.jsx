import { useState } from 'react';
import { Link } from 'react-router-dom';
import Footer from '../components/Footer';
import useTituloPagina from '../hooks/useTituloPagina';
import api from '../lib/api';
import { abrirSanti } from '../lib/santi';

// Describe lo que hace el código. Si cambia un recorrido, hay que actualizarlo aquí.
const RECORRIDOS = [
  {
    id: 'santi',
    nombre: 'Le preguntas a Santi',
    pasos: [
      ['Tu navegador', 'Los saludos y los setups con presupuesto se resuelven aquí mismo, sin gastar IA. El setup prueba las combinaciones del catálogo y elige la que mejor aprovecha tu dinero.', 'lib/setups.js'],
      ['Laravel', 'Recibe el resto de las preguntas, revisa la conversación y limita cuántas acepta por minuto.', 'ChatbotController.php'],
      ['Gemini', 'Decide qué herramienta usar: buscar productos, consultar stock o preparar una propuesta. Los datos salen de la base de datos.', 'SantiAgentService.php'],
      ['Respaldo', 'Si Gemini no responde, Santi busca en la copia del catálogo y avisa que esa respuesta es automática.', 'lib/santiLocal.js'],
    ],
  },
  {
    id: 'pago',
    nombre: 'Pagas un pedido',
    pasos: [
      ['Laravel', 'Usa los precios de la base de datos, no los del navegador. Reserva el stock en una transacción y, si aprietas dos veces, crea un solo pedido.', 'OrderService.php'],
      ['Stripe', 'Procesa la tarjeta en modo de prueba. La tienda nunca ve el número.', 'CheckoutPago.jsx'],
      ['Confirmación', 'Stripe avisa que se pagó. Se comprueban la firma, el monto y la moneda antes de marcar el pedido, y cada aviso se procesa una vez.', 'StripeService.php'],
      ['n8n', 'Recibe un aviso firmado, sin datos personales, y escribe el mensaje para el equipo. Es opcional: si falla, la venta sigue igual.', 'AutomatizacionService.php'],
    ],
  },
  {
    id: 'catalogo',
    nombre: 'Abres el catálogo',
    pasos: [
      ['Copia local', 'Los productos se ven al instante, porque una copia del catálogo viaja con el sitio.', 'data/catalogo.json'],
      ['Render', 'El servidor gratuito se duerme sin visitas y puede tardar cerca de un minuto. La página avisa y reintenta sola.', 'AvisoServidor.jsx'],
      ['Neon', 'Cuando responde, los precios y el stock de PostgreSQL reemplazan a la copia.', 'ProductController.php'],
    ],
  },
];

const DECISIONES = [
  ['El catálogo aparecía vacío', 'Las tarjetas empezaban invisibles y la animación terminaba antes de que llegaran los datos. Ahora la animación es solo CSS y ninguna tarjeta puede quedar oculta.'],
  ['Registrarse daba error al primer intento', 'Navegar gastaba el mismo límite de intentos que crear una cuenta. Ahora cada acción tiene su propio límite.'],
  ['El asistente dependía de la IA para todo', 'Lo que se puede calcular con certeza ya no pasa por la IA: es inmediato, gratis y no se equivoca al sumar.'],
];

const TECNOLOGIAS = [
  ['Interfaz', 'React 19, Vite y Tailwind CSS'],
  ['Servidor', 'Laravel 12, Sanctum y PostgreSQL'],
  ['Servicios', 'Stripe, Gemini, Cloudinary y n8n'],
  ['Pruebas', 'Playwright para la interfaz y PHPUnit para el servidor'],
];

const titulo = 'text-3xl font-black tracking-tighter text-white sm:text-4xl';

function Recorridos() {
  const [activo, setActivo] = useState(RECORRIDOS[0]);
  return (
    <section aria-labelledby="recorridos">
      <h2 id="recorridos" className={titulo}>Qué pasa cuando…</h2>
      <div className="mt-6 flex flex-wrap gap-2">
        {RECORRIDOS.map((recorrido) => (
          <button
            key={recorrido.id}
            onClick={() => setActivo(recorrido)}
            aria-pressed={activo === recorrido}
            className={`cursor-pointer rounded-full border px-5 py-3 text-sm font-bold transition-colors ${activo === recorrido ? 'border-urban-blue bg-urban-blue text-white' : 'border-white/15 text-gray-300 hover:border-white/40'}`}
          >
            {recorrido.nombre}
          </button>
        ))}
      </div>
      <ol key={activo.id} className="mt-8 grid gap-4 lg:auto-cols-fr lg:grid-flow-col">
        {activo.pasos.map(([lugar, detalle, archivo], i) => (
          <li key={lugar} data-stagger style={{ '--orden': i }} className="flex flex-col rounded-3xl border border-white/10 bg-[#0d0f14]/80 p-6">
            <span aria-hidden="true" className="text-sm font-black text-blue-400">{i + 1}</span>
            <h3 className="mt-2 text-xl font-black text-white">{lugar}</h3>
            <p className="mt-3 flex-1 leading-relaxed">{detalle}</p>
            <code className="mt-5 break-all text-xs text-cyan-300">{archivo}</code>
          </li>
        ))}
      </ol>
    </section>
  );
}

function MedirServidor() {
  const [medida, setMedida] = useState({ estado: 'listo' });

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

  const texto = {
    listo: 'Pide el catálogo al servidor real y mide cuánto demora desde tu conexión.',
    midiendo: 'Midiendo… Si el servidor estaba dormido, puede tardar cerca de un minuto.',
    medido: `El servidor respondió en ${medida.ms < 1000 ? `${medida.ms} ms` : `${(medida.ms / 1000).toFixed(1).replace('.', ',')} segundos`}.`,
    fallo: 'El servidor todavía no responde. Puede estar despertando; prueba otra vez en un momento.',
  }[medida.estado];

  return (
    <div className="rounded-3xl border border-white/10 bg-white/5 p-6">
      <h3 className="text-xl font-black text-white">Mide el servidor</h3>
      <p role="status" className="mt-2 min-h-12 leading-relaxed">{texto}</p>
      <button onClick={medir} disabled={medida.estado === 'midiendo'} className="mt-4 cursor-pointer rounded-2xl bg-white px-5 py-3 text-sm font-black text-black transition-colors hover:bg-blue-500 hover:text-white disabled:cursor-wait disabled:opacity-60">
        Medir ahora
      </button>
    </div>
  );
}

export default function Proyecto() {
  useTituloPagina('Cómo está hecho');

  return (
    <>
      <article className="mx-auto max-w-6xl space-y-20 px-6 pt-8 text-gray-300 md:pt-14">
        <header>
          <h1 className="max-w-4xl text-5xl font-black leading-[0.95] tracking-tighter text-white sm:text-7xl">Una tienda por fuera. Esto es lo que hay por dentro.</h1>
          <p className="mt-6 max-w-2xl text-lg leading-relaxed">
            iStore es un proyecto personal de demostración: no vende de verdad, pero el carrito, los pedidos, el pago de prueba y el asistente funcionan.
          </p>
          <a href="https://github.com/Bayroon10/Istore-Chile" target="_blank" rel="noreferrer" className="mt-7 inline-block rounded-2xl bg-white px-6 py-4 text-sm font-black text-black transition-colors hover:bg-blue-500 hover:text-white">
            Ver el código en GitHub
          </a>
        </header>

        <Recorridos />

        <section aria-labelledby="pruebalo">
          <h2 id="pruebalo" className={titulo}>Pruébalo tú</h2>
          <div className="mt-6 grid gap-4 md:grid-cols-2">
            <div className="rounded-3xl border border-white/10 bg-white/5 p-6">
              <h3 className="text-xl font-black text-white">Pídele un setup a Santi</h3>
              <p className="mt-2 min-h-12 leading-relaxed">Dile para qué lo usarás y cuánto quieres gastar. Después cambia solo el presupuesto.</p>
              <button onClick={() => abrirSanti('Ármame un setup para streaming con 800 mil')} className="mt-4 cursor-pointer rounded-2xl bg-white px-5 py-3 text-sm font-black text-black transition-colors hover:bg-blue-500 hover:text-white">
                Setup para streaming con 800 mil
              </button>
            </div>
            <MedirServidor />
          </div>
        </section>

        <section aria-labelledby="problemas">
          <h2 id="problemas" className={titulo}>Problemas que hubo que resolver</h2>
          <dl className="mt-6 divide-y divide-white/10 border-y border-white/10">
            {DECISIONES.map(([problema, solucion]) => (
              <div key={problema} className="grid gap-2 py-6 md:grid-cols-[2fr_3fr] md:gap-10">
                <dt className="text-xl font-black leading-snug text-white">{problema}</dt>
                <dd className="leading-relaxed">{solucion}</dd>
              </div>
            ))}
          </dl>
        </section>

        <section aria-labelledby="tecnologias">
          <h2 id="tecnologias" className={titulo}>Con qué está hecho</h2>
          <dl className="mt-6 grid gap-x-10 gap-y-6 sm:grid-cols-2 lg:grid-cols-4">
            {TECNOLOGIAS.map(([parte, lista]) => (
              <div key={parte}>
                <dt className="font-bold text-white">{parte}</dt>
                <dd className="mt-1 leading-relaxed">{lista}</dd>
              </div>
            ))}
          </dl>
          <Link to="/" className="mt-10 inline-block rounded-2xl border border-white/20 px-6 py-4 text-sm font-black text-white transition-colors hover:border-urban-blue hover:bg-urban-blue/20">
            Volver a la tienda
          </Link>
        </section>
      </article>
      <Footer />
    </>
  );
}
