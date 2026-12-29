// Cada categoría tiene el color de su muro, medido en las fotos.
const MUROS = {
  laptops: '#1f699e',
  componentes: '#b8432f',
  perifericos: '#247e66',
  audio: '#d1527c',
};

export const colorDeCategoria = (slug) => MUROS[slug] ?? '#17756f';
