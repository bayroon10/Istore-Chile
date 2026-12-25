import { ArrowUp } from 'lucide-react';
import { Link } from 'react-router-dom';
import BotonInstalar from './BotonInstalar';
import { desplazar } from '../lib/movimiento';
import { tocarTimbre } from '../lib/sonidos';

const COLUMNAS = [
  ['La cuadra', [['/#catalogo', 'Todos los productos'], ['/favoritos', 'Tus favoritos'], ['/comparar', 'Comparador'], ['/santi', 'Conversar con Santi']]],
  ['Tu cuenta', [['/mi-cuenta', 'Mi cuenta'], ['/privacidad', 'Política de Privacidad']]],
  ['El proyecto', [['/proyecto', 'Cómo está hecho'], ['/panel', 'Probar el panel'], ['/creditos', 'Créditos de imágenes']]],
];

/** Pie de página, dibujado en la parte de atrás de la micro. */
export default function Footer() {
  const volver = () => {
    tocarTimbre();
    window.scrollTo({ top: 0, behavior: desplazar() });
  };

  return (
    <footer className="sobre-oscuro bg-asfalto text-cal">
      <div className="relative h-[108vw] max-h-[52rem] overflow-hidden sm:h-[56.25vw]">
        <div className="trasera">
          <img
            src="/calle/micro-atras-1920.webp"
            srcSet="/calle/micro-atras-1100.webp 1100w, /calle/micro-atras-1920.webp 1920w"
            sizes="(min-width: 640px) 100vw, 192vw"
            alt=""
            loading="lazy"
            className="absolute inset-0 size-full object-cover"
          />
          <div className="absolute left-[31.5%] top-[50.5%] flex h-[17%] w-[37%] flex-col items-center justify-center text-asfalto">
            <p className="letrero text-[4.1cqw]">¿Cómo programo?</p>
            <a href="https://github.com/Bayroon10/Istore-Chile" target="_blank" rel="noreferrer" className="angosta mt-[0.5cqw] rounded-[3px] bg-asfalto px-[1em] py-[0.45em] text-[max(0.85rem,1.35cqw)] text-micro transition-colors hover:bg-azul hover:text-cal">
              Ver código en GitHub
            </a>
          </div>
        </div>
      </div>

      <div className="mx-auto grid max-w-[110rem] gap-10 px-4 py-14 sm:grid-cols-2 sm:px-6 lg:grid-cols-[1.4fr_1fr_1fr_1fr] lg:px-12">
        <div>
          <p className="letrero text-5xl normal-case!">iStore Chile</p>
          <p className="mt-3 max-w-sm font-medium leading-snug text-[#cfc9bb]">Tienda de demostración. Los pagos usan Stripe en modo de prueba y las imágenes son referenciales, hechas con IA.</p>
          <button onClick={volver} className="timbre mt-6">
            <span aria-hidden="true" className="timbre-boton flex items-center justify-center"><ArrowUp className="size-5 text-cal" strokeWidth={3} /></span>
            <span className="text-lg font-extrabold">Volver arriba</span>
          </button>
          <BotonInstalar className="mt-6" />
        </div>
        {COLUMNAS.map(([titulo, enlaces]) => (
          <nav key={titulo} aria-label={titulo}>
            <h2 className="letrero text-2xl text-micro">{titulo}</h2>
            <ul className="mt-3 space-y-1">
              {enlaces.map(([destino, texto]) => (
                <li key={destino}><Link to={destino} className="inline-block py-1.5 font-medium decoration-micro decoration-2 underline-offset-4 hover:underline">{texto}</Link></li>
              ))}
            </ul>
          </nav>
        ))}
      </div>
    </footer>
  );
}
