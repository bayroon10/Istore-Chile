import { useState } from 'react';

/** Copia un texto. `copiado` queda en true un par de segundos, para poder avisarlo. */
export default function useCopiar() {
  const [copiado, setCopiado] = useState(false);
  const copiar = async (texto) => {
    await navigator.clipboard.writeText(texto);
    setCopiado(true);
    setTimeout(() => setCopiado(false), 2000);
  };
  return [copiado, copiar];
}
