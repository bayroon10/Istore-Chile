// Un archivo de Excel es un ZIP con documentos XML adentro. Aquí se arma a mano, sin comprimir, para que la planilla
// del panel de prueba salga con los cambios de la visita sin pedirle nada al servidor.

const TIPOS = 'http://schemas.openxmlformats.org/package/2006/content-types';
const RELACIONES = 'http://schemas.openxmlformats.org/package/2006/relationships';
const DOCUMENTO = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
const PLANILLA = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main';
const MIME = 'application/vnd.openxmlformats-officedocument.spreadsheetml';

const escapar = (texto) => texto.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
const celda = (valor) => (typeof valor === 'number' ? `<c><v>${valor}</v></c>` : `<c t="inlineStr"><is><t>${escapar(String(valor))}</t></is></c>`);

const TABLA_CRC = Array.from({ length: 256 }, (_, n) => {
  let valor = n;
  for (let i = 0; i < 8; i += 1) valor = valor & 1 ? 0xedb88320 ^ (valor >>> 1) : valor >>> 1;
  return valor;
});

/** El número de control que ZIP guarda de cada archivo. */
const crc32 = (bytes) => ~bytes.reduce((suma, byte) => TABLA_CRC[(suma ^ byte) & 0xff] ^ (suma >>> 8), -1);

/** Números con el byte menor primero, como los pide ZIP. Cada campo es [valor, cuántos bytes ocupa]. */
const empacar = (...campos) => Uint8Array.from(campos.flatMap(([valor, largo]) => Array.from({ length: largo }, (_, i) => (valor >>> (8 * i)) & 0xff)));

function hacerZip(archivos, type) {
  const texto = new TextEncoder();
  const contenido = [];
  const indice = [];
  let posicion = 0;

  for (const [nombre, xml] of archivos) {
    const ruta = texto.encode(nombre);
    const datos = texto.encode(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?>${xml}`);
    // Versión, opciones, compresión, hora, fecha (el 1 de enero de 1980), control, tamaños y largo del nombre.
    const ficha = empacar([20, 2], [0, 2], [0, 2], [0, 2], [33, 2], [crc32(datos), 4], [datos.length, 4], [datos.length, 4], [ruta.length, 2], [0, 2]);
    contenido.push(empacar([0x04034b50, 4]), ficha, ruta, datos);
    indice.push(empacar([0x02014b50, 4], [20, 2]), ficha, empacar([0, 2], [0, 2], [0, 2], [0, 4], [posicion, 4]), ruta);
    posicion += 30 + ruta.length + datos.length;
  }

  const largo = indice.reduce((suma, parte) => suma + parte.length, 0);
  const cierre = empacar([0x06054b50, 4], [0, 2], [0, 2], [archivos.length, 2], [archivos.length, 2], [largo, 4], [posicion, 4], [0, 2]);
  return new Blob([...contenido, ...indice, cierre], { type });
}

/** Una planilla con estas filas. `anchos` es cuántas letras caben en cada columna. */
export default function crearExcel(filas, { hoja, anchos }) {
  const columnas = anchos.map((ancho, i) => `<col min="${i + 1}" max="${i + 1}" width="${ancho}" customWidth="1"/>`).join('');
  return hacerZip([
    ['[Content_Types].xml', `<Types xmlns="${TIPOS}"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="${MIME}.worksheet+xml"/><Override PartName="/xl/workbook.xml" ContentType="${MIME}.sheet.main+xml"/></Types>`],
    ['_rels/.rels', `<Relationships xmlns="${RELACIONES}"><Relationship Id="rId1" Type="${DOCUMENTO}/officeDocument" Target="xl/workbook.xml"/></Relationships>`],
    ['xl/workbook.xml', `<workbook xmlns="${PLANILLA}" xmlns:r="${DOCUMENTO}"><sheets><sheet name="${escapar(hoja)}" sheetId="1" r:id="rId1"/></sheets></workbook>`],
    ['xl/_rels/workbook.xml.rels', `<Relationships xmlns="${RELACIONES}"><Relationship Id="rId1" Type="${DOCUMENTO}/worksheet" Target="worksheets/sheet1.xml"/></Relationships>`],
    ['xl/worksheets/sheet1.xml', `<worksheet xmlns="${PLANILLA}"><cols>${columnas}</cols><sheetData>${filas.map((fila) => `<row>${fila.map(celda).join('')}</row>`).join('')}</sheetData></worksheet>`],
  ], `${MIME}.sheet`);
}
