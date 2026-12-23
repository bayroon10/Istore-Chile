import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import useCarga from '../../hooks/useCarga';
import api from '../../lib/api';
import { avisar } from '../../lib/aviso';
import { LARGO_MAXIMO, NOTAS } from '../../lib/opiniones';
import Campo from '../Campo';
import Huellas from '../Huellas';

const TARJETA_DE_PRUEBA = '4242 4242 4242 4242';

/** El título del cartel. Con `enfocar`, recibe el foco: el cartel acaba de cambiar por algo que hizo la persona. */
function Titulo({ enfocar, children }) {
  const titulo = useRef(null);
  useEffect(() => { if (enfocar) titulo.current.focus(); }, [enfocar]);
  return <h3 ref={titulo} tabIndex={-1} className="letrero text-center text-[3.4rem] outline-none sm:text-6xl">{children}</h3>;
}

/** El papel con las tiras para arrancar abajo. */
function Papel({ tiras, children }) {
  return (
    <div className="cartel">
      <div className="bg-papel px-5 pb-6 pt-8 sm:px-7">{children}</div>
      {tiras}
    </div>
  );
}

/** Lo que se lee en la tira de una nota. */
function Escrito({ valor, nombre }) {
  return (
    <>
      <b className="muy-angosta pt-2.5 text-3xl leading-none">{valor}</b>
      <span className="py-2.5 text-[0.9375rem]">{nombre}</span>
    </>
  );
}

/** Las tiras de adorno, sin la que ya arrancaron. Llevan las notas, o `texto` repetido. */
function TirasDeAdorno({ arrancada, texto }) {
  return (
    <div aria-hidden="true" className="tiras">
      {NOTAS.map(([valor, nombre]) => (
        <span key={valor} data-arrancada={valor === arrancada} className="tira">
          {texto ? <span className="py-2 text-[0.8125rem]">{texto}</span> : <Escrito valor={valor} nombre={nombre} />}
        </span>
      ))}
    </div>
  );
}

/** Para quien no lo ha comprado: cómo hacerlo sin gastar, que en esta tienda es parte de la gracia. */
function SeBusca({ sinSesion, enVenta }) {
  return (
    <Papel tiras={<TirasDeAdorno arrancada={4} texto={TARJETA_DE_PRUEBA} />}>
      <Titulo>Se busca</Titulo>
      <img src="/calle/santi-atento-400.webp" alt="" width="400" height="400" loading="lazy" className="mt-4 aspect-[5/4] w-full object-cover object-[50%_22%] brightness-110 contrast-150 grayscale" />
      <p className="mt-5 text-center text-xl font-bold leading-snug text-balance">Alguien que lo haya comprado y cuente cómo le salió.</p>
      {enVenta && (
        <p className="mt-3 text-center font-medium leading-snug text-balance">
          Es una tienda de prueba: cómpralo con la tarjeta <span className="whitespace-nowrap font-bold">{TARJETA_DE_PRUEBA}</span> y no gastas nada.
        </p>
      )}
      {sinSesion && <p className="mt-2 text-center"><Link to="/mi-cuenta" className="enlace">Ya lo compré, quiero opinar</Link></p>}
    </Papel>
  );
}

/** La nota se elige arrancando una tira. Después aparece dónde escribir. */
function Opinar({ slug, anterior, enfocar, alGuardar, alCancelar }) {
  const [nota, setNota] = useState(anterior?.rating ?? null);
  const [texto, setTexto] = useState(anterior?.comment ?? '');
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState('');
  const quedan = LARGO_MAXIMO - texto.length;

  const enviar = async (evento) => {
    evento.preventDefault();
    setEnviando(true);
    setError('');
    try {
      const { data } = await api.put(`/products/${encodeURIComponent(slug)}/review`, { rating: nota, comment: texto });
      alGuardar(data);
    } catch (fallo) {
      setError(fallo.message);
      setEnviando(false);
    }
  };

  const tiras = (
    <fieldset className="tiras" disabled={enviando}>
      <legend className="sr-only">Tu nota</legend>
      {NOTAS.map(([valor, nombre]) => (
        <label key={valor} className="tira cursor-pointer">
          <input type="radio" name="nota" value={valor} checked={nota === valor} onChange={() => setNota(valor)} className="absolute inset-0 size-full cursor-pointer opacity-0" />
          <Escrito valor={valor} nombre={nombre} />
        </label>
      ))}
    </fieldset>
  );

  return (
    <form onSubmit={enviar}>
      <Papel tiras={tiras}>
        <Titulo enfocar={enfocar}>{anterior ? 'Cambia tu nota' : '¿Cómo te salió?'}</Titulo>
        <p className="mt-3 text-center text-lg font-semibold leading-snug text-balance">{anterior ? 'La opinión vuelve a revisión antes de publicarse.' : 'Ya lo compraste. Arranca el papelito con tu nota.'}</p>
      </Papel>
      {nota !== null && (
        <div data-stagger className="cartel mt-7">
          <div className="bg-papel px-5 pb-6 pt-9 sm:px-7">
            <Campo id="opinion-texto" texto="Lo bueno y lo malo" ayuda={quedan < 100 ? `Te quedan ${quedan} letras.` : 'Es opcional.'} filas={4} maxLength={LARGO_MAXIMO} value={texto} onChange={(evento) => setTexto(evento.target.value)} />
            <div className="mt-4 flex flex-wrap gap-2">
              <button type="submit" disabled={enviando} className="boton boton-negro flex-1">{enviando ? 'Enviando…' : anterior ? 'Guardar cambios' : 'Enviar opinión'}</button>
              {alCancelar && <button type="button" onClick={alCancelar} className="boton boton-linea">Cancelar</button>}
            </div>
            {error && <p role="alert" className="mt-3 font-semibold leading-snug text-rojo">{error}</p>}
            <p className="mt-3 text-sm font-medium text-humo">Se publica con tu primer nombre, después de que la tienda la lea.</p>
          </div>
        </div>
      )}
    </form>
  );
}

function MiOpinion({ slug, opinion, puedeCambiar, enfocar, alCambiar, alBorrar }) {
  const [borrando, setBorrando] = useState(false);

  const borrar = async () => {
    const { isConfirmed } = await avisar({ title: '¿Borrar tu opinión?', text: 'No se puede recuperar.', icon: 'warning', showCancelButton: true, confirmButtonText: 'Sí, borrar', cancelButtonText: 'Volver' });
    if (!isConfirmed) return;
    setBorrando(true);
    try {
      await api.delete(`/products/${encodeURIComponent(slug)}/review`);
      alBorrar();
    } catch (error) {
      setBorrando(false);
      avisar({ title: 'No se pudo borrar', text: error.message, icon: 'error' });
    }
  };

  return (
    <Papel tiras={<TirasDeAdorno arrancada={opinion.rating} />}>
      <Titulo enfocar={enfocar}>Tu opinión</Titulo>
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
        <Huellas nota={opinion.rating} className="text-3xl" />
        <p className={`px-2.5 py-1 font-bold ${opinion.is_approved ? 'bg-verde text-cal' : 'bg-micro'}`}>{opinion.is_approved ? 'Publicada' : 'En revisión'}</p>
      </div>
      {opinion.comment && <p className="mt-3 whitespace-pre-line break-words text-lg font-medium leading-snug">{opinion.comment}</p>}
      <p role="status" className="mt-4 border-t-2 border-dashed border-asfalto pt-3.5 font-medium leading-snug">{opinion.is_approved ? 'Ya está en el muro, para que la lea cualquiera.' : 'Por ahora la ves solo tú. Se publica cuando la tienda la apruebe.'}</p>
      <div className="mt-4 flex flex-wrap gap-2">
        {puedeCambiar && <button onClick={alCambiar} disabled={borrando} className="boton boton-negro">Cambiar</button>}
        <button onClick={borrar} disabled={borrando} className="boton boton-linea">Borrar</button>
      </div>
    </Papel>
  );
}

/** El cartel del muro: invita a opinar, deja hacerlo a quien compró y después muestra la opinión propia. */
export default function Cartel({ producto, enVenta, alCambiarLoPublicado }) {
  const { slug } = producto;
  const { user, loading, token } = useAuth();
  const cargar = useCallback(() => (user ? api.get(`/products/${encodeURIComponent(slug)}/review`) : Promise.resolve(null)), [slug, user]);
  const { datos, fallo, cambiar, reintentar } = useCarga(cargar);
  const [cambiando, setCambiando] = useState(false);
  const [porAccion, setPorAccion] = useState(false);

  if (!user && !(loading && token)) return <SeBusca sinSesion enVenta={enVenta} />;
  if (fallo) {
    return (
      <Papel>
        <div role="alert" className="text-center">
          <p className="text-lg font-bold leading-snug">No pudimos revisar si lo compraste.</p>
          <button onClick={reintentar} className="boton boton-negro mt-4">Reintentar</button>
        </div>
      </Papel>
    );
  }
  if (!datos) return <Papel><p role="status" className="py-20 text-center text-lg font-bold">Buscando tu compra…</p></Papel>;

  const { data: opinion, can_review: compro } = datos;
  const quedo = (nueva) => {
    const estabaPublicada = opinion?.is_approved;
    setPorAccion(true);
    setCambiando(false);
    cambiar((antes) => ({ ...antes, data: nueva }));
    if (estabaPublicada && !nueva?.is_approved) alCambiarLoPublicado();
  };
  const cambiarModo = (modo) => {
    setPorAccion(true);
    setCambiando(modo);
  };

  if (opinion && !cambiando) return <MiOpinion slug={slug} opinion={opinion} puedeCambiar={compro} enfocar={porAccion} alCambiar={() => cambiarModo(true)} alBorrar={() => quedo(null)} />;
  if (compro) return <Opinar slug={slug} anterior={opinion} enfocar={porAccion} alGuardar={quedo} alCancelar={opinion && (() => cambiarModo(false))} />;
  return <SeBusca enVenta={enVenta} />;
}
