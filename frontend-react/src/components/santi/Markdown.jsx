import { Fragment, useState } from 'react';

// Muestra el formato que usa Santi: negritas, listas, tablas y código. Arma elementos de React y
// nunca HTML, así que nada de lo que llegue escrito se puede ejecutar. Los enlaces quedan como texto.

const EN_LINEA = /(`[^`]+`|\*\*[^*]+\*\*|\*[^*\s][^*]*\*|\[[^\]]+\]\([^)]*\))/;

function enLinea(texto) {
  return texto.split(EN_LINEA).map((parte, i) => {
    if (i % 2 === 0) return parte;
    if (parte.startsWith('`')) return <code key={i} className="rounded-[3px] bg-asfalto/10 px-1.5 py-0.5 text-[0.9em] font-semibold">{parte.slice(1, -1)}</code>;
    if (parte.startsWith('**')) return <strong key={i} className="font-extrabold">{enLinea(parte.slice(2, -2))}</strong>;
    if (parte.startsWith('*')) return <em key={i}>{parte.slice(1, -1)}</em>;
    return parte.match(/\[([^\]]+)\]/)[1];
  });
}

function Codigo({ lenguaje, texto }) {
  const [copiado, setCopiado] = useState(false);
  const copiar = async () => {
    await navigator.clipboard.writeText(texto);
    setCopiado(true);
    setTimeout(() => setCopiado(false), 1500);
  };
  return (
    <div className="sobre-oscuro overflow-hidden rounded-chapa bg-asfalto text-cal">
      <div className="flex items-center justify-between py-1 pl-4 pr-1.5 text-sm font-semibold text-[#cfc9bb]">
        <span>{lenguaje || 'código'}</span>
        <button onClick={copiar} className="min-h-9 cursor-pointer rounded-[4px] px-3 font-bold hover:bg-cal/15 hover:text-cal">{copiado ? 'Copiado' : 'Copiar'}</button>
      </div>
      <pre className="overflow-x-auto px-4 pb-4 pt-1 text-sm leading-relaxed"><code>{texto}</code></pre>
    </div>
  );
}

const celdas = (linea) => linea.replace(/^\||\|$/g, '').split('|').map((celda) => celda.trim());

function Tabla({ lineas }) {
  const [titulos, , ...filas] = lineas.map(celdas);
  return (
    <div className="overflow-x-auto rounded-chapa bg-papel">
      <table className="w-full border-collapse text-left text-[0.9375rem]">
        <thead>
          <tr className="bg-asfalto text-cal">{titulos.map((titulo, i) => <th key={i} className="px-3 py-2 font-bold">{enLinea(titulo)}</th>)}</tr>
        </thead>
        <tbody>
          {filas.map((fila, i) => (
            <tr key={i} className="border-t border-cemento-2">
              {fila.map((celda, j) => <td key={j} className={`px-3 py-2 align-top leading-snug ${j === 0 ? 'font-bold' : ''}`}>{enLinea(celda)}</td>)}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

const ELEMENTO = /^\s*(?:[-*•]|\d+[.)])\s+/;
const ES_TABLA = (linea, siguiente) => linea.includes('|') && /^\s*\|?\s*:?-{2,}/.test(siguiente ?? '');

/** Separa el texto en bloques: código, tablas, listas, títulos y párrafos. */
function enBloques(texto) {
  const lineas = texto.split('\n');
  const bloques = [];
  let i = 0;
  const juntar = (sirve) => {
    const desde = i;
    while (i < lineas.length && sirve(lineas[i], i)) i += 1;
    return lineas.slice(desde, i);
  };

  while (i < lineas.length) {
    const linea = lineas[i];
    if (linea.trim().startsWith('```')) {
      const lenguaje = linea.trim().slice(3).trim();
      i += 1;
      const codigo = juntar((actual) => !actual.trim().startsWith('```'));
      i += 1;
      bloques.push(<Codigo lenguaje={lenguaje} texto={codigo.join('\n')} />);
    } else if (ES_TABLA(linea, lineas[i + 1])) {
      bloques.push(<Tabla lineas={juntar((actual) => actual.includes('|'))} />);
    } else if (ELEMENTO.test(linea)) {
      const Lista = /^\s*\d/.test(linea) ? 'ol' : 'ul';
      const elementos = juntar((actual) => ELEMENTO.test(actual));
      bloques.push(
        <Lista className={`space-y-1.5 pl-5 ${Lista === 'ol' ? 'list-decimal marker:font-extrabold' : 'list-[square] marker:text-micro-2'}`}>
          {elementos.map((elemento, j) => <li key={j} className="pl-1">{enLinea(elemento.replace(ELEMENTO, ''))}</li>)}
        </Lista>,
      );
    } else if (/^#{1,6}\s/.test(linea)) {
      bloques.push(<p className="pt-1 text-lg font-extrabold leading-snug">{enLinea(linea.replace(/^#+\s/, ''))}</p>);
      i += 1;
    } else if (!linea.trim() || /^\s*([-*_])\1{2,}\s*$/.test(linea)) {
      i += 1;
    } else {
      const parrafo = juntar((actual, j) => actual.trim() && !ELEMENTO.test(actual) && !actual.trim().startsWith('```') && !/^#{1,6}\s/.test(actual) && !ES_TABLA(actual, lineas[j + 1]));
      bloques.push(<p>{parrafo.map((parte, j) => <Fragment key={j}>{j > 0 && <br />}{enLinea(parte.replace(/^>\s?/, ''))}</Fragment>)}</p>);
    }
  }
  return bloques;
}

export default function Markdown({ texto, enVivo = false, className = '' }) {
  // Mientras se escribe, una negrita a medio llegar se cierra para que no se vean los asteriscos.
  const completo = enVivo && (texto.match(/\*\*/g) ?? []).length % 2 === 1 ? `${texto.replace(/\*+$/, '')}**` : texto;
  return (
    <div className={`space-y-3 break-words leading-[1.55] ${className}`}>
      {enBloques(completo).map((bloque, i) => <Fragment key={i}>{bloque}</Fragment>)}
    </div>
  );
}
