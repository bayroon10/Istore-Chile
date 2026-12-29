/**
 * La primera pantalla viene dibujada en el HTML y se ve antes de poder responder. Un script de esa página anota el último
 * toque (scripts/paginas.mjs), y aquí se cumple cuando la tienda ya partió: todo está en el mismo lugar.
 *
 * Solo cuenta lo que ya se veía: el botón de Santi, por ejemplo, aparece después y nadie quiso tocarlo.
 */
export function repetirToque() {
  document.getElementById('root').onclick = null;
  const { toque } = window;
  if (!toque) return;
  window.toque = null;
  document.elementFromPoint(toque.x - window.scrollX, toque.y - window.scrollY)?.closest(':is(header, main) :is(a, button)')?.click();
}
