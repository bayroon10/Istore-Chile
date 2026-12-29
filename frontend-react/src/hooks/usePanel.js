import { createContext, useCallback, useContext } from 'react';
import api from '../lib/api';
import useCarga from './useCarga';

/** Servidor y ruta que usa el panel. Por defecto son los de /admin; el panel de prueba entrega los suyos. */
export const Panel = createContext({ api, base: '/admin' });

export const usePanel = () => useContext(Panel);

/** Como `useCarga`, pero `cargar` recibe el servidor con que habla el panel. */
export function useCargaDelPanel(cargar) {
  const { api: servidor } = usePanel();
  return useCarga(useCallback(() => cargar(servidor), [cargar, servidor]));
}
