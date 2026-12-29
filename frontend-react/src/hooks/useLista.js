import { useSyncExternalStore } from 'react';

/** Lista de slugs guardada en el navegador y compartida por todos los componentes que la usan. */
function crearLista(clave, maximo) {
  const oyentes = new Set();
  let slugs = [];
  try {
    const guardado = JSON.parse(localStorage.getItem(clave));
    if (Array.isArray(guardado)) slugs = guardado.filter((slug) => typeof slug === 'string').slice(0, maximo);
  } catch {
    // Un valor dañado o un navegador sin almacenamiento equivale a una lista vacía.
  }

  const guardar = (nuevos) => {
    slugs = nuevos;
    try {
      localStorage.setItem(clave, JSON.stringify(slugs));
    } catch {
      // Sin almacenamiento, la lista dura lo que dura la visita.
    }
    oyentes.forEach((avisar) => avisar());
  };

  const suscribir = (avisar) => {
    oyentes.add(avisar);
    return () => oyentes.delete(avisar);
  };

  return function useLista() {
    const actuales = useSyncExternalStore(suscribir, () => slugs, () => slugs);
    return {
      slugs: actuales,
      llena: actuales.length >= maximo,
      tiene: (slug) => actuales.includes(slug),
      alternar: (slug) => {
        if (slugs.includes(slug)) guardar(slugs.filter((otro) => otro !== slug));
        else if (slugs.length < maximo) guardar([...slugs, slug]);
      },
      vaciar: () => guardar([]),
    };
  };
}

export const MAXIMO_COMPARAR = 3;
export const useFavoritos = crearLista('istore_favoritos', 100);
export const useComparados = crearLista('istore_comparar', MAXIMO_COMPARAR);
