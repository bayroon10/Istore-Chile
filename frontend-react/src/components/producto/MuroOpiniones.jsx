import { useCallback, useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import useCarga from '../../hooks/useCarga';
import useEnLinea from '../../hooks/useEnLinea';
import api from '../../lib/api';
import { formatearNota } from '../../lib/formato';
import { cuantasOpiniones } from '../../lib/opiniones';
import Huellas from '../Huellas';
import PapelOpinion from '../PapelOpinion';
import Cartel from './Cartel';

const SENALES_DE_USO = ['wheel', 'touchmove', 'pointerdown', 'keydown'];

/** Junta otra página con las que ya se ven. Si alguien opinó entremedio, las repetidas no se muestran dos veces. */
function juntar(antes, { data, meta, rating_avg, reviews_count }) {
  const vistas = antes?.paginas ?? [];
  const nuevas = data.filter(({ id }) => !vistas.flat().some((otra) => otra.id === id));
  return { paginas: [...vistas, nuevas], pagina: meta.current_page, hayMas: meta.current_page < meta.last_page, promedio: rating_avg, total: reviews_count };
}

/** Si el enlace trae #opinar, baja hasta el cartel cuando ya cargó lo de arriba. Si la persona ya se movió, no hace nada. */
function useIrAOpinar(listo) {
  const { hash } = useLocation();
  const pendiente = useRef(hash === '#opinar');

  useEffect(() => {
    const soltar = () => { pendiente.current = false; };
    SENALES_DE_USO.forEach((senal) => window.addEventListener(senal, soltar, { passive: true }));
    return () => SENALES_DE_USO.forEach((senal) => window.removeEventListener(senal, soltar));
  }, []);

  useEffect(() => {
    if (!listo || !pendiente.current) return;
    pendiente.current = false;
    document.getElementById('opinar').scrollIntoView();
  }, [listo]);
}

function Pegadas({ paginas, promedio, total, hayMas, alPedirMas }) {
  const [estado, setEstado] = useState('listo');
  const primeraNueva = useRef(null);

  // Las nuevas se agregan abajo y el foco pasa a la primera.
  useEffect(() => { if (paginas.length > 1) primeraNueva.current?.focus(); }, [paginas.length]);

  const pedirMas = () => {
    setEstado('trayendo');
    alPedirMas().then(() => setEstado('listo'), () => setEstado('fallo'));
  };

  return (
    <>
      <div className="mt-6 grid grid-cols-[auto_minmax(0,1fr)] items-center gap-x-4 sm:gap-x-5">
        <p aria-hidden="true" className="letrero text-7xl sm:text-8xl">{formatearNota(promedio)}</p>
        <div>
          <Huellas nota={promedio} className="text-4xl" />
          <p className="mt-1.5 text-xl font-bold leading-snug">{cuantasOpiniones(total)} de {total === 1 ? 'alguien que lo compró' : 'quienes lo compraron'}</p>
        </div>
      </div>
      <div className="mt-8">
        {paginas.map((opiniones, i) => (
          <ul key={i} aria-label={i ? 'Más opiniones' : 'Opiniones'} className="columns-[17rem] gap-x-7">
            {opiniones.map((opinion, j) => (
              <li key={opinion.id} ref={i === paginas.length - 1 && j === 0 ? primeraNueva : null} tabIndex={-1} className="break-inside-avoid pb-4 pt-3 outline-none">
                <PapelOpinion opinion={opinion} />
              </li>
            ))}
          </ul>
        ))}
      </div>
      {hayMas && (
        <button onClick={pedirMas} disabled={estado === 'trayendo'} className="boton boton-micro mt-3">
          {{ listo: `Ver más (${total - paginas.flat().length})`, trayendo: 'Trayendo…', fallo: 'No se pudo. Reintentar' }[estado]}
        </button>
      )}
    </>
  );
}

/** Las opiniones de un producto. */
export default function MuroOpiniones({ producto, porConfirmar, muro }) {
  const ruta = `/products/${encodeURIComponent(producto.slug)}/reviews`;
  const sinOpiniones = producto.reviews_count === 0;
  // La copia del catálogo no trae opiniones: hasta que responde el servidor no se sabe si hay.
  const cargar = useCallback(() => {
    if (porConfirmar) return new Promise(() => {});
    return sinOpiniones ? Promise.resolve({ total: 0 }) : api.get(ruta).then((primera) => juntar(null, primera));
  }, [ruta, porConfirmar, sinOpiniones]);
  const { datos, fallo, cambiar, reintentar } = useCarga(cargar);
  const enLinea = useEnLinea();
  useIrAOpinar(Boolean(datos || fallo));

  const pedirMas = () => api.get(`${ruta}?page=${datos.pagina + 1}`).then((otra) => cambiar((antes) => juntar(antes, otra)));
  const actualizar = () => api.get(ruta).then((primera) => cambiar(() => juntar(null, primera))).catch(() => {});
  const vacio = datos?.total === 0;

  return (
    <section id="opiniones" aria-labelledby="titulo-opiniones" style={{ '--muro': muro }} className="pared-alta sobre-oscuro overflow-hidden text-cal">
      <div className="mx-auto grid max-w-[110rem] items-start gap-x-16 gap-y-12 px-4 py-16 sm:px-6 lg:grid-cols-[minmax(0,1fr)_25rem] lg:px-12 lg:py-24 xl:gap-x-24">
        <div>
          <h2 id="titulo-opiniones" className={`letrero pintura ${vacio ? 'max-w-[4.6em] text-[clamp(5.2rem,15.5vw,17rem)]' : 'text-[clamp(3.6rem,10vw,9rem)]'}`}>Dice la calle<span className="sr-only">: opiniones de quienes lo compraron</span></h2>
          {fallo && (
            <div role="alert" className="mt-5">
              <p className="text-xl font-bold leading-snug">No pudimos cargar las opiniones.</p>
              <button onClick={reintentar} className="boton boton-micro mt-4">Reintentar</button>
            </div>
          )}
          {!datos && !fallo && <p role="status" className="mt-5 text-xl font-bold">{enLinea ? 'Buscando opiniones…' : 'Las opiniones se ven cuando vuelva internet.'}</p>}
          {vacio && <p className="mt-6 max-w-2xl text-2xl font-bold leading-snug sm:text-3xl">Todavía nada de este producto. Preferimos un muro vacío antes que opiniones inventadas.</p>}
          {datos?.total > 0 && <Pegadas {...datos} alPedirMas={pedirMas} />}
        </div>
        <div id="opinar" className="mx-auto w-full max-w-[25rem]">
          <Cartel producto={producto} enVenta={!porConfirmar && producto.stock > 0} alCambiarLoPublicado={actualizar} />
        </div>
      </div>
    </section>
  );
}
