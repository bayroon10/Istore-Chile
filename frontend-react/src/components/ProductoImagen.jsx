import { useState } from 'react';
import { Package } from 'lucide-react';
import murales from '../data/murales.json' with { type: 'json' };
import { fotoReferencial, tieneFotoPropia } from '../lib/fotos';
import { tipoDeProducto } from '../lib/tiposProducto';
import ProductoIlustracion from './ProductoIlustracion';

/** Nombre pintado en el muro de la foto. La máscara lo deja detrás del producto. */
function Mural({ lineas, muro }) {
  const mascara = `url(${muro})`;
  return (
    <svg aria-hidden="true" viewBox="0 0 400 500" preserveAspectRatio="none" className="mural" style={{ maskImage: mascara, WebkitMaskImage: mascara }}>
      {lineas.map(([texto, tamano, x, y]) => <text key={y} x={x} y={y} fontSize={tamano}>{texto}</text>)}
    </svg>
  );
}

/**
 * Foto del producto. Si no hay una propia o no carga, usa una foto referencial y, si tampoco hay, una ilustración.
 * La foto referencial llena el contenedor, que por eso debe ser `relative`. `tamano` es el ancho en pantalla (atributo sizes)
 * y `mural`, el slug cuyo nombre se pinta en el muro.
 */
export default function ProductoImagen({ src, nombre, categoria = '', className = '', tamano = '80px', prioridad = false, mural }) {
  const [fallidas, setFallidas] = useState([]);
  // La máscara del nombre pintado es otra descarga: espera a la foto, que solo se baja cuando está por verse.
  const [cargada, setCargada] = useState(prioridad);
  const alFallar = (url) => () => setFallidas((antes) => [...antes, url]);
  const carga = prioridad ? { fetchPriority: 'high', decoding: 'sync' } : { loading: 'lazy' };

  if (tieneFotoPropia(src) && !fallidas.includes(src)) {
    return <img src={src} alt={nombre} {...carga} onError={alFallar(src)} className={className} />;
  }

  const foto = fotoReferencial(nombre);
  if (foto && !fallidas.includes(foto.grande)) {
    return (
      <>
        <img
          srcSet={`${foto.chica} 400w, ${foto.grande} 800w`}
          sizes={tamano}
          src={foto.grande}
          alt={`${nombre} (imagen referencial)`}
          {...carga}
          onLoad={() => setCargada(true)}
          onError={alFallar(foto.grande)}
          className={`${className} foto-referencial absolute inset-0 size-full! max-h-none! max-w-none! rounded-[inherit] object-cover!`}
        />
        {cargada && murales[mural] && <Mural lineas={murales[mural]} muro={foto.muro} />}
      </>
    );
  }

  const tipo = tipoDeProducto(nombre, categoria);
  return tipo
    ? <ProductoIlustracion tipo={tipo} nombre={nombre} className={className} />
    : <Package role="img" aria-label={`${nombre} (sin foto)`} strokeWidth={1.25} className={`size-1/2 text-cal ${className}`} />;
}
