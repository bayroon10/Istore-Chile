import { useState } from 'react';

// Describe lo que hace el código. Si cambia un recorrido, hay que actualizarlo aquí.
const RECORRIDOS = [
  {
    nombre: 'Le preguntas a Santi',
    color: 'bg-turquesa text-cal -rotate-1',
    pasos: [
      ['Tu navegador', 'Los saludos, las cuentas y los setups con presupuesto se resuelven aquí mismo, sin gastar IA. El setup prueba las combinaciones del catálogo y elige la que mejor aprovecha tu dinero.', 'lib/santi/charla.js'],
      ['Laravel', 'Recibe el resto de las preguntas, revisa el mensaje, la foto y la conversación, y limita cuántas acepta por minuto.', 'ChatbotController.php'],
      ['Gemini', 'Decide qué herramienta usar: buscar productos, ver el stock, revisar tus pedidos o preparar una propuesta. Los precios y el stock salen de la base de datos.', 'SantiAgentService.php'],
      ['Los permisos', 'Los revisa cada herramienta, no la IA. Al preguntar por un pedido no recibe de quién es: el servidor usa la cuenta que está abierta, y así no hay cómo pedir los de otra persona.', 'GetMyOrdersTool.php'],
      ['Tu pantalla', 'La respuesta llega por partes y se lee mientras la IA la escribe, junto a los productos que consultó.', 'lib/santi/conexion.js'],
      ['Respaldo', 'Si la IA no responde, Santi contesta con las fichas de la tienda, su glosario y Wikipedia. Y avisa que lo hizo sin ella.', 'lib/santi/local.js'],
      ['El panel', 'Suma uno al tema de la pregunta, como «audífonos» o «envíos», y muestra lo que piden y no hay. Lo que escribiste no se guarda.', 'Temas.php'],
    ],
  },
  {
    nombre: 'Pagas un pedido',
    color: 'bg-micro text-asfalto rotate-1',
    pasos: [
      ['Tu cuenta', 'No hace falta crear una. Al confirmar, el servidor abre una sin tus datos y le pasa la bolsa, así los permisos son los mismos para todos. Después la puedes guardar con tu correo.', 'ClienteAuthController.php'],
      ['Laravel', 'Usa los precios de la base de datos, no los del navegador. Reserva el stock en una transacción y, si aprietas dos veces, crea un solo pedido. Si pasa una hora sin pago, lo anula y devuelve el stock.', 'OrderService.php'],
      ['Tu bolsa', 'Si algo se agotó o cambió mientras llenabas los datos, vuelves a la bolsa y ahí dice qué pasó y cuántas quedan.', 'CartDrawer.jsx'],
      ['Stripe', 'Procesa la tarjeta en modo de prueba. La tienda nunca ve el número.', 'CheckoutPago.jsx'],
      ['Confirmación', 'El pago se confirma con Stripe, nunca con lo que diga el navegador. Antes de marcar el pedido se comprueban el monto, la moneda y la firma de cada aviso.', 'StripeService.php'],
      ['n8n', 'Recibe un aviso firmado, sin datos personales, y escribe el mensaje para el equipo. Es opcional: si falla, la venta sigue igual.', 'AutomatizacionService.php'],
      ['El recorrido', 'Como aquí nadie despacha, el pedido avanza solo. La etapa se calcula al mirarlo, porque el servidor gratis se duerme, y la página pregunta justo cuando le toca cambiar.', 'SimulatedDelivery.php'],
      ['Tu correo', 'Desde tu cuenta te mandas el detalle. No sale solo, a propósito: en una tienda de prueba muchos se registran con un correo inventado, que rebota o es de otra persona.', 'DetallePedido.php'],
    ],
  },
  {
    nombre: 'Opinas de algo',
    color: 'bg-verde text-cal -rotate-1',
    pasos: [
      ['Tu compra', 'Laravel busca un pedido pagado de tu cuenta con ese producto. Si no lo hay, no se puede opinar, aunque alguien se salte la página y le escriba directo a la API.', 'User.php'],
      ['En revisión', 'Tu opinión nace oculta. Si después la cambias, vuelve a esperar: así nadie consigue que le aprueben un texto y muestra otro.', 'ReviewController.php'],
      ['El panel', 'La tienda la ve tal como quedará en el muro. Si la cambias justo mientras la leen, el servidor rechaza esa aprobación.', 'pages/Opiniones.jsx'],
      ['El promedio', 'Lo saca la base de datos, solo con las publicadas. Santi recibe la nota y nunca el texto, para que nadie esconda órdenes para la IA en una opinión.', 'Product.php'],
    ],
  },
  {
    nombre: 'Olvidas tu contraseña',
    color: 'bg-azul text-cal rotate-1',
    pasos: [
      ['Laravel', 'Contesta lo mismo exista o no esa cuenta, y manda el correo después de responder. Así no la delatan ni el texto ni la demora.', 'ContrasenaController.php'],
      ['Brevo', 'Lleva el correo por su API, porque el plan gratuito de Render bloquea los puertos de correo. Sin una clave configurada, la tienda reconoce que todavía no puede enviarlo.', 'AppServiceProvider.php'],
      ['El enlace', 'Sirve una sola vez y dura una hora. El código va después del #, la parte de una dirección que el navegador no le manda a ningún servidor.', 'RecuperarContrasena.php'],
      ['Tus otros equipos', 'Al cambiar la contraseña se cierran las demás sesiones. Si alguien había entrado con la antigua, queda afuera.', 'PasswordTest.php'],
    ],
  },
  {
    nombre: 'Abres el catálogo',
    color: 'bg-rosado text-cal -rotate-1',
    pasos: [
      ['La página', 'La primera pantalla ya viene escrita en el HTML, así que se ve antes de que llegue el código. Después el código la continúa, sin dibujarla de nuevo.', 'primera-pantalla.jsx'],
      ['Copia local', 'Los productos se ven al instante, porque una copia del catálogo viaja con el sitio.', 'data/catalogo.json'],
      ['Render', 'El servidor gratuito se duerme sin visitas y puede tardar cerca de un minuto. La página avisa y reintenta sola.', 'AvisoServidor.jsx'],
      ['Neon', 'Cuando responde, los precios y el stock de PostgreSQL reemplazan a la copia.', 'ProductController.php'],
    ],
  },
  {
    nombre: 'Te quedas sin internet',
    color: 'bg-cal text-asfalto rotate-1',
    pasos: [
      ['Tu navegador', 'En la primera visita guarda el código de la tienda y las fotos que vas viendo. Con eso abre sin conexión, y también se puede instalar como una app.', 'sw.js'],
      ['Lo que sigue andando', 'El catálogo guardado, el comparador, Santi y el panel de prueba. Arriba dice que estás mirando una copia.', 'AvisoServidor.jsx'],
      ['Lo que no', 'Tu bolsa, tu cuenta y los pagos nunca se guardan: siempre pasan por el servidor.', 'sw.js'],
      ['Cuando vuelve', 'La página se da cuenta sola, pide el catálogo otra vez y cambia la copia por los precios de verdad.', 'useCatalogo.js'],
    ],
  },
];

/** La micro vista desde arriba. Baja por la línea a medida que se recorre la página. */
function Micro() {
  return (
    <svg viewBox="0 0 56 150" className="w-14">
      <defs>
        <linearGradient id="luces" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#fffaf0" stopOpacity="0.5" />
          <stop offset="1" stopColor="#fffaf0" stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d="M12 116 L2 150 H54 L44 116 Z" fill="url(#luces)" />
      <rect x="1" y="97" width="4" height="9" rx="1.5" fill="#15130f" />
      <rect x="51" y="97" width="4" height="9" rx="1.5" fill="#15130f" />
      <rect x="4" y="2" width="48" height="115" rx="8" fill="#ffb800" />
      <rect x="9" y="8" width="38" height="88" rx="4" fill="#fff3d0" />
      <path d="M14 14 V90 M42 14 V90" stroke="#e5cf94" strokeWidth="1.5" />
      <rect x="19" y="20" width="18" height="15" rx="2" fill="#e5cf94" />
      <rect x="19" y="64" width="18" height="15" rx="2" fill="#e5cf94" />
      <path d="M8 101 H48 L45 111 H11 Z" fill="#15130f" />
      <path d="M9 115 h8 M39 115 h8" stroke="#fffaf0" strokeWidth="2.5" strokeLinecap="round" />
    </svg>
  );
}

export default function Recorridos() {
  const [activo, setActivo] = useState(RECORRIDOS[0]);

  return (
    <section aria-labelledby="recorridos" className="asfalto sobre-oscuro">
      <div className="mx-auto grid max-w-[100rem] gap-x-20 gap-y-14 px-4 py-20 sm:px-6 lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)] lg:px-12 lg:py-32">
        <div className="lg:sticky lg:top-[calc(var(--barra)+min(4rem,5vh))] lg:self-start">
          <h2 id="recorridos" className="letrero pintura text-[clamp(3.6rem,min(8.5vw,15vh),8rem)]">Qué pasa cuando…</h2>
          <div className="mt-8 flex flex-col items-start gap-2.5 text-[max(min(7.8vw,1.9rem),min(3.4vw,3rem,5.2vh))]">
            {RECORRIDOS.map((recorrido) => (
              <button
                key={recorrido.nombre}
                onClick={() => setActivo(recorrido)}
                aria-pressed={activo === recorrido}
                className={`recorrido cursor-pointer ${recorrido.color} ${activo === recorrido ? 'translate-x-6' : 'bg-asfalto-3! text-cal!'}`}
              >
                {recorrido.nombre}
              </button>
            ))}
          </div>
        </div>

        <div className="relative">
          <div aria-hidden="true" className="absolute inset-y-0 left-0 z-10 max-sm:origin-top-left max-sm:scale-75">
            <div className="sticky top-[38vh]"><Micro /></div>
          </div>
          <ol key={activo.nombre} className="linea-micro">
            {activo.pasos.map(([lugar, detalle, archivo], i) => (
              <li key={lugar} data-stagger style={{ '--orden': i }}>
                <h3 className="letrero text-5xl text-micro sm:text-6xl">{lugar}</h3>
                <p className="mt-3 max-w-xl text-lg font-medium leading-snug sm:text-xl">{detalle}</p>
                <code className="mt-4 inline-block rounded-[4px] bg-asfalto px-2.5 py-1.5 text-sm font-semibold break-all">{archivo}</code>
              </li>
            ))}
          </ol>
        </div>
      </div>
    </section>
  );
}
