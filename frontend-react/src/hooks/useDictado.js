import { useEffect, useRef, useState } from 'react';

const Reconocimiento = typeof window === 'undefined' ? undefined : window.SpeechRecognition ?? window.webkitSpeechRecognition;

/** Dictado por voz del navegador. `disponible` es falso donde no existe. */
export default function useDictado(alEscuchar) {
  const [escuchando, setEscuchando] = useState(false);
  const [error, setError] = useState('');
  const actual = useRef(null);

  useEffect(() => () => actual.current?.abort(), []);

  const detener = () => actual.current?.abort();

  const iniciar = () => {
    actual.current?.abort();
    const reconocimiento = new Reconocimiento();
    reconocimiento.lang = 'es-CL';
    reconocimiento.onresult = (evento) => alEscuchar(evento.results[0][0].transcript);
    reconocimiento.onerror = ({ error: motivo }) => {
      if (motivo === 'aborted') return;
      setError(motivo === 'not-allowed' ? 'Permite el micrófono en tu navegador para hablar con Santi.' : 'No pude escucharte. Inténtalo de nuevo.');
    };
    reconocimiento.onend = () => actual.current === reconocimiento && setEscuchando(false);
    actual.current = reconocimiento;
    setError('');
    setEscuchando(true);
    reconocimiento.start();
  };

  const alternar = () => (escuchando ? actual.current?.stop() : iniciar());

  return { disponible: Boolean(Reconocimiento), escuchando, error, alternar, iniciar, detener };
}
