import { useState } from 'react';

const CAJA = 'w-full rounded-chapa bg-papel px-4 text-base font-medium text-asfalto outline-none transition-shadow placeholder:text-humo/80 focus:shadow-[inset_0_0_0_3px_var(--color-asfalto)] disabled:bg-cemento disabled:text-humo';
const BORDE = 'shadow-[inset_0_0_0_2px_#8b887f]';
const BORDE_CON_ERROR = 'shadow-[inset_0_0_0_3px_var(--color-rojo)]';

/**
 * Campo de formulario con su nombre siempre a la vista. Con `opciones` es una lista, [[valor, texto], …]; con `filas`, un
 * texto largo. Las contraseñas traen un botón para ver lo escrito.
 */
export default function Campo({ id, texto, ayuda, error, opciones, filas, type, className = '', ...resto }) {
  const [aLaVista, setALaVista] = useState(false);
  const estilo = `${CAJA} ${filas ? 'block py-3' : 'h-13'} ${error ? BORDE_CON_ERROR : BORDE}`;
  const comunes = { id, 'aria-invalid': error || undefined, 'aria-describedby': ayuda ? `${id}-ayuda` : undefined };
  return (
    <div className={className}>
      <label htmlFor={id} className="mb-1.5 block text-[0.9375rem] font-bold">{texto}</label>
      {opciones ? (
        <div className="relative after:pointer-events-none after:absolute after:right-4 after:top-1/2 after:size-2.5 after:-translate-y-2/3 after:rotate-45 after:border-b-[3px] after:border-r-[3px] after:border-asfalto">
          <select {...comunes} className={`${estilo} cursor-pointer appearance-none truncate pr-10`} {...resto}>
            {opciones.map(([valor, nombre]) => <option key={valor} value={valor}>{nombre}</option>)}
          </select>
        </div>
      ) : filas ? (
        <textarea {...comunes} rows={filas} className={estilo} {...resto} />
      ) : type === 'password' ? (
        <div className="relative">
          <input {...comunes} type={aLaVista ? 'text' : 'password'} spellCheck={false} autoCapitalize="none" className={`${estilo} pr-24`} {...resto} />
          <button type="button" onClick={() => setALaVista(!aLaVista)} className="absolute inset-y-1 right-1 min-w-11 cursor-pointer rounded-[4px] px-3 text-[0.9375rem] font-bold underline decoration-2 underline-offset-4 hover:bg-cemento">
            {aLaVista ? 'Ocultar' : 'Ver'}<span className="sr-only"> lo que escribo</span>
          </button>
        </div>
      ) : (
        <input {...comunes} type={type} className={estilo} {...resto} />
      )}
      {ayuda && <p id={`${id}-ayuda`} className={`mt-1.5 text-sm font-medium ${error ? 'text-rojo' : 'text-humo'}`}>{ayuda}</p>}
    </div>
  );
}
