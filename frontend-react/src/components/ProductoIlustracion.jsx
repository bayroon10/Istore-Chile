import { useId } from 'react';

const ACENTOS = ['#3b82f6', '#22d3ee', '#8b5cf6', '#10b981', '#f59e0b', '#f43f5e'];
const CUERPO_CLARO = /macbook|airpods|superlight|spectre|surface|benq|swift|gram|buds|momentum/i;

const acentoDe = (nombre) => ACENTOS[[...nombre].reduce((suma, letra) => suma + letra.charCodeAt(0), 0) % ACENTOS.length];

const repetir = (n, dibujar) => Array.from({ length: n }, (_, i) => dibujar(i));

function Ventilador({ x, y, r, c }) {
  return (
    <g>
      <circle cx={x} cy={y} r={r} fill="#07080b" stroke={c.acento} strokeOpacity=".7" strokeWidth="1.5" />
      {repetir(9, (i) => (
        <path key={i} d={`M${x} ${y - r * 0.25} Q${x + r * 0.55} ${y - r * 0.55} ${x + r * 0.3} ${y - r * 0.88} Q${x - r * 0.1} ${y - r * 0.75} ${x} ${y - r * 0.25}`} fill="#4b5262" transform={`rotate(${i * 40} ${x} ${y})`} />
      ))}
      <circle cx={x} cy={y} r={r * 0.26} fill="#1c1f27" stroke="#5b6375" />
    </g>
  );
}

function Pantalla({ x, y, ancho, alto, c }) {
  return (
    <g>
      <rect x={x} y={y} width={ancho} height={alto} rx="3" fill={c.pantalla} />
      <path d={`M${x} ${y + alto * 0.75} Q${x + ancho * 0.3} ${y + alto * 0.35} ${x + ancho * 0.55} ${y + alto * 0.65} T${x + ancho} ${y + alto * 0.35} V${y + alto} H${x} Z`} fill={c.acento} opacity=".55" />
      <path d={`M${x} ${y + alto * 0.95} Q${x + ancho * 0.4} ${y + alto * 0.55} ${x + ancho * 0.7} ${y + alto * 0.8} T${x + ancho} ${y + alto * 0.65} V${y + alto} H${x} Z`} fill="#fff" opacity=".18" />
      <path d={`M${x} ${y} H${x + ancho * 0.45} L${x + ancho * 0.2} ${y + alto} H${x} Z`} fill="#fff" opacity=".06" />
    </g>
  );
}

// Lienzo de 240 × 180. `c` trae los colores: cuerpo, borde, acento y pantalla.
const DIBUJOS = {
  laptop: (c) => (
    <>
      <rect x="48" y="30" width="144" height="98" rx="7" fill={c.cuerpo} stroke={c.borde} />
      <Pantalla x={54} y={36} ancho={132} alto={84} c={c} />
      <path d="M40 128 H200 L216 146 Q217 151 211 151 H29 Q23 151 24 146 Z" fill={c.cuerpo} stroke={c.borde} />
      <path d="M52 132 H188 L194 140 H46 Z" fill="#0a0b0f" opacity=".75" />
      <path d="M100 143 H140 L142 148 H98 Z" fill="#000" opacity=".25" />
    </>
  ),
  monitor: (c) => (
    <>
      <path d="M108 126 H132 L136 152 H104 Z" fill={c.cuerpo} stroke={c.borde} />
      <rect x="78" y="150" width="84" height="7" rx="3.5" fill={c.cuerpo} stroke={c.borde} />
      <rect x="28" y="24" width="184" height="106" rx="7" fill={c.cuerpo} stroke={c.borde} />
      <Pantalla x={33} y={29} ancho={174} alto={92} c={c} />
    </>
  ),
  curvo: (c) => (
    <>
      <path d="M120 112 L84 154 M120 112 L156 154" stroke={c.borde} strokeWidth="7" strokeLinecap="round" />
      <path d="M12 42 Q120 66 228 42 V116 Q120 134 12 116 Z" fill={c.cuerpo} stroke={c.borde} />
      <path d="M17 48 Q120 71 223 48 V111 Q120 127 17 111 Z" fill={c.pantalla} />
      <path d="M17 92 Q70 66 120 94 T223 74 V111 Q120 127 17 111 Z" fill={c.acento} opacity=".55" />
      <path d="M17 106 Q90 86 150 108 T223 96 V111 Q120 127 17 111 Z" fill="#fff" opacity=".18" />
    </>
  ),
  brazo: (c) => (
    <>
      <rect x="112" y="60" width="16" height="92" rx="6" fill={c.cuerpo} stroke={c.borde} />
      <rect x="88" y="150" width="64" height="8" rx="4" fill={c.cuerpo} stroke={c.borde} />
      <path d="M120 92 L62 76 M120 92 L178 76" stroke={c.borde} strokeWidth="9" strokeLinecap="round" />
      {[14, 130].map((x) => (
        <g key={x}>
          <rect x={x} y="26" width="96" height="62" rx="5" fill={c.cuerpo} stroke={c.borde} />
          <Pantalla x={x + 4} y={30} ancho={88} alto={54} c={c} />
        </g>
      ))}
      <circle cx="120" cy="92" r="9" fill={c.acento} />
    </>
  ),
  audifonos: (c) => (
    <>
      <path d="M58 112 V92 A62 62 0 0 1 182 92 V112" fill="none" stroke={c.borde} strokeWidth="15" />
      <path d="M58 112 V92 A62 62 0 0 1 182 92 V112" fill="none" stroke={c.cuerpo} strokeWidth="12" />
      <path d="M72 58 A58 58 0 0 1 168 58" fill="none" stroke={c.acento} strokeWidth="3" strokeLinecap="round" />
      {[1, -1].map((lado) => (
        <g key={lado} transform={lado === 1 ? undefined : 'translate(240 0) scale(-1 1)'}>
          <rect x="68" y="92" width="20" height="58" rx="10" fill="#0a0b0f" stroke={c.borde} />
          <rect x="38" y="88" width="34" height="66" rx="16" fill={c.cuerpo} stroke={c.borde} />
          <rect x="46" y="102" width="4" height="38" rx="2" fill={c.acento} />
        </g>
      ))}
    </>
  ),
  buds: (c) => (
    <>
      <rect x="66" y="88" width="108" height="66" rx="26" fill={c.cuerpo} stroke={c.borde} />
      <path d="M66 112 H174" stroke="#000" strokeOpacity=".25" strokeWidth="2" />
      <circle cx="120" cy="128" r="3.5" fill={c.acento} />
      {[1, -1].map((lado) => (
        <g key={lado} transform={lado === 1 ? 'rotate(-10 88 60)' : 'translate(240 0) scale(-1 1) rotate(-10 88 60)'}>
          <rect x="84" y="48" width="12" height="46" rx="6" fill={c.cuerpo} stroke={c.borde} />
          <ellipse cx="86" cy="46" rx="20" ry="17" fill={c.cuerpo} stroke={c.borde} />
          <ellipse cx="72" cy="48" rx="8" ry="10" fill="#1c1f27" />
          <rect x="88.5" y="66" width="3" height="16" rx="1.5" fill={c.acento} />
        </g>
      ))}
    </>
  ),
  microfono: (c) => (
    <>
      <path d="M74 62 V84 A46 46 0 0 0 166 84 V62" fill="none" stroke={c.borde} strokeWidth="7" strokeLinecap="round" />
      <path d="M120 128 V148" stroke={c.borde} strokeWidth="9" />
      <rect x="80" y="146" width="80" height="10" rx="5" fill={c.cuerpo} stroke={c.borde} />
      <rect x="90" y="18" width="60" height="98" rx="26" fill={c.cuerpo} stroke={c.borde} />
      <path d="M90 66 V44 A26 26 0 0 1 116 18 H124 A26 26 0 0 1 150 44 V66 Z" fill="#0a0b0f" />
      {repetir(5, (i) => <path key={i} d={`M95 ${32 + i * 8} H145`} stroke="#5b6375" strokeWidth="2" strokeDasharray="3 3" />)}
      <path d="M90 68 H150" stroke={c.acento} strokeWidth="4" />
      <circle cx="120" cy="92" r="8" fill="#0a0b0f" stroke={c.acento} strokeWidth="2" />
    </>
  ),
  inalambrico: (c) => (
    <>
      {[[34, 70], [90, 40], [146, 70]].map(([x, y], i) => (
        <g key={x}>
          <rect x={x} y={y} width="60" height="68" rx="11" fill={c.cuerpo} stroke={c.borde} />
          {i === 1
            ? <><rect x={x + 9} y={y + 11} width="42" height="26" rx="3" fill={c.pantalla} />{repetir(6, (n) => <rect key={n} x={x + 13 + n * 6} y={y + 31 - (n % 3) * 5} width="3" height={3 + (n % 3) * 5} fill={c.acento} />)}</>
            : <circle cx={x + 30} cy={y + 24} r="11" fill="#0a0b0f" stroke="#5b6375" strokeDasharray="2 2" strokeWidth="2" />}
          <circle cx={x + 30} cy={y + 54} r="3" fill={c.acento} />
        </g>
      ))}
    </>
  ),
  interfaz: (c) => (
    <>
      <rect x="22" y="56" width="196" height="84" rx="10" fill="#b91c1c" stroke="#ef4444" />
      <rect x="30" y="64" width="180" height="68" rx="5" fill="#101217" />
      {[54, 96].map((x) => (
        <g key={x}>
          <circle cx={x} cy="110" r="13" fill="#22252e" stroke="#6b7280" strokeWidth="2" />
          <circle cx={x} cy="110" r="5" fill="#050608" />
          <circle cx={x} cy="80" r="8" fill="#2d313c" stroke={c.acento} strokeWidth="2" />
        </g>
      ))}
      <circle cx="152" cy="98" r="21" fill="#2d313c" stroke="#6b7280" strokeWidth="2" />
      <path d="M152 98 L163 84" stroke="#fff" strokeWidth="3" strokeLinecap="round" />
      <circle cx="193" cy="110" r="8" fill="#22252e" stroke="#6b7280" strokeWidth="2" />
      <circle cx="193" cy="80" r="3" fill="#22c55e" />
    </>
  ),
  mouse: (c) => (
    <>
      <path d="M120 22 C158 22 170 54 170 92 C170 134 150 160 120 160 C90 160 70 134 70 92 C70 54 82 22 120 22 Z" fill={c.cuerpo} stroke={c.borde} />
      <path d="M120 24 V82 M71 86 Q120 98 169 86" fill="none" stroke="#000" strokeOpacity=".35" strokeWidth="2" />
      <rect x="113" y="40" width="14" height="30" rx="7" fill="#0a0b0f" />
      <rect x="117" y="46" width="6" height="18" rx="3" fill={c.acento} />
      <path d="M73 98 Q70 116 80 134" fill="none" stroke="#0a0b0f" strokeWidth="6" strokeLinecap="round" />
      <circle cx="120" cy="134" r="6" fill={c.acento} opacity=".8" />
      <path d="M92 40 Q80 58 79 84" fill="none" stroke="#fff" strokeOpacity=".3" strokeWidth="4" strokeLinecap="round" />
    </>
  ),
  teclado: (c) => (
    <>
      <rect x="14" y="48" width="212" height="92" rx="9" fill={c.cuerpo} stroke={c.borde} />
      {repetir(4, (fila) => repetir(13, (i) => (
        <rect key={`${fila}-${i}`} x={22 + i * 15.2} y={56 + fila * 16} width="12.5" height="13" rx="2.5" fill={(fila + i) % 11 === 0 ? c.acento : '#4b5262'} stroke="#0a0b0f" />
      )))}
      <rect x="22" y="120" width="42" height="13" rx="2.5" fill="#4b5262" />
      <rect x="68" y="120" width="88" height="13" rx="2.5" fill="#5b6375" />
      <rect x="160" y="120" width="57" height="13" rx="2.5" fill="#4b5262" />
    </>
  ),
  botonera: (c) => (
    <>
      <path d="M40 146 H200 L210 158 H30 Z" fill="#101217" stroke={c.borde} />
      <rect x="26" y="26" width="188" height="122" rx="12" fill={c.cuerpo} stroke={c.borde} />
      {repetir(4, (fila) => repetir(6, (i) => (
        <g key={`${fila}-${i}`}>
          <rect x={36 + i * 28.5} y={36 + fila * 26} width="24" height="21" rx="4" fill={ACENTOS[(fila * 2 + i) % ACENTOS.length]} opacity=".85" />
          <circle cx={48 + i * 28.5} cy={46.5 + fila * 26} r="4.5" fill="#fff" opacity=".8" />
        </g>
      )))}
    </>
  ),
  camara: (c) => (
    <>
      <path d="M104 118 H136 L144 146 H96 Z" fill="#101217" stroke={c.borde} />
      <rect x="76" y="144" width="88" height="10" rx="5" fill={c.cuerpo} stroke={c.borde} />
      <rect x="50" y="34" width="140" height="88" rx="18" fill={c.cuerpo} stroke={c.borde} />
      <circle cx="120" cy="78" r="35" fill="#0a0b0f" stroke="#5b6375" strokeWidth="3" />
      <circle cx="120" cy="78" r="23" fill={c.pantalla} stroke={c.acento} strokeWidth="2" />
      <circle cx="120" cy="78" r="10" fill="#050608" />
      <ellipse cx="110" cy="67" rx="7" ry="4" fill="#fff" opacity=".6" transform="rotate(-35 110 67)" />
      <circle cx="173" cy="50" r="3.5" fill="#22c55e" />
    </>
  ),
  tableta: (c) => (
    <>
      <rect x="24" y="36" width="192" height="112" rx="10" fill={c.cuerpo} stroke={c.borde} />
      <rect x="56" y="46" width="150" height="92" rx="4" fill="#0a0b0f" stroke={c.acento} strokeOpacity=".5" />
      <circle cx="40" cy="92" r="9" fill="none" stroke={c.acento} strokeWidth="2.5" />
      {[56, 70, 112, 126].map((y) => <rect key={y} x="34" y={y} width="12" height="8" rx="2" fill="#4b5262" />)}
      <path d="M78 116 C98 66 118 128 146 84" fill="none" stroke={c.acento} strokeWidth="4" strokeLinecap="round" />
      <path d="M146 84 L152 72 L200 16 L208 23 L160 79 Z" fill="#6b7280" stroke="#9ca3af" />
    </>
  ),
  gpu: (c) => (
    <>
      <path d="M18 42 V150" stroke="#9ca3af" strokeWidth="6" strokeLinecap="round" />
      <rect x="22" y="46" width="200" height="88" rx="9" fill={c.cuerpo} stroke={c.borde} />
      <path d="M58 134 H152 V144 H58 Z" fill="#d4a017" />
      {repetir(12, (i) => <path key={i} d={`M${65 + i * 7.5} 135 V144`} stroke="#101217" />)}
      {[58, 122, 186].map((x) => <Ventilador key={x} x={x} y={90} r={28} c={c} />)}
      <path d="M34 51 H210" stroke={c.acento} strokeWidth="3" strokeLinecap="round" />
    </>
  ),
  cpu: (c) => (
    <>
      <rect x="54" y="24" width="132" height="132" rx="7" fill="#14532d" stroke="#22c55e" strokeOpacity=".5" />
      {repetir(11, (i) => (
        <g key={i} fill="#d4a017">
          <rect x={62 + i * 11} y="27" width="5" height="5" /><rect x={62 + i * 11} y="148" width="5" height="5" />
          <rect x="57" y={32 + i * 11} width="5" height="5" /><rect x="178" y={32 + i * 11} width="5" height="5" />
        </g>
      ))}
      <rect x="72" y="42" width="96" height="96" rx="9" fill={c.metal} stroke="#e5e7eb" />
      <rect x="94" y="64" width="52" height="52" rx="5" fill="none" stroke={c.acento} strokeWidth="4" />
      <path d="M108 90 H132 M120 78 V102" stroke={c.acento} strokeWidth="5" strokeLinecap="round" />
    </>
  ),
  ram: (c) => (
    <>
      {[[0, 0], [16, 34]].map(([x, y]) => (
        <g key={y} transform={`translate(${x} ${y})`}>
          <rect x="18" y="92" width="188" height="16" rx="2" fill="#14532d" />
          {repetir(24, (i) => <rect key={i} x={22 + i * 7.6} y="98" width="5" height="10" fill="#d4a017" />)}
          <path d="M14 46 L34 34 H190 L210 46 V94 H14 Z" fill={c.cuerpo} stroke={c.borde} />
          <path d="M16 46 L35 36 H189 L208 46 Z" fill={c.arcoiris} />
          <path d="M44 84 L70 54 H96 L70 84 Z M104 84 L130 54 H140 L114 84 Z" fill={c.acento} opacity=".7" />
        </g>
      ))}
    </>
  ),
  ssd: (c) => (
    <g transform="rotate(-14 120 92)">
      <rect x="18" y="64" width="204" height="54" rx="4" fill="#101217" stroke={c.borde} />
      {repetir(9, (i) => <rect key={i} x="14" y={68 + i * 5.2} width="12" height="3.2" fill="#d4a017" />)}
      <rect x="36" y="71" width="42" height="40" rx="3" fill={c.cuerpo} stroke={c.borde} />
      <rect x="86" y="71" width="54" height="40" rx="3" fill={c.cuerpo} stroke={c.borde} />
      <rect x="147" y="71" width="54" height="40" rx="3" fill={c.cuerpo} stroke={c.borde} />
      <path d="M94 91 H132 M155 91 H193" stroke={c.acento} strokeWidth="5" strokeLinecap="round" />
      <path d="M222 82 A9 9 0 0 0 222 100" fill="#050608" />
    </g>
  ),
  placa: (c) => (
    <>
      <rect x="44" y="14" width="152" height="150" rx="6" fill="#12151c" stroke={c.borde} />
      <path d="M50 20 H86 V84 H50 Z" fill={c.cuerpo} stroke={c.borde} />
      <path d="M55 28 L80 78 M55 48 L70 78" stroke={c.acento} strokeWidth="3" />
      <rect x="94" y="32" width="44" height="44" rx="3" fill="#9ca3af" stroke="#e5e7eb" />
      <rect x="102" y="40" width="28" height="28" rx="2" fill="#4b5262" />
      {repetir(4, (i) => <rect key={i} x={148 + i * 10} y="24" width="6" height="66" rx="1.5" fill={i % 2 ? '#4b5262' : c.acento} />)}
      {[102, 126, 148].map((y, i) => <rect key={y} x="54" y={y} width="88" height="8" rx="2" fill={i === 0 ? '#9ca3af' : '#4b5262'} />)}
      <rect x="150" y="104" width="38" height="50" rx="4" fill={c.cuerpo} stroke={c.borde} />
      <path d="M158 144 L180 114" stroke={c.acento} strokeWidth="4" strokeLinecap="round" />
    </>
  ),
  fuente: (c) => (
    <>
      <path d="M34 50 L58 28 H210 L190 50 Z" fill="#2d313c" stroke={c.borde} />
      <path d="M190 50 L210 28 V126 L190 150 Z" fill="#101217" stroke={c.borde} />
      <rect x="34" y="50" width="156" height="100" rx="3" fill={c.cuerpo} stroke={c.borde} />
      <Ventilador x={98} y={100} r={42} c={c} />
      <path d="M56 100 H140 M98 58 V142" stroke="#6b7280" strokeWidth="2" />
      {[66, 88, 110].map((y) => <rect key={y} x="152" y={y} width="28" height="14" rx="2" fill="#0a0b0f" stroke="#5b6375" />)}
      <circle cx="166" cy="137" r="4" fill={c.acento} />
    </>
  ),
  disipador: (c) => (
    <>
      {[64, 88, 152, 176].map((x) => <path key={x} d={`M${x} 26 V138`} stroke="#b87333" strokeWidth="5" />)}
      {[36, 128].map((x) => (
        <g key={x}>
          <rect x={x} y="32" width="76" height="98" rx="3" fill={c.cuerpo} stroke={c.borde} />
          {repetir(12, (i) => <path key={i} d={`M${x + 2} ${39 + i * 7.8} H${x + 74}`} stroke="#000" strokeOpacity=".45" strokeWidth="2" />)}
        </g>
      ))}
      <Ventilador x={120} y={80} r={44} c={c} />
      <rect x="86" y="138" width="68" height="16" rx="3" fill={c.metal} />
    </>
  ),
};

/** Dibujo propio del tipo de producto, para los que todavía no tienen foto. */
export default function ProductoIlustracion({ tipo, nombre, className = '' }) {
  const id = useId();
  const claro = CUERPO_CLARO.test(nombre);
  const c = {
    acento: acentoDe(nombre),
    borde: claro ? '#f3f4f6' : '#6b7280',
    cuerpo: `url(#${id}-cuerpo)`,
    pantalla: `url(#${id}-pantalla)`,
    metal: `url(#${id}-metal)`,
    arcoiris: `url(#${id}-arcoiris)`,
  };

  return (
    <svg role="img" aria-label={`${nombre} (ilustración)`} viewBox="0 0 240 180" width="100%" height="100%" className={className}>
      <defs>
        <linearGradient id={`${id}-cuerpo`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor={claro ? '#f3f4f6' : '#4b5262'} />
          <stop offset="1" stopColor={claro ? '#9ca3af' : '#1c1f27'} />
        </linearGradient>
        <linearGradient id={`${id}-pantalla`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#0b1020" />
          <stop offset="1" stopColor={c.acento} stopOpacity=".75" />
        </linearGradient>
        <linearGradient id={`${id}-metal`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#f3f4f6" />
          <stop offset="1" stopColor="#8b93a3" />
        </linearGradient>
        <linearGradient id={`${id}-arcoiris`}>
          {ACENTOS.map((color, i) => <stop key={color} offset={i / (ACENTOS.length - 1)} stopColor={color} />)}
        </linearGradient>
        <radialGradient id={`${id}-luz`}>
          <stop offset="0" stopColor={c.acento} stopOpacity=".38" />
          <stop offset="1" stopColor={c.acento} stopOpacity="0" />
        </radialGradient>
      </defs>
      <ellipse cx="120" cy="92" rx="120" ry="88" fill={`url(#${id}-luz)`} />
      <ellipse cx="120" cy="164" rx="84" ry="7" fill="#000" opacity=".5" />
      {DIBUJOS[tipo](c)}
    </svg>
  );
}
