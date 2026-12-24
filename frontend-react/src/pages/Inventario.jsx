import { useCallback, useMemo, useState } from 'react';
import { FileSpreadsheet, Pencil, Plus, Search } from 'lucide-react';
import { useSearchParams } from 'react-router-dom';
import Encabezado from '../components/Encabezado';
import ProductoImagen from '../components/ProductoImagen';
import AjusteStock from '../components/terminal/AjusteStock';
import Espera from '../components/terminal/Espera';
import FormularioProducto from '../components/terminal/FormularioProducto';
import { useCargaDelPanel, usePanel } from '../hooks/usePanel';
import useTituloPagina from '../hooks/useTituloPagina';
import { avisar } from '../lib/aviso';
import { normalizar } from '../lib/catalogo';
import { colorDeCategoria } from '../lib/categorias';
import { formatearPrecio } from '../lib/formato';
import { POCO_STOCK, traerTodo } from '../lib/terminal';

// `anotado` es el stock que había al elegir el filtro: así una fila no se mueve ni se va mientras la ajustas.
const anotar = (productos) => productos.map((p) => ({ ...p, anotado: p.stock }));

const ORDENES = {
  recientes: ['Más nuevos', () => 0],
  stock: ['Menos stock', (a, b) => a.anotado - b.anotado],
  nombre: ['Nombre', (a, b) => a.name.localeCompare(b.name, 'es')],
  valor: ['Más plata en bodega', (a, b) => b.price * b.anotado - a.price * a.anotado],
};

const cargar = async (api) => {
  const [productos, categorias] = await Promise.all([traerTodo(api, '/products'), api.get('/categories')]);
  return { productos: anotar(productos), categorias: categorias.data ?? [] };
};

function Filtro({ activo, children, ...resto }) {
  return (
    <button aria-pressed={activo} className={`min-h-11 shrink-0 cursor-pointer rounded-chapa px-4 font-bold transition-colors ${activo ? 'bg-asfalto text-micro' : 'bg-papel hover:bg-micro'}`} {...resto}>{children}</button>
  );
}

async function descargarExcel(api) {
  try {
    const url = URL.createObjectURL(await api.archivo('/reports/products'));
    const enlace = document.createElement('a');
    enlace.href = url;
    enlace.download = 'Inventario_iStore.xlsx';
    enlace.click();
    setTimeout(() => URL.revokeObjectURL(url), 10_000);
  } catch {
    avisar({ title: 'No se descargó', text: 'El servidor no pudo crear el Excel. Prueba otra vez en un momento.', icon: 'error' });
  }
}

export default function Inventario() {
  useTituloPagina('Inventario');
  const { api } = usePanel();
  const { datos, fallo, cambiar, reintentar } = useCargaDelPanel(cargar);
  const [parametros] = useSearchParams();
  const [busqueda, setBusqueda] = useState('');
  const [filtro, setFiltro] = useState(parametros.get('quedan') === 'pocos' ? 'pocos' : 'todos');
  const [orden, setOrden] = useState('recientes');
  const [editando, setEditando] = useState(null); // {} es un producto nuevo.
  const [aviso, setAviso] = useState('');

  const productos = datos?.productos;
  const visibles = useMemo(() => {
    const texto = normalizar(busqueda.trim());
    return (productos ?? [])
      .filter((p) => normalizar(p.name).includes(texto) && (filtro === 'todos' || (filtro === 'pocos' ? p.anotado <= POCO_STOCK : p.category?.slug === filtro)))
      .sort(ORDENES[orden][1]);
  }, [productos, busqueda, filtro, orden]);

  const reemplazar = useCallback((producto) => cambiar((antes) => ({
    ...antes,
    productos: antes.productos.some(({ id }) => id === producto.id)
      ? antes.productos.map((p) => (p.id === producto.id ? { ...p, ...producto } : p))
      : [...anotar([producto]), ...antes.productos],
  })), [cambiar]);

  // Con cada filtro u orden nuevo se vuelve a mirar cuánto queda.
  const elegir = (hacer) => {
    cambiar((antes) => ({ ...antes, productos: anotar(antes.productos) }));
    hacer();
  };

  if (!datos) return <Espera fallo={fallo} que="el inventario" alReintentar={reintentar} />;

  const { categorias } = datos;
  const pocos = productos.filter(({ stock }) => stock <= POCO_STOCK).length;
  const unidades = productos.reduce((suma, { stock }) => suma + stock, 0);

  return (
    <>
      <Encabezado titulo="Inventario" bajo>
        <p><b className="text-micro">{productos.length} productos</b> y {unidades.toLocaleString('es-CL')} unidades en bodega.</p>
        <div className="mt-4 flex flex-wrap gap-2.5">
          <button onClick={() => setEditando({})} className="boton boton-micro"><Plus aria-hidden="true" className="size-5" strokeWidth={3} /> Producto nuevo</button>
          <button onClick={() => descargarExcel(api)} className="boton boton-linea"><FileSpreadsheet aria-hidden="true" className="size-5" strokeWidth={2.25} /> Descargar Excel</button>
        </div>
      </Encabezado>

      <div className="top-(--barra) z-20 flex flex-wrap lg:sticky items-center gap-2 border-b-2 border-cemento-2 bg-cemento px-3 py-3 sm:px-6 lg:px-12">
        <label className="relative max-xl:w-full xl:w-72">
          <Search aria-hidden="true" className="absolute left-3.5 top-3 size-5" strokeWidth={2.5} />
          <input type="search" aria-label="Buscar en el inventario" placeholder="Buscar producto" value={busqueda} onChange={(evento) => setBusqueda(evento.target.value)} className="h-11 w-full rounded-chapa bg-papel pl-11 pr-3 font-medium outline-none placeholder:text-humo focus:shadow-[inset_0_0_0_3px_var(--color-asfalto)]" />
        </label>
        <div role="group" aria-label="Filtrar" className="-mx-3 flex min-w-0 flex-1 gap-1.5 overflow-x-auto px-3 [scrollbar-width:none] xl:mx-0 xl:px-0">
          <Filtro activo={filtro === 'todos'} onClick={() => elegir(() => setFiltro('todos'))}>Todos</Filtro>
          {pocos > 0 && <Filtro activo={filtro === 'pocos'} onClick={() => elegir(() => setFiltro('pocos'))}>Quedan pocos ({pocos})</Filtro>}
          {categorias.map(({ slug, name }) => <Filtro key={slug} activo={filtro === slug} onClick={() => elegir(() => setFiltro(slug))}>{name}</Filtro>)}
        </div>
        <label className="flex items-center gap-2 font-medium max-xl:w-full">
          <span className="shrink-0">Ordenar por</span>
          <select value={orden} onChange={(evento) => elegir(() => setOrden(evento.target.value))} className="h-11 min-w-0 cursor-pointer rounded-chapa bg-papel px-3 font-bold max-xl:flex-1">
            {Object.entries(ORDENES).map(([clave, [nombre]]) => <option key={clave} value={clave}>{nombre}</option>)}
          </select>
        </label>
      </div>

      <p role="status" className="bg-verde px-4 py-2.5 text-center font-bold text-cal empty:hidden">{aviso}</p>

      {visibles.length === 0 ? (
        <p className="px-4 py-24 text-center text-xl font-medium">No hay productos con ese nombre o filtro.</p>
      ) : (
        <ul aria-label="Productos" className="divide-y-2 divide-cemento bg-papel">
          {visibles.map((p) => (
            <li key={p.id} className="grid grid-cols-[3.2rem_minmax(0,1fr)_auto] items-center gap-x-4 gap-y-2.5 px-3 py-3 sm:px-6 md:grid-cols-[3.2rem_minmax(0,1fr)_8.5rem_13.5rem_auto] lg:px-12">
              <span style={{ background: colorDeCategoria(p.category?.slug) }} className="relative flex h-16 items-center justify-center overflow-hidden">
                <ProductoImagen src={p.primary_image_url} nombre={p.name} categoria={p.category?.name} className="size-full object-contain" />
              </span>
              <p className="text-lg font-bold leading-snug">{p.name}<span className="block text-base font-medium text-humo">{p.category?.name ?? 'Sin categoría'}</span></p>
              <p className="angosta text-right text-xl leading-tight md:text-left">
                {formatearPrecio(p.price)}
                {p.compare_price > p.price && <s className="block text-sm font-medium text-humo"><span className="sr-only">Antes: </span>{formatearPrecio(p.compare_price)}</s>}
              </p>
              <div className="col-span-2 md:col-span-1"><AjusteStock producto={p} alGuardar={reemplazar} /></div>
              <button onClick={() => setEditando(p)} className="boton boton-linea px-4!"><Pencil aria-hidden="true" className="size-4" strokeWidth={2.5} /> Editar<span className="sr-only"> {p.name}</span></button>
            </li>
          ))}
        </ul>
      )}

      {editando && (
        <FormularioProducto
          producto={editando.id ? editando : null}
          categorias={categorias}
          alCerrar={() => setEditando(null)}
          alGuardar={(guardado) => {
            reemplazar(guardado);
            setAviso(editando.id ? `«${guardado.name}» quedó actualizado.` : `«${guardado.name}» ya está en la tienda.`);
            setEditando(null);
          }}
          alBorrar={({ id, name }) => {
            cambiar((antes) => ({ ...antes, productos: antes.productos.filter((p) => p.id !== id) }));
            setAviso(`«${name}» se borró.`);
            setEditando(null);
          }}
        />
      )}
    </>
  );
}
