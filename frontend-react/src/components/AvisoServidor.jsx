/** Avisa que se está viendo la copia guardada del catálogo y no los datos del servidor. */
export default function AvisoServidor({ className = '' }) {
  return (
    <p role="status" className={`flex items-center gap-3 rounded-2xl border border-amber-400/20 bg-amber-400/5 px-4 py-3 text-sm text-amber-200 ${className}`}>
      <span className="h-2 w-2 shrink-0 rounded-full bg-amber-400 motion-safe:animate-pulse" />
      El servidor está despertando. Mientras tanto ves una copia del catálogo: el precio y el stock se confirman cuando responda.
    </p>
  );
}
