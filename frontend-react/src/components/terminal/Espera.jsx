/** Lo que se ve mientras llegan los datos, o si no llegaron. */
export default function Espera({ fallo, que, alReintentar }) {
  if (fallo) {
    return (
      <div role="alert" className="px-4 py-24 text-center">
        <h1 className="letrero text-5xl">No llegó</h1>
        <p className="mt-3 text-lg font-medium">No pudimos cargar {que}. El servidor puede estar despertando.</p>
        <button onClick={alReintentar} className="boton boton-negro mt-6">Reintentar</button>
      </div>
    );
  }
  return (
    <p role="status" className="flex items-center justify-center gap-3 px-4 py-24 text-lg font-bold">
      <span className="size-7 animate-spin rounded-full border-4 border-current border-t-transparent" /> Cargando {que}…
    </p>
  );
}
