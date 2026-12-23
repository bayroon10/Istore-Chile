import { useState } from 'react';
import { Package } from 'lucide-react';
import { fotoReferencial, tieneFotoPropia } from '../lib/fotos';
import { tipoDeProducto } from '../lib/tiposProducto';
import ProductoIlustracion from './ProductoIlustracion';

/**
 * Foto del producto. Si no hay una propia o no carga, usa una foto referencial y, si tampoco hay, una ilustración.
 * La foto referencial llena el contenedor, que por eso debe ser `relative`. `tamano` es el ancho en pantalla (atributo sizes).
 */
export default function ProductoImagen({ src, nombre, categoria = '', className = '', tamano = '80px', prioridad = false }) {
  const [fallidas, setFallidas] = useState([]);
  const alFallar = (url) => () => setFallidas((antes) => [...antes, url]);
  const carga = prioridad ? { fetchPriority: 'high' } : { loading: 'lazy' };

  if (tieneFotoPropia(src) && !fallidas.includes(src)) {
    return <img src={src} alt={nombre} {...carga} onError={alFallar(src)} className={className} />;
  }

  const foto = fotoReferencial(nombre);
  if (foto && !fallidas.includes(foto.grande)) {
    return (
      <img
        srcSet={`${foto.chica} 400w, ${foto.grande} 800w`}
        sizes={tamano}
        src={foto.grande}
        alt={`${nombre} (imagen referencial)`}
        {...carga}
        onError={alFallar(foto.grande)}
        className={`${className} absolute inset-0 size-full! max-h-none! max-w-none! rounded-[inherit] object-cover!`}
      />
    );
  }

  const tipo = tipoDeProducto(nombre, categoria);
  return tipo
    ? <ProductoIlustracion tipo={tipo} nombre={nombre} className={className} />
    : <Package role="img" aria-label={`${nombre} (sin foto)`} strokeWidth={1.25} className={`w-1/2 h-1/2 text-urban-blue ${className}`} />;
}
