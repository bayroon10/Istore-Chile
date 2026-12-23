/** Escena del paradero: Santi espera a la derecha y el contenido va en un afiche pegado en el muro. */
export default function Paradero({ children }) {
  return (
    <section className="pared relative isolate flex flex-col overflow-hidden [--muro:#5d9a92] md:min-h-[calc(100svh-var(--barra))] md:justify-center">
      <img
        src="/calle/paradero-1920.webp"
        srcSet="/calle/paradero-1100.webp 1100w, /calle/paradero-1920.webp 1920w"
        sizes="(min-width: 768px) 100vw, 200vw"
        alt="Santi, un quiltro café y blanco, esperando la micro en un paradero amarillo"
        className="w-full object-cover max-md:order-last max-md:-mt-10 max-md:h-[24rem] max-md:mask-[linear-gradient(to_bottom,transparent,#000_30%)] max-md:object-[68%_100%] md:absolute md:inset-0 md:-z-10 md:h-full md:object-[100%_60%]"
      />
      <div className="relative px-3 pb-6 pt-8 sm:px-6 md:w-1/2 md:py-12 lg:px-14 xl:px-24">
        <div className="afiche max-w-[30rem]"><div className="px-6 pb-8 pt-7 sm:px-9 sm:pb-10 sm:pt-9">{children}</div></div>
      </div>
    </section>
  );
}
