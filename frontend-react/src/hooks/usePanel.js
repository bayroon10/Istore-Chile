import { createContext, useCallback, useContext } from 'react';
import api from '../lib/api';
import useCarga from './useCarga';

/** Con qué servidor habla el panel y en qué dirección vive. Sin nada alrededor, es el de verdad; el de prueba entrega los suyos. */
export const Panel = createContext({ api, base: '/admin' });

export const usePanel = () => useContext(Panel);

/** Como `useCarga`, pero `cargar` recibe el servidor con que habla el panel. */
export function useCargaDelPanel(cargar) {
  const { api: servidor } = usePanel();
  return useCarga(useCallback(() => cargar(servidor), [cargar, servidor]));
}
