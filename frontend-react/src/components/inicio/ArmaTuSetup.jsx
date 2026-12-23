import { useState } from 'react';
import { Link } from 'react-router-dom';
import useAgregarVarios from '../../hooks/useAgregarVarios';
import { formatearPrecio } from '../../lib/formato';
import { armarSetup } from '../../lib/setups';
import ProductoImagen from '../ProductoImagen';

const USOS = [['gamer', 'Jugar'], ['streaming', 'Transmitir'], ['trabajo', 'Trabajar'], ['diseno', 'Diseñar'], ['musica', 'Hacer música'], ['pc', 'Armar un PC']];
const MINIMO = 200_000;
const MAXIMO = 4_000_000;
const PASO = 50_000;

function Boleto({ setup, tope }) {
  const { estado, error, faltanAlgunos, agregar } = useAgregarVarios(setup.productos);
  const { productos, total } = setup;

  return (
    <div className="boleto px-5 py-8 sm:px-8">
      <p className="letrero text-center text-4xl normal-case! sm:text-5xl">iStore Chile</p>
      <p className="mt-1 text-center text-sm font-semibold">Válido por un setup completo</p>
      <ul className="mt-5 border-y-2 border-dashed border-asfalto">
        {productos.map((p) => (
          <li key={p.id} className="border-b border-cemento-2 last:border-0">
            <Link to={`/producto/${p.slug}`} className="flex items-center gap-3 py-2.5 hover:text-azul">
              <span className="relative h-16 w-[3.2rem] shrink-0 overflow-hidden bg-turquesa">
                <ProductoImagen src={p.primary_image_url} nombre={p.name} categoria={p.category?.name} tamano="52px" />
              </span>
              <span className="min-w-0 flex-1 text-[0.9375rem] font-semibold leading-snug">{p.name}</span>
              <span className="angosta shrink-0">{formatearPrecio(p.price)}</span>
            </Link>
          </li>
        ))}
      </ul>
      <p className="mt-4 flex items-baseline justify-between"><span className="font-bold">Total</span><span className="letrero text-5xl sm:text-6xl">{formatearPrecio(total)}</span></p>
      <p className="mt-1 text-right text-sm font-medium text-humo">{tope === total ? 'Justo tu presupuesto' : `Te quedan ${formatearPrecio(tope - total)}`}</p>
      <button onClick={agregar} disabled={estado === 'agregando'} className="boton boton-negro mt-5 min-h-14 w-full text-lg">
        {{ listo: faltanAlgunos ? 'Llevar los que faltan' : 'Llevar este setup', agregando: 'Agregando…', agregado: 'Agregado. Llevar otro igual' }[estado]}
      </button>
      {error && <p role="alert" className="mt-3 text-sm font-semibold text-rojo">{error}</p>}
    </div>
  );
}

/** Elige para qué y cuánto: el boleto muestra al instante la combinación que mejor aprovecha el dinero. */
export default function ArmaTuSetup() {
  const [uso, setUso] = useState('gamer');
  const [tope, setTope] = useState(1_200_000);
  const { text, setup } = armarSetup(uso, tope);

  return (
    <section aria-labelledby="titulo-setup" className="relative isolate overflow-hidden bg-micro text-asfalto">
      <img src="/calle/muro-amarillo-1600.webp" srcSet="/calle/muro-amarillo-800.webp 800w, /calle/muro-amarillo-1600.webp 1600w" sizes="100vw" alt="" loading="lazy" className="absolute inset-0 -z-10 size-full object-cover object-top" />
      <div className="mx-auto grid max-w-[100rem] gap-10 px-4 py-16 sm:px-6 lg:grid-cols-[1.15fr_1fr] lg:gap-16 lg:px-12 lg:py-24">
        <div className="lg:sticky lg:top-28 lg:self-start">
          <h2 id="titulo-setup" className="letrero text-[clamp(4rem,14vw,10rem)]">Arma tu setup</h2>

          <fieldset className="mt-8">
            <legend className="text-lg font-bold">¿Para qué lo quieres?</legend>
            <div className="mt-3 flex flex-wrap gap-2">
              {USOS.map(([id, nombre]) => (
                <label key={id} className="cursor-pointer rounded-chapa bg-cal px-4 py-3 text-[1.0625rem] font-bold transition-colors hover:bg-papel has-checked:bg-asfalto has-checked:text-micro has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-asfalto">
                  <input type="radio" name="uso" value={id} checked={uso === id} onChange={() => setUso(id)} className="sr-only" />
                  {nombre}
                </label>
              ))}
            </div>
          </fieldset>

          <div className="mt-8 max-w-xl">
            <label htmlFor="presupuesto" className="text-lg font-bold">¿Con cuánto cuentas?</label>
            <output htmlFor="presupuesto" className="letrero mt-1 block text-[clamp(3rem,10vw,5.5rem)]">{formatearPrecio(tope)}</output>
            <input
              id="presupuesto"
              type="range"
              min={MINIMO}
              max={MAXIMO}
              step={PASO}
              value={tope}
              onChange={(evento) => setTope(Number(evento.target.value))}
              aria-valuetext={formatearPrecio(tope)}
              style={{ '--avance': `${((tope - MINIMO) / (MAXIMO - MINIMO)) * 100}%` }}
              className="perilla mt-3"
            />
          </div>
        </div>

        <div aria-live="polite" className="mx-auto w-full max-w-lg lg:rotate-1">
          {setup
            ? <Boleto key={setup.productos.map((p) => p.id).join()} setup={setup} tope={tope} />
            : <div className="boleto px-8 py-14 text-center"><p className="letrero text-4xl">Falta poco</p><p className="mt-3 text-lg font-medium leading-snug">{text}</p></div>}
        </div>
      </div>
    </section>
  );
}
