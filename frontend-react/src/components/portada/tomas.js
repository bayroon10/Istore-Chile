// Medidas de las fotos de la portada, como fracción del ancho y del alto.
// `fuga` es el punto hacia donde avanza la cámara; `parabrisas`, las esquinas del vidrio en sentido horario.
// En cada producto, `w` es su cercanía y `ancla`, en qué parte del cartel de precio cuelga el hilo.
// `corto` es el nombre en un cartel chico, para que no tape a los demás en el celular.
export const TOMAS = {
  horizontal: {
    razon: 16 / 9,
    corte: 0.16,
    fuga: [0.5, 0.4615],
    fugaAdentro: [0.499, 0.4536],
    parabrisas: [[0.1635, 0.255], [0.838, 0.255], [0.853, 0.7124], [0.1525, 0.7124]],
    radio: 0.05,
    productos: [
      { slug: 'macbook-pro-16-m3-max-macbook1', x: 0.162, y: 0.69, w: 0.82 },
      { slug: 'nvidia-geforce-rtx-4090-nvidia1', x: 0.304, y: 0.645, w: 0.7 },
      { slug: 'keychron-q3-pro-qmk-keyc1', x: 0.692, y: 0.655, w: 0.7 },
      { slug: 'sony-wh-1000xm5-sony1', x: 0.838, y: 0.712, w: 0.82 },
    ],
  },
  vertical: {
    razon: 9 / 16,
    corte: 0.5,
    fuga: [0.5, 0.499],
    fugaAdentro: [0.5, 0.47],
    parabrisas: [[0.0745, 0.4007], [0.9268, 0.4007], [0.9412, 0.6228], [0.06, 0.6228]],
    radio: 0.03,
    productos: [
      { slug: 'macbook-pro-16-m3-max-macbook1', corto: 'MacBook Pro', x: 0.144, y: 0.708, w: 0.78, ancla: 0.25 },
      { slug: 'nvidia-geforce-rtx-4090-nvidia1', corto: 'RTX 4090', x: 0.231, y: 0.565, w: 0.6, ancla: 0.4 },
      { slug: 'keychron-q3-pro-qmk-keyc1', corto: 'Keychron Q3', x: 0.771, y: 0.578, w: 0.6, ancla: 0.55 },
      { slug: 'sony-wh-1000xm5-sony1', corto: 'WH-1000XM5', x: 0.886, y: 0.708, w: 0.78, ancla: 0.84 },
    ],
  },
};

export const VERTICAL = '(max-aspect-ratio: 1/1)';
