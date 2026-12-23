import { useCallback, useSyncExternalStore } from 'react';

/** true mientras la pantalla cumpla la consulta de medios. */
export default function useMedia(consulta) {
  const suscribir = useCallback((avisar) => {
    const medios = window.matchMedia(consulta);
    medios.addEventListener('change', avisar);
    return () => medios.removeEventListener('change', avisar);
  }, [consulta]);
  return useSyncExternalStore(suscribir, () => window.matchMedia(consulta).matches);
}
