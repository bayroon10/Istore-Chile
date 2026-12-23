/** Escena del paradero: el contenido va en un afiche pegado en el muro y Santi espera al lado, o abajo si no hay ancho. */
export default function Paradero({ children }) {
  return (
    <section className="pared relative isolate flex min-h-[calc(100svh-var(--barra))] flex-col overflow-hidden [--muro:#5d9a92] ancha:justify-center">
      <img
        src="/calle/paradero-1920.webp"
        srcSet="/calle/paradero-1100.webp 1100w, /calle/paradero-1920.webp 1920w"
        sizes="max(100vw, 178vh)"
        alt="Santi, un quiltro café y blanco, esperando la micro en un paradero amarillo"
        className="order-last -mt-10 min-h-[24rem] w-full flex-1 basis-0 object-cover object-[68%_100%] mask-[linear-gradient(to_bottom,transparent,#000_30%)] ancha:absolute ancha:inset-0 ancha:-z-10 ancha:mt-0 ancha:h-full ancha:object-[100%_60%] ancha:mask-none"
      />
      <div className="relative px-3 pb-6 pt-8 sm:px-6 sm:pt-12 ancha:w-1/2 ancha:py-12 ancha:pl-14 xl:ancha:pl-24">
        <div className="afiche max-w-[30rem]"><div className="px-6 pb-8 pt-7 sm:px-9 sm:pb-10 sm:pt-9">{children}</div></div>
      </div>
    </section>
  );
}
