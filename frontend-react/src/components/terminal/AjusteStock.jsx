import { useCallback, useEffect, useRef, useState } from 'react';
import { Check, Minus, Plus } from 'lucide-react';
import { usePanel } from '../../hooks/usePanel';
import { POCO_STOCK } from '../../lib/terminal';

const BOTON = 'flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-chapa bg-cemento transition-colors hover:bg-micro disabled:cursor-default disabled:opacity-40 disabled:hover:bg-cemento';

/** Cambia el stock sin abrir la ficha. Se guarda solo, un momento después del último toque. */
export default function AjusteStock({ producto: { id, name, stock }, alGuardar }) {
  const { api } = usePanel();
  const [borrador, setBorrador] = useState(null); // Lo escrito que el servidor todavía no confirma.
  const [estado, setEstado] = useState('');
  const pendiente = useRef(null);
  const guardando = useRef(false);

  const guardar = useCallback(async () => {
    if (guardando.current || !pendiente.current) return;
    guardando.current = true;
    let visto = pendiente.current.visto;
    // Mientras se guarda puede llegar otra corrección, incluso volver al número inicial.
    while (pendiente.current) {
      const { nuevo, espera } = pendiente.current;
      clearTimeout(espera);
      pendiente.current = null;
      if (nuevo === visto) break;
      setEstado('guardando');
      try {
        const { data } = await api.put(`/products/${id}`, { stock: nuevo, stock_seen: visto });
        visto = data?.stock ?? nuevo;
        alGuardar({ id, stock: visto });
        setEstado('guardado');
      } catch (error) {
        if (error.data?.code === 'STOCK_CHANGED') {
          pendiente.current = null;
          alGuardar({ id, stock: error.data.stock });
          setEstado('cambio');
        } else setEstado('fallo');
      }
    }
    guardando.current = false;
    setBorrador(null);
  }, [api, id, alGuardar]);

  // Si la fila desaparece antes de guardar, por ejemplo al cambiar de página, el cambio no se pierde.
  useEffect(() => () => { guardar(); }, [guardar]);

  const poner = (nuevo) => {
    clearTimeout(pendiente.current?.espera);
    const cambio = nuevo !== '' && (guardando.current || nuevo !== stock);
    pendiente.current = cambio ? { nuevo, visto: stock, espera: guardando.current ? null : setTimeout(guardar, 700) } : null;
    setBorrador(cambio || nuevo === '' ? nuevo : null);
    if (!guardando.current) setEstado('');
  };

  const valor = borrador ?? stock;
  const numero = Number(valor) || 0;
  return (
    <div role="group" aria-label={`Stock de ${name}`} className="flex flex-wrap items-center gap-1.5">
      <button type="button" onClick={() => poner(numero - 1)} disabled={numero === 0} aria-label="Quitar una unidad" className={BOTON}><Minus aria-hidden="true" className="size-4" strokeWidth={3} /></button>
      <input
        type="text"
        inputMode="numeric"
        aria-label={`Unidades de ${name}`}
        value={valor}
        onChange={({ target }) => { const cifras = target.value.replace(/\D/g, ''); poner(cifras === '' ? '' : Math.min(99_999, Number(cifras))); }}
        onBlur={() => valor === '' && setBorrador(null)}
        onFocus={(evento) => evento.target.select()}
        className={`angosta h-11 w-14 rounded-chapa text-center text-xl outline-none focus:shadow-[inset_0_0_0_3px_var(--color-asfalto)] ${numero === 0 ? 'bg-rojo text-cal' : numero <= POCO_STOCK ? 'bg-micro' : 'bg-transparent'}`}
      />
      <button type="button" onClick={() => poner(numero + 1)} aria-label="Agregar una unidad" className={BOTON}><Plus aria-hidden="true" className="size-4" strokeWidth={3} /></button>
      <span role="status" className="flex min-w-5 items-center text-sm font-bold text-rojo">
        {estado === 'guardando' && <span className="size-4 animate-spin rounded-full border-[3px] border-asfalto border-t-transparent"><span className="sr-only">Guardando</span></span>}
        {estado === 'guardado' && <><Check aria-hidden="true" className="size-5 text-verde" strokeWidth={3.5} /><span className="sr-only">Guardado</span></>}
        {estado === 'fallo' && 'No se guardó'}
        {estado === 'cambio' && 'El stock cambió'}
      </span>
    </div>
  );
}
