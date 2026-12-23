import useTituloPagina from '../hooks/useTituloPagina';

/** Pantalla para lo que no se encontró: la micro ya se fue y Santi la mira desde la vereda. */
export default function SeFue({ titulo, texto, children }) {
  useTituloPagina(titulo);
  return (
    <section className="sobre-oscuro relative isolate flex min-h-[calc(100svh-var(--barra))] flex-col justify-end overflow-hidden bg-[#2b2926] text-cal">
      <img
        src="/calle/se-fue-1920.webp"
        srcSet="/calle/se-fue-1100.webp 1100w, /calle/se-fue-1920.webp 1920w"
        sizes="(min-width: 768px) 100vw, 200vw"
        alt=""
        fetchPriority="high"
        className="absolute inset-x-0 top-0 -z-10 size-full object-cover object-[38%_30%] max-md:h-[68%]"
      />
      <div aria-hidden="true" className="absolute inset-x-0 bottom-0 -z-10 h-[62%] bg-linear-to-t from-[#2b2926] from-62% to-transparent md:from-5%" />
      <div className="px-4 pb-10 sm:px-6 md:ml-[41%] md:max-w-[52rem] md:pb-14 md:pr-12">
        <h1 className="letrero text-[clamp(3.1rem,6.4vw,6.75rem)]">{titulo}</h1>
        <p className="mt-4 max-w-xl text-lg font-medium leading-snug sm:text-xl">{texto}</p>
        <div className="mt-6 flex flex-wrap gap-3">{children}</div>
      </div>
    </section>
  );
}
