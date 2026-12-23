import { useEffect, useRef, useState } from 'react';

const Reconocimiento = typeof window === 'undefined' ? undefined : window.SpeechRecognition ?? window.webkitSpeechRecognition;

const SIN_SERVICIO = 'Este navegador no ofrece reconocimiento de voz. Prueba en Chrome o Edge, o escríbeme.';
const ERRORES = {
  'not-allowed': 'Permite el micrófono en tu navegador para hablar con Santi.',
  // Brave, por ejemplo, tiene la función pero no el servicio que la hace funcionar.
  network: SIN_SERVICIO,
  'service-not-allowed': SIN_SERVICIO,
  'language-not-supported': SIN_SERVICIO,
};

/**
 * Dictado por voz del navegador. `disponible` es falso donde no existe y `alFallar` avisa
 * cuando no tiene sentido volver a intentarlo.
 */
export default function useDictado(alEscuchar, alFallar) {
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
      setError(ERRORES[motivo] ?? 'No pude escucharte. Inténtalo de nuevo.');
      if (motivo in ERRORES) alFallar?.();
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
