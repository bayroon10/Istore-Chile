import Encabezado from '../components/Encabezado';
import Footer from '../components/Footer';
import useTituloPagina from '../hooks/useTituloPagina';

// Describe lo que hace el código. Si cambian los datos, cookies o servicios, hay que actualizarla.
const DATOS = [
  ['Tu cuenta', 'Puedes comprar sin registrarte: al confirmar el pedido abrimos una cuenta sin tu nombre ni tu correo, que solo se ve en ese navegador mientras dure la sesión. Si te registras o la guardas, anotamos tu nombre, tu correo y un hash de tu contraseña, que no permite leer la original. Si pides recuperarla, guardamos también un hash del código que va en el enlace. El enlace deja de servir al usarlo o después de una hora.'],
  ['Tu bolsa', 'Guardamos los productos y las cantidades. Sin cuenta, la bolsa se asocia a un código al azar creado en tu navegador; al iniciar sesión, pasa a tu cuenta.'],
  ['Tus pedidos', 'Al hacer un pedido, guardamos el nombre, teléfono, dirección, ciudad y región de envío, junto con los productos, los montos y el número de pago de Stripe.'],
  ['Tus opiniones', 'Si opinas de un producto que compraste, guardamos tu nota, lo que escribiste, la fecha y el pedido que la respalda. Cuando la tienda la aprueba, cualquiera puede leerla con tu primer nombre. La puedes cambiar o borrar en la página del producto.'],
  ['Tu sesión', 'El registro de sesión del servidor puede incluir tu dirección IP y el navegador que usas.'],
  ['El chat', 'La base de datos de la tienda no guarda tus conversaciones con Santi ni las fotos que le muestras. Quedan en tu navegador. Solo contamos cuántas veces al día se pregunta por cada tema de una lista fija, como «audífonos» o «envíos», sin lo que escribiste ni quién eres.'],
];

const NAVEGADOR = [
  ['Cookies de sesión', 'Una reconoce tu cuenta y la otra (XSRF-TOKEN) evita que otro sitio envíe formularios en tu nombre. Se crean al registrarte, al entrar, al recuperar tu contraseña o al confirmar un pedido sin cuenta, no al mirar la tienda, y duran un día desde tu última visita.'],
  ['Conversaciones con Santi', 'Se guardan las últimas 30 en el almacenamiento local (istore_santi), con una versión reducida de las fotos que enviaste. Se borran al cerrar la sesión. También las puedes borrar de a una, o todas juntas, en la página de Santi.'],
  ['La tienda misma', 'Tu navegador deja guardado el código de la tienda y las fotos que ya viste (istore-codigo e istore-fotos), para poder abrirla sin internet. Ahí no hay nada tuyo: tu cuenta, tu bolsa y tus pedidos se piden siempre al servidor.'],
  ['Almacenamiento local', 'También guarda el código al azar de tu bolsa (istore_session_id), tus favoritos (istore_favoritos) y los productos que comparas (istore_comparar).'],
];

const SERVICIOS = [
  ['Stripe', 'Procesa los pagos de prueba. Se carga solo al abrir el pago y puede usar sus propias cookies. Recibe los datos de la tarjeta directamente, además de tu nombre, tu correo, el monto y el número de pedido. La tienda no ve ni guarda el número de la tarjeta.'],
  ['Google Gemini', 'Genera las respuestas del chat. Recibe el mensaje que escribes, la foto que adjuntas, los mensajes anteriores de la misma conversación, el producto que estás viendo y los datos del catálogo que necesita para responder. Si iniciaste sesión y preguntas por tus pedidos, recibe también el número, los productos, el total y la etapa de los tres últimos. La tienda no le agrega tu nombre, tu correo ni tu dirección, así que evita escribirlos o mostrarlos en una foto.'],
  ['Wikipedia', 'Cuando la IA no está disponible, Santi puede buscar ahí una pregunta de cultura general. Tu navegador le envía las palabras de la búsqueda y, por eso, también tu dirección IP.'],
  ['Conversación por voz', 'Si usas el micrófono del chat, tu navegador convierte tu voz en texto y puede leer en voz alta las respuestas. Según el navegador, el audio y los textos leídos pueden enviarse a su proveedor, como Google en Chrome. La tienda no recibe el audio: solo el texto, al enviarlo o, si estás conversando con «Hablar», apenas terminas la frase.'],
  ['Brevo', 'Cuando la tienda tiene activado el envío de correos, manda los que tú pides, para recuperar tu contraseña o llevarte el detalle de un pedido, y el que avisa que tu contraseña cambió. Recibe tu correo y el mensaje, que incluye tu nombre y, según el caso, el enlace o lo que compraste. Por defecto, también registra si abres el correo o tocas sus enlaces.'],
  ['Cloudinary', 'Aloja las fotos que se suben para los productos. Al mostrar una, tu navegador la pide directamente a Cloudinary, que recibe tu dirección IP.'],
  ['Vercel, Render y Neon', 'Vercel publica el sitio, Render ejecuta el servidor y Neon aloja la base de datos. La información de la tienda pasa por ellos.'],
];

function Seccion({ titulo, filas, children }) {
  return (
    <section className="grid gap-x-16 gap-y-5 border-t-[3px] border-asfalto py-10 lg:grid-cols-[20rem_minmax(0,1fr)] lg:py-14">
      <h2 className="letrero text-4xl sm:text-5xl">{titulo}</h2>
      <div className="max-w-3xl space-y-6 text-lg font-medium leading-relaxed">
        {filas && (
          <dl className="space-y-6">
            {filas.map(([termino, explicacion]) => (
              <div key={termino}>
                <dt className="font-extrabold break-words">{termino}</dt>
                <dd className="mt-0.5">{explicacion}</dd>
              </div>
            ))}
          </dl>
        )}
        {children}
      </div>
    </section>
  );
}

export default function Privacidad() {
  useTituloPagina('Política de Privacidad');

  return (
    <>
      <article>
        <Encabezado titulo="Política de Privacidad">Última actualización: 29 de diciembre de 2026</Encabezado>

        <div className="solera">
          <div className="mx-auto grid max-w-[110rem] gap-x-16 gap-y-3 px-4 py-10 sm:px-6 lg:grid-cols-[20rem_minmax(0,1fr)] lg:px-12">
            <p className="letrero text-4xl">Esta es una tienda de demostración</p>
            <p className="max-w-3xl text-lg font-semibold leading-relaxed">
              iStore Chile es un proyecto de portafolio. No vende ni despacha productos, y los pagos usan Stripe en modo
              de prueba: no se cobra dinero real. Para probarla, usa datos inventados y no ingreses una tarjeta verdadera.
            </p>
          </div>
        </div>

        <div className="mx-auto max-w-[110rem] px-4 pt-14 sm:px-6 lg:px-12 lg:pt-20">
          <Seccion titulo="Qué datos guarda la tienda" filas={DATOS}>
            <p>El código de la tienda no incluye publicidad ni herramientas para medir tus visitas.</p>
          </Seccion>
          <Seccion titulo="Qué queda en tu navegador" filas={NAVEGADOR}>
            <p>Puedes borrar todo esto desde la configuración de tu navegador. Si lo haces, se cerrará tu sesión y perderás tus favoritos, tus conversaciones y, si no tienes cuenta, tu bolsa.</p>
          </Seccion>
          <Seccion titulo="Qué servicios externos participan" filas={SERVICIOS} />
          <Seccion titulo="Cuánto tiempo se guardan los datos">
            <p>
              La tienda no borra automáticamente las cuentas, las bolsas, los pedidos ni las opiniones, y todavía no tiene una
              opción para eliminar tu cuenta desde el sitio. Por eso te recomendamos usar datos inventados.
            </p>
          </Seccion>
        </div>
      </article>
      <Footer />
    </>
  );
}
