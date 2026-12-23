import { useCallback, useEffect, useState } from 'react';

/**
 * Pide datos al entrar. `datos` es null mientras llegan y `fallo` avisa si no llegaron.
 * `cargar` debe ser siempre la misma función: se vuelve a llamar solo con `reintentar`.
 */
export default function useCarga(cargar) {
  const [estado, setEstado] = useState({ datos: null, fallo: false });
  const [intento, setIntento] = useState(0);

  useEffect(() => {
    let vigente = true;
    cargar()
      .then((datos) => vigente && setEstado({ datos, fallo: false }))
      .catch(() => vigente && setEstado({ datos: null, fallo: true }));
    return () => { vigente = false; };
  }, [cargar, intento]);

  const cambiar = useCallback((hacer) => setEstado((antes) => ({ ...antes, datos: hacer(antes.datos) })), []);
  const reintentar = useCallback(() => {
    setEstado({ datos: null, fallo: false });
    setIntento((n) => n + 1);
  }, []);

  return { ...estado, cambiar, reintentar };
}
