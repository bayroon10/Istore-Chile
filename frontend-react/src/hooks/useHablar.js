import { useEffect, useRef } from 'react';
import { activarVoz, useSanti } from '../lib/santi/estado';
import useDictado from './useDictado';

/**
 * El micrófono del chat. Sirve para dictar un mensaje o para conversar: escucha, pregunta,
 * lee la respuesta en voz alta y vuelve a escuchar hasta que la persona termina.
 */
export default function useHablar({ voz, alDictar, alPreguntar }) {
  const { modoVoz, avance } = useSanti();
  // La conversación sigue entre renders: lo que pase al terminar de leer se decide con el valor al día.
  const enVoz = useRef(false);
  // Lo dicho llega segundos después de empezar a escuchar: se entrega a la versión más nueva de esta función.
  const alOir = useRef(null);
  // Si el navegador no puede escuchar, se vuelve a la caja para escribir.
  const dictado = useDictado((texto) => alOir.current(texto), () => {
    enVoz.current = false;
    activarVoz(false);
  });

  useEffect(() => {
    alOir.current = async (dicho) => {
      if (!enVoz.current) {
        alDictar(dicho);
        return;
      }
      const respuesta = await alPreguntar(dicho);
      if (enVoz.current && respuesta) voz.leer(respuesta.texto, () => enVoz.current && dictado.iniciar());
    };
  });

  useEffect(() => () => {
    enVoz.current = false;
    activarVoz(false);
  }, []);

  const empezar = () => {
    enVoz.current = true;
    activarVoz(true);
    dictado.iniciar();
  };

  const terminar = () => {
    enVoz.current = false;
    activarVoz(false);
    voz.callar();
    dictado.detener();
  };

  // Un toque interrumpe a Santi y deja hablar; si estaba escuchando, lo detiene.
  const tocar = () => {
    voz.callar();
    if (dictado.escuchando) dictado.detener();
    else if (!avance) dictado.iniciar();
  };

  return {
    dictado,
    modoVoz,
    puedeConversar: dictado.disponible && voz.disponible,
    estado: dictado.escuchando ? 'Te escucho…' : avance ? 'Déjame pensar…' : voz.hablando ? 'Toca para interrumpir' : 'Toca y háblame',
    empezar,
    terminar,
    tocar,
  };
}
