/** Fondo de todo el sitio: luces que se mueven lento y una trama fina. Es solo CSS (ver index.css). */
export default function Fondo() {
  return (
    <div aria-hidden="true" className="fondo">
      <span className="fondo-luz fondo-luz-1" />
      <span className="fondo-luz fondo-luz-2" />
      <span className="fondo-luz fondo-luz-3" />
      <span className="fondo-trama" />
    </div>
  );
}
