import { useState } from 'react';
import { BatteryCharging, Cable, Cpu, Headphones, Keyboard, Laptop, Package, Smartphone, Watch } from 'lucide-react';

// Servicios que devuelven una foto al azar o un cuadro de relleno, no el producto.
const FOTO_DE_RELLENO = /picsum\.photos|placehold\.co|via\.placeholder\.com/;

const ICONOS = [
  [/audio|headphone/i, Headphones],
  [/laptop|macbook/i, Laptop],
  [/componente/i, Cpu],
  [/perif/i, Keyboard],
  [/iphone|phone/i, Smartphone],
  [/watch/i, Watch],
  [/cable/i, Cable],
  [/charger|cargador/i, BatteryCharging],
];

/** Foto del producto. Si no hay una real o no carga, muestra el ícono de su categoría. */
export default function ProductoImagen({ src, nombre, categoria = '', className = '', iconClassName = 'w-1/2 h-1/2' }) {
  const [fallida, setFallida] = useState(null);

  if (src?.trim() && src !== fallida && !FOTO_DE_RELLENO.test(src)) {
    return <img src={src} alt={nombre} loading="lazy" onError={() => setFallida(src)} className={className} />;
  }

  const Icono = ICONOS.find(([patron]) => patron.test(categoria))?.[1] ?? Package;
  return <Icono role="img" aria-label={`${nombre} (sin foto)`} strokeWidth={1.25} className={`text-urban-blue ${iconClassName}`} />;
}
