import { useSyncExternalStore } from 'react';
import { Download } from 'lucide-react';
import { alCambiarLaOferta, instalar, leerOferta } from '../lib/instalar';

/** Aparece solo si el navegador puede instalar la tienda. En iPhone se hace con «Compartir → Agregar a inicio». */
export default function BotonInstalar({ className = '' }) {
  const oferta = useSyncExternalStore(alCambiarLaOferta, leerOferta);
  if (!oferta) return null;

  return (
    <button onClick={instalar} className={`boton boton-micro ${className}`}>
      <Download aria-hidden="true" className="size-5" /> Instalar la tienda
    </button>
  );
}
