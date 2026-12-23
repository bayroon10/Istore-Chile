import { Link } from 'react-router-dom';
import Footer from '../components/Footer';
import creditos from '../data/creditos.json';
import useTituloPagina from '../hooks/useTituloPagina';

const enlace = 'font-bold text-blue-400 underline-offset-4 hover:underline';

export default function Creditos() {
  useTituloPagina('Créditos de imágenes');

  return (
    <>
      <article className="mx-auto max-w-6xl px-6 pt-8 text-gray-300 md:pt-14">
        <h1 className="text-4xl font-black leading-none tracking-tighter text-white md:text-6xl">Créditos de imágenes</h1>
        <p className="mt-6 max-w-2xl leading-relaxed">
          Las fotos son referenciales: muestran un producto parecido y no siempre el modelo exacto. Son de fotógrafos que las
          comparten en <a href="https://unsplash.com/license" target="_blank" rel="noreferrer" className={enlace}>Unsplash</a>. El video
          de la portada es de <a href="https://mixkit.co/license/#videoFree" target="_blank" rel="noreferrer" className={enlace}>Mixkit</a>, con
          los colores ajustados. Las marcas pertenecen a sus dueños y no tienen relación con esta tienda de demostración.
        </p>

        <ul className="mt-10 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
          {creditos.map(({ producto, foto, autor, perfil, origen }) => (
            <li key={foto} className="overflow-hidden rounded-2xl border border-white/10 bg-white/5 text-sm">
              <a href={origen} target="_blank" rel="noreferrer" aria-label={`Foto original usada en ${producto}`}>
                <img src={`/fotos/${foto}-400.webp`} alt="" loading="lazy" width="400" height="300" className="aspect-[4/3] w-full object-cover" />
              </a>
              <p className="p-3">
                <span className="block text-gray-400">{producto}</span>
                Foto de <a href={perfil} target="_blank" rel="noreferrer" className={enlace}>{autor}</a>
              </p>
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
