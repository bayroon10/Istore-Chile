import { Link } from 'react-router-dom';
import Footer from '../components/Footer';
import fotos from '../data/fotos.json';
import useTituloPagina from '../hooks/useTituloPagina';

const enlace = 'font-bold text-blue-400 underline-offset-4 hover:underline';

export default function Creditos() {
  useTituloPagina('Créditos de imágenes');

  return (
    <>
      <article className="mx-auto max-w-6xl px-6 pt-8 text-gray-300 md:pt-14">
        <h1 className="text-4xl font-black leading-none tracking-tighter text-white md:text-6xl">Créditos de imágenes</h1>
        <p className="mt-6 max-w-2xl leading-relaxed">
          Las imágenes de los productos y el video de la portada se crearon con inteligencia artificial
          en <a href="https://flow.google.com" target="_blank" rel="noreferrer" className={enlace}>Google Flow</a>. Son
          referenciales: el producto real puede tener otro diseño, color o detalles. Las marcas pertenecen a sus dueños y no tienen
          relación con esta tienda de demostración.
        </p>

        <ul className="mt-10 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
          {Object.entries(fotos).map(([producto, foto]) => (
            <li key={foto} className="overflow-hidden rounded-2xl border border-white/10 bg-white/5 text-sm">
              <img src={`/fotos/${foto}-400.webp`} alt="" loading="lazy" width="400" height="300" className="aspect-[4/3] w-full object-cover" />
              <p className="p-3 text-gray-300">{producto}</p>
            </li>
          ))}
        </ul>

        <Link to="/" className="mt-10 inline-block rounded-2xl bg-white px-6 py-4 text-sm font-black text-black transition-colors hover:bg-blue-500 hover:text-white">
          Volver a la tienda
        </Link>
      </article>
      <Footer />
    </>
  );
}
