import { Link } from 'react-router-dom';
import Footer from '../components/Footer';
import useTituloPagina from '../hooks/useTituloPagina';

function Seccion({ titulo, children }) {
  return (
    <section className="space-y-4">
      <h2 className="text-2xl font-black tracking-tight text-white">{titulo}</h2>
      {children}
    </section>
  );
}

/** Lista de pares [término, explicación]. */
function Lista({ filas }) {
  return (
    <dl className="glass-dark rounded-3xl divide-y divide-white/5 px-6">
      {filas.map(([termino, explicacion]) => (
        <div key={termino} className="py-5 sm:grid sm:grid-cols-[11rem_1fr] sm:gap-6">
          <dt className="font-bold text-white mb-1 sm:mb-0 break-words">{termino}</dt>
          <dd>{explicacion}</dd>
        </div>
      ))}
    </dl>
  );
}

// Describe lo que hace el código. Si cambian los datos, cookies o servicios, hay que actualizarla.
const DATOS = [
  ['Tu cuenta', 'Si te registras, guardamos tu nombre, tu correo y un hash de tu contraseña, que no permite leer la original.'],
  ['Tu bolsa', 'Guardamos los productos y las cantidades. Sin cuenta, la bolsa se asocia a un código al azar creado en tu navegador; al iniciar sesión, pasa a tu cuenta.'],
  ['Tus pedidos', 'Al hacer un pedido, guardamos el nombre, teléfono, dirección, ciudad y región de envío, junto con los productos, los montos y el número de pago de Stripe.'],
  ['Tu sesión', 'El registro de sesión del servidor puede incluir tu dirección IP y el navegador que usas.'],
  ['El chat', 'La conversación con Santi no se guarda en la base de datos de la tienda y desaparece al recargar la página.'],
];

const NAVEGADOR = [
  ['Cookies de sesión', 'Una mantiene la sesión con el servidor y otra (XSRF-TOKEN) evita que otro sitio envíe formularios en tu nombre.'],
  ['Cookie token_istore', 'Se crea al iniciar sesión o registrarte para reconocer tu cuenta. Dura hasta 7 días o hasta que cierras la sesión.'],
  ['Almacenamiento local', 'Guarda el código al azar de tu bolsa (istore_session_id), tus favoritos (istore_favoritos), los productos que comparas (istore_comparar) y, si inicias sesión, una clave de acceso a tu cuenta (token_istore).'],
];

const SERVICIOS = [
  ['Stripe', 'Procesa los pagos de prueba. Se carga solo al abrir el pago y puede usar sus propias cookies. Recibe los datos de la tarjeta directamente, además de tu nombre, tu correo, el monto y el número de pedido. La tienda no ve ni guarda el número de la tarjeta.'],
  ['Google Gemini', 'Genera las respuestas del chat. Recibe el mensaje que escribes, los mensajes anteriores de la misma conversación y los datos del catálogo que necesita para responder. La tienda no le agrega tu nombre ni tu correo, así que evita escribirlos en el chat.'],
  ['Conversación por voz', 'Si usas el micrófono del chat, tu navegador convierte tu voz en texto y puede leer en voz alta las respuestas. Según el navegador, el audio y los textos leídos pueden enviarse a su proveedor, como Google en Chrome. La tienda no recibe el audio: solo el texto, al enviarlo o, si estás conversando con «Hablar», apenas terminas la frase.'],
  ['Google Fonts', 'Entrega las tipografías. Tu navegador las pide directamente a Google, que por eso recibe tu dirección IP.'],
  ['Cloudinary', 'Aloja las fotos que se suben para los productos. Al mostrar una, tu navegador la pide directamente a Cloudinary, que recibe tu dirección IP.'],
  ['Vercel, Render y Neon', 'Vercel publica el sitio, Render ejecuta el servidor y Neon aloja la base de datos. La información de la tienda pasa por ellos.'],
];

export default function Privacidad() {
  useTituloPagina('Política de Privacidad');

  return (
    <>
      <article className="max-w-3xl mx-auto px-6 pt-8 md:pt-14 space-y-14 text-gray-300 leading-relaxed">
        <header className="space-y-6">
          <h1 className="text-4xl md:text-6xl font-black tracking-tighter text-white leading-none">Política de Privacidad</h1>
          <p className="text-sm text-gray-400">Última actualización: 23 de diciembre de 2026</p>
          <div className="rounded-3xl border border-urban-blue/40 bg-urban-blue/10 p-6 space-y-2">
            <p className="font-black text-white">Esta es una tienda de demostración</p>
            <p>
              iStore Chile es un proyecto de portafolio. No vende ni despacha productos, y los pagos usan Stripe en modo
              de prueba: no se cobra dinero real. Para probarla, usa datos inventados y no ingreses una tarjeta verdadera.
            </p>
          </div>
        </header>

        <Seccion titulo="Qué datos guarda la tienda">
          <Lista filas={DATOS} />
          <p>El código de la tienda no incluye publicidad ni herramientas para medir tus visitas.</p>
        </Seccion>

        <Seccion titulo="Qué queda en tu navegador">
          <Lista filas={NAVEGADOR} />
          <p>Puedes borrar todo esto desde la configuración de tu navegador. Si lo haces, se cerrará tu sesión y, si no tienes cuenta, perderás tu bolsa y tus favoritos.</p>
        </Seccion>

        <Seccion titulo="Qué servicios externos participan">
          <Lista filas={SERVICIOS} />
        </Seccion>

        <Seccion titulo="Cuánto tiempo se guardan los datos">
          <p>
            La tienda no borra automáticamente las cuentas, las bolsas ni los pedidos, y todavía no tiene una opción para
            eliminar tu cuenta desde el sitio. Por eso te recomendamos usar datos inventados.
          </p>
        </Seccion>

        <Link to="/" className="inline-block text-sm font-bold text-gray-400 hover:text-white transition-colors">
          ← Volver a la tienda
        </Link>
      </article>
      <Footer />
    </>
  );
}
