import { useState } from 'react';
import { Package } from 'lucide-react';
import { tipoDeProducto } from '../lib/tiposProducto';
import ProductoIlustracion from './ProductoIlustracion';

// Servicios que devuelven una foto al azar o un cuadro de relleno, no el producto.
const FOTO_DE_RELLENO = /picsum\.photos|placehold\.co|via\.placeholder\.com/;

/** Foto del producto. Si no hay una real o no carga, muestra una ilustración de lo que es. */
export default function ProductoImagen({ src, nombre, categoria = '', className = '' }) {
  const [fallida, setFallida] = useState(null);

  if (src?.trim() && src !== fallida && !FOTO_DE_RELLENO.test(src)) {
    return <img src={src} alt={nombre} loading="lazy" onError={() => setFallida(src)} className={className} />;
  }

  const tipo = tipoDeProducto(nombre, categoria);
  return tipo
    ? <ProductoIlustracion tipo={tipo} nombre={nombre} className={className} />
    : <Package role="img" aria-label={`${nombre} (sin foto)`} strokeWidth={1.25} className={`w-1/2 h-1/2 text-urban-blue ${className}`} />;
}
