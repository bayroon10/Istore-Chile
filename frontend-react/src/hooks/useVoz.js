import { useEffect, useState } from 'react';

const sintesis = typeof window === 'undefined' ? undefined : window.speechSynthesis;

const PREFERIDAS = ['es-CL', 'es-419', 'es-US', 'es-MX', 'es-AR', 'es-ES'];

function vozEnEspanol() {
  const voces = sintesis.getVoices().filter(({ lang }) => lang.toLowerCase().startsWith('es'));
  const lugar = ({ lang }) => (PREFERIDAS.indexOf(lang.replace('_', '-')) + PREFERIDAS.length + 1) % (PREFERIDAS.length + 1);
  return voces.sort((a, b) => lugar(a) - lugar(b))[0];
}

/** Deja lo que se entiende al oído: sin tablas ni código, y «$299.990» como «299990 pesos». */
export const paraLeer = (texto) => texto.replace(/```[\s\S]*?```|^\|.*$/gm, '').replace(/\$\s?(\d[\d.]*\d|\d)/g, (_, monto) => `${monto.replace(/\./g, '')} pesos`).replace(/[*_#«»]/g, '');

/** Lee textos en voz alta con las voces del navegador. */
export default function useVoz() {
  const [hablando, setHablando] = useState(false);

  useEffect(() => () => sintesis?.cancel(), []);

  const callar = () => {
    sintesis?.cancel();
    setHablando(false);
  };

  const leer = (texto, alTerminar) => {
    sintesis.cancel();
    const frase = new SpeechSynthesisUtterance(paraLeer(texto));
    const voz = vozEnEspanol();
    if (voz) frase.voice = voz;
    frase.lang = voz?.lang ?? 'es-CL';
    frase.onend = () => { setHablando(false); alTerminar?.(); };
    // Al interrumpir la lectura el navegador avisa con un error: ahí no hay que seguir la conversación.
    frase.onerror = () => setHablando(false);
    setHablando(true);
    sintesis.speak(frase);
  };

  return { disponible: Boolean(sintesis), hablando, leer, callar };
}
