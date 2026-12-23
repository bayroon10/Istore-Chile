/** Título pintado sobre el asfalto, con un texto opcional al lado. `bajo` ocupa menos alto, para las páginas de trabajo. */
export default function Encabezado({ titulo, bajo = false, children }) {
  return (
    <header className="asfalto sobre-oscuro">
      <div className={`mx-auto flex max-w-[110rem] flex-wrap justify-between gap-x-12 gap-y-5 px-4 sm:px-6 lg:px-12 ${bajo ? 'items-center py-7 lg:py-9' : 'items-end pb-9 pt-14 lg:pb-14 lg:pt-20'}`}>
        <h1 className={`letrero pintura max-w-full break-words ${bajo ? 'text-[clamp(3.25rem,6vw,5.5rem)]' : 'text-[clamp(3.4rem,10.5vw,9rem)]'}`}>{titulo}</h1>
        {children && <div className={`max-w-lg text-lg font-medium leading-snug ${bajo ? '' : 'pb-2'}`}>{children}</div>}
      </div>
    </header>
  );
}
