import { useEffect, useState } from 'react';

// También es la pausa entre intentos si el servidor no contesta o si el reloj del equipo anda adelantado.
const ESPERA_MINIMA = 10_000;
// Con el reloj muy atrasado la cuenta da años, y con un número tan grande el navegador no espera nada.
const ESPERA_MAXIMA = 5 * 60_000;

/** Llama a `actualizar` cuando a algún pedido le toca pasar a otra etapa, y cada vez que la persona vuelve a la pestaña. */
export default function useAvance(pedidos, actualizar) {
  const [intento, setIntento] = useState(0);

  useEffect(() => {
    const faltan = (pedidos ?? []).filter(({ next_stage_at: cuando }) => cuando).map(({ next_stage_at: cuando }) => new Date(cuando) - Date.now());
    if (faltan.length === 0) return undefined;
    const espera = setTimeout(async () => {
      await actualizar();
      setIntento((n) => n + 1);
    }, Math.min(ESPERA_MAXIMA, Math.max(ESPERA_MINIMA, Math.min(...faltan))));
    return () => clearTimeout(espera);
  }, [pedidos, actualizar, intento]);

  useEffect(() => {
    if (!pedidos) return undefined;
    const alVolver = () => document.visibilityState === 'visible' && actualizar();
    document.addEventListener('visibilitychange', alVolver);
    return () => document.removeEventListener('visibilitychange', alVolver);
  }, [pedidos, actualizar]);
}
