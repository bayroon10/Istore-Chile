import { useEffect } from 'react';

// La primera espera si falla el servidor o el reloj del equipo anda adelantado.
const ESPERA_MINIMA = 10_000;
// Con el reloj muy atrasado la cuenta da años, y con un número tan grande el navegador no espera nada.
const ESPERA_MAXIMA = 5 * 60_000;

/** Llama a `actualizar` cuando a algún pedido le toca pasar a otra etapa, y cada vez que la persona vuelve a la pestaña. */
export default function useAvance(pedidos, actualizar) {
  useEffect(() => {
    if (!pedidos) return undefined;
    const faltan = pedidos.filter(({ next_stage_at: cuando }) => cuando).map(({ next_stage_at: cuando }) => new Date(cuando) - Date.now());
    let espera;
    let vigente = true;
    let pausa = ESPERA_MINIMA;
    const consultar = async () => {
      clearTimeout(espera);
      if (document.visibilityState !== 'visible') return;
      // Si llega una lista nueva, el efecto vuelve a calcular la espera desde cero.
      const alDia = await actualizar();
      if (alDia === false && vigente && faltan.length) {
        espera = setTimeout(consultar, pausa);
        pausa = Math.min(ESPERA_MAXIMA, pausa * 2);
      }
    };
    if (faltan.length) espera = setTimeout(consultar, Math.min(ESPERA_MAXIMA, Math.max(ESPERA_MINIMA, Math.min(...faltan))));
    document.addEventListener('visibilitychange', consultar);
    return () => {
      vigente = false;
      clearTimeout(espera);
      document.removeEventListener('visibilitychange', consultar);
    };
  }, [pedidos, actualizar]);
}
