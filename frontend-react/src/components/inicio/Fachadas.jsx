import { ArrowUpRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import { filtrarCopia } from '../../lib/catalogo';
import { formatearPrecio } from '../../lib/formato';

const CASAS = [
  ['laptops', 'laptops', 'Para la U, la oficina o renderizar.', 'lg:object-[86%_70%]'],
  ['componentes', 'componentes', 'Arma tu PC o dale otra vida.', 'lg:object-[66%_70%]'],
  ['perifericos', 'periféricos', 'Lo que tocas todo el día.', 'lg:object-[40%_70%]'],
  ['audio', 'audio', 'Para escuchar y para que te escuchen.', ''],
];

/** Las cuatro categorías como casas de un barrio. En pantallas grandes, la que apuntas se abre. */
export default function Fachadas() {
  return (
    <section aria-label="Categorías" className="fachadas sobre-oscuro bg-asfalto">
      {CASAS.map(([slug, nombre, texto, encuadre]) => {
        const precios = filtrarCopia({ categoria: slug }).map((p) => p.price);
        return (
          <Link key={slug} to={`/?categoria=${slug}#catalogo`} className="group relative block aspect-[3/4] overflow-hidden lg:aspect-auto">
            <img
              src={`/calle/casa-${slug}-1000.webp`}
              srcSet={`/calle/casa-${slug}-600.webp 600w, /calle/casa-${slug}-1000.webp 1000w`}
              sizes="(min-width: 1024px) 45vw, 50vw"
              alt=""
              loading="lazy"
              className={`absolute inset-0 size-full object-cover object-[50%_70%] transition-[scale] duration-700 ease-frenada group-hover:scale-[1.03] ${encuadre}`}
            />
            <span aria-hidden="true" className="calzada"><span className="pintura">Solo {nombre}</span></span>
            <span className="absolute left-3 top-3 max-w-[85%] bg-cal px-2.5 py-1.5 text-asfalto transition-colors group-hover:bg-micro group-focus-visible:bg-micro sm:left-5 sm:top-5 sm:px-4 sm:py-3">
              <span className="flex items-center gap-1 whitespace-nowrap text-[0.8125rem] font-extrabold sm:text-lg">
                <span className="sr-only">Ver {nombre}.</span>
                Desde {formatearPrecio(Math.min(...precios))} <ArrowUpRight aria-hidden="true" className="size-4 shrink-0 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5 sm:size-5" />
              </span>
              <span className="hidden text-sm font-medium leading-snug sm:block">{texto}</span>
            </span>
          </Link>
        );
      })}
    </section>
  );
}
