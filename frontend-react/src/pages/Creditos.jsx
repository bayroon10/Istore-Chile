import { Link } from 'react-router-dom';
import Encabezado from '../components/Encabezado';
import Footer from '../components/Footer';
import fotos from '../data/fotos.json' with { type: 'json' };
import useTituloPagina from '../hooks/useTituloPagina';

const enlace = 'font-bold underline decoration-micro decoration-[3px] underline-offset-4 hover:decoration-asfalto';

export default function Creditos() {
  useTituloPagina('Créditos de imágenes');

  return (
    <>
      <Encabezado titulo="Créditos de imágenes" />
      <div className="mx-auto grid max-w-[110rem] gap-x-20 gap-y-8 px-4 py-14 text-lg font-medium leading-relaxed sm:px-6 lg:grid-cols-2 lg:px-12 lg:py-20">
        <p>
          Las fotos de los productos, la micro, las casas y Santi se crearon con inteligencia artificial
          en <a href="https://flow.google.com" target="_blank" rel="noreferrer" className={enlace}>Google Flow</a>. Son
          referenciales: el producto real puede tener otro diseño, color o detalles. Las marcas pertenecen a sus dueños y no tienen
          relación con esta tienda de demostración.
        </p>
        <p>
          Las letras son <a href="https://fonts.google.com/specimen/Londrina+Solid" target="_blank" rel="noreferrer" className={enlace}>Londrina Solid</a>,
          de Marcelo Magalhães, y <a href="https://fonts.google.com/specimen/Archivo" target="_blank" rel="noreferrer" className={enlace}>Archivo</a>,
          de Omnibus-Type, ambas con licencia abierta OFL. El recorrido de la portada
          usa <a href="https://gsap.com" target="_blank" rel="noreferrer" className={enlace}>GSAP</a> y WebGL, y los íconos son
          de <a href="https://lucide.dev" target="_blank" rel="noreferrer" className={enlace}>Lucide</a>.
        </p>
      </div>

      <ul className="grid grid-cols-3 bg-asfalto sm:grid-cols-4 lg:grid-cols-6 xl:grid-cols-8">
        {Object.entries(fotos).map(([producto, foto]) => (
          <li key={foto} className="group relative">
            <img src={`/fotos/${foto}-400.webp`} alt="" loading="lazy" width="400" height="500" className="aspect-[4/5] w-full object-cover" />
            <p className="absolute inset-x-0 bottom-0 bg-asfalto/80 px-2 py-1.5 text-xs font-semibold leading-tight text-cal sm:text-sm">{producto}</p>
          </li>
        ))}
      </ul>
      <div className="bg-asfalto px-4 py-10 text-center"><Link to="/" className="boton boton-micro">Volver a la tienda</Link></div>
      <Footer />
    </>
  );
}
