/**
 * La primera pantalla viene dibujada en el HTML y se ve antes de poder responder. Un script de esa página anota el último
 * toque (scripts/paginas.mjs), y aquí se cumple cuando la tienda ya partió: todo está en el mismo lugar.
 */
export function repetirToque() {
  document.getElementById('root').onclick = null;
  const { toque } = window;
  if (!toque) return;
  window.toque = null;
  document.elementFromPoint(toque.x - window.scrollX, toque.y - window.scrollY)?.closest('a, button')?.click();
}
