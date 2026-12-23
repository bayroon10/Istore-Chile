/** Avisa que se está viendo la copia guardada del catálogo y no los datos del servidor. */
export default function AvisoServidor({ className = '' }) {
  return (
    <p role="status" className={`flex items-start gap-3 bg-cal px-4 py-3 text-sm font-medium text-asfalto ${className}`}>
      <span className="mt-1.5 size-2.5 shrink-0 rounded-full bg-[#d97706] motion-safe:animate-pulse" />
      El servidor está despertando. Mientras tanto ves una copia del catálogo: el precio y el stock se confirman cuando responda.
    </p>
  );
}
