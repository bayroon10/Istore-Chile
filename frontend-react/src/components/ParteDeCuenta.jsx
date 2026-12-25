/** Una parte de «Mi cuenta»: a un lado dice para qué sirve y al otro va su formulario. */
export default function ParteDeCuenta({ id, titulo, texto, children }) {
  return (
    <section aria-labelledby={id} className="mx-auto grid max-w-4xl scroll-mt-6 gap-x-12 gap-y-6 px-3 pb-16 sm:px-6 md:grid-cols-2 lg:pb-24">
      <div>
        <h2 id={id} className="letrero text-5xl sm:text-6xl">{titulo}</h2>
        <p className="mt-3 text-xl font-medium leading-snug">{texto}</p>
      </div>
      {children}
    </section>
  );
}
