import { useEffect, useState } from 'react';
import { ChevronDown, Search } from 'lucide-react';
import { useSearchParams } from 'react-router-dom';
import { useDebounce } from '../../hooks/useDebounce';
import api from '../../lib/api';
import { alternarMuros, filtrarCopia, intercalar } from '../../lib/catalogo';
import { colorDeCategoria } from '../../lib/categorias';
import { abrirSanti } from '../../lib/santi';
import AvisoServidor from '../AvisoServidor';
import TarjetaProducto from '../TarjetaProducto';

// Se pide el catálogo en bloques grandes y se muestra de a poco.
const POR_PEDIDO = 48;
const POR_TANDA = 12;
// Pausas entre reintentos: el servidor gratuito puede tardar cerca de un minuto en despertar.
const REINTENTOS_MS = [3000, 6000, 12000, 20000, 30000];

const ORDENES = [['variado', 'De todo un poco'], ['', 'Más nuevos'], ['price_asc', 'Menor precio'], ['price_desc', 'Mayor precio']];

function categoriasDeCopia() {
  return [...new Map(filtrarCopia().filter((p) => p.category).map((p) => [p.category.id, p.category])).values()];
}

function rutaProductos(pagina, busqueda, categoria, orden, ofertas) {
  const filtros = new URLSearchParams({ page: pagina, per_page: POR_PEDIDO });
  if (busqueda) filtros.set('search', busqueda);
  if (categoria !== 'Todas') filtros.set('category', categoria);
  if (orden && orden !== 'variado') filtros.set('sort', orden);
  if (ofertas) filtros.set('on_sale', '1');
  return `/products?${filtros}`;
}

/** El catálogo con sus filtros. La categoría vive en la dirección (?categoria=audio), así se puede compartir. */
export default function Catalogo() {
  const [parametros, setParametros] = useSearchParams();
  const categoriaActiva = parametros.get('categoria') || 'Todas';

  // null: el servidor todavía no responde para estos filtros y se muestra la copia.
  const [productos, setProductos] = useState(null);
  const [total, setTotal] = useState(null);
  const [categorias, setCategorias] = useState(categoriasDeCopia);
  const [sinServidor, setSinServidor] = useState(false);
  const [busqueda, setBusqueda] = useState('');
  const [orden, setOrden] = useState('variado');
  const [ofertas, setOfertas] = useState(false);

  const [pagina, setPagina] = useState(1);
  const [hayOtraPagina, setHayOtraPagina] = useState(false);
  const [mostrados, setMostrados] = useState(POR_TANDA);
  const [cargando, setCargando] = useState(false);
  const [errorAlCargarMas, setErrorAlCargarMas] = useState(false);

  const debouncedSearch = useDebounce(busqueda, 500);
  const variado = orden === 'variado' && categoriaActiva === 'Todas';

  const elegirCategoria = (slug) => {
    setParametros((actuales) => {
      if (slug === 'Todas') actuales.delete('categoria');
      else actuales.set('categoria', slug);
      return actuales;
    }, { replace: true, preventScrollReset: true, state: { quieto: true } });
  };

  useEffect(() => {
    api.get('/categories?with_count=1')
      .then((res) => {
        const conProductos = (res.data ?? []).filter((c) => c.products_count !== 0);
        if (conProductos.length > 0) setCategorias(conProductos);
      })
      .catch((err) => console.error('Error cargando categorías:', err));
  }, []);

  // Primera página de cada filtro. Si el servidor no responde, se reintenta solo.
  useEffect(() => {
    let vigente = true;
    let respondio = false;
    let espera;

    const cargar = async (intento) => {
      try {
        const { data, meta } = await api.get(rutaProductos(1, debouncedSearch, categoriaActiva, orden, ofertas));
        if (!vigente) return;
        respondio = true;
        setProductos(variado ? intercalar(data) : data);
        setTotal(meta.total ?? null);
        setHayOtraPagina(meta.current_page < meta.last_page);
        setPagina(1);
        setSinServidor(false);
      } catch {
        if (!vigente) return;
        setSinServidor(true);
        if (intento < REINTENTOS_MS.length) {
          espera = setTimeout(() => cargar(intento + 1), REINTENTOS_MS[intento]);
        }
      }
    };

    setProductos(null);
    setTotal(null);
    setHayOtraPagina(false);
    setMostrados(POR_TANDA);
    // Una respuesta lenta también es el servidor despertando.
    const demora = setTimeout(() => vigente && setSinServidor(true), 4000);
    cargar(0).finally(() => clearTimeout(demora));

    const alVolverInternet = () => {
      clearTimeout(espera);
      if (!respondio) cargar(0);
    };
    window.addEventListener('online', alVolverInternet);

    return () => {
      vigente = false;
      window.removeEventListener('online', alVolverInternet);
      clearTimeout(espera);
      clearTimeout(demora);
    };
  }, [debouncedSearch, categoriaActiva, orden, ofertas, variado]);

  const cargarMas = async () => {
    const nuevoTope = mostrados + POR_TANDA;
    if (productos.length >= nuevoTope || !hayOtraPagina) {
      setMostrados(nuevoTope);
      return;
    }
    setCargando(true);
    try {
      const { data, meta } = await api.get(rutaProductos(pagina + 1, debouncedSearch, categoriaActiva, orden, ofertas));
      setProductos((previos) => [...(previos ?? []), ...(variado ? intercalar(data) : data)]);
      setMostrados(nuevoTope);
      setHayOtraPagina(meta.current_page < meta.last_page);
      setPagina(meta.current_page);
      setErrorAlCargarMas(false);
    } catch {
      setErrorAlCargarMas(true);
    } finally {
      setCargando(false);
    }
  };

  const copia = productos ? [] : filtrarCopia({ busqueda: debouncedSearch, categoria: categoriaActiva, orden, ofertas });
  // Sin servidor no hay páginas que pedir, así que la copia se muestra completa.
  const lista = productos?.slice(0, mostrados) ?? (sinServidor ? copia : copia.slice(0, POR_TANDA));
  const visibles = variado ? alternarMuros(lista) : lista;
  const hayMas = productos !== null && (productos.length > mostrados || hayOtraPagina);
  const cuantos = total ?? (productos ? null : copia.length);

  const pestana = (activa) => `h-11 shrink-0 cursor-pointer rounded-chapa px-3.5 text-[0.9375rem] transition-colors ${activa ? 'bg-(--muro) text-cal' : 'text-[#cfc9bb] hover:bg-asfalto-3 hover:text-cal'}`;

  return (
    <section id="catalogo" aria-labelledby="titulo-catalogo" className="sobre-oscuro scroll-mt-(--barra) bg-asfalto-2 text-cal">
      <div className="asfalto flex flex-wrap items-end justify-between gap-x-8 gap-y-2 overflow-hidden px-4 pb-6 pt-14 sm:px-6 sm:pt-20">
        <h2 id="titulo-catalogo" className="letrero pintura text-[clamp(4.2rem,15vw,13rem)] leading-[0.78]!">La cuadra</h2>
        <p className="max-w-sm pb-1 text-base font-medium leading-snug sm:text-lg">
          {cuantos > 0 && <b className="letrero mr-2 align-[-0.08em] text-3xl text-micro">{cuantos}</b>}
          {cuantos === 1 ? 'producto.' : 'productos.'} El color del muro te dice la categoría.
        </p>
      </div>

      <div className="sticky top-(--barra) z-30 border-y border-asfalto-3 bg-asfalto">
        <div className="flex flex-col gap-2 px-3 py-2 sm:px-6 xl:flex-row xl:items-center xl:gap-4">
          <div className="sin-barra -mx-3 flex gap-1 overflow-x-auto px-3 xl:mx-0 xl:px-0">
            <button onClick={() => elegirCategoria('Todas')} aria-pressed={categoriaActiva === 'Todas'} style={{ '--muro': 'var(--color-asfalto-3)' }} className={`angosta ${pestana(categoriaActiva === 'Todas')}`}>TODAS</button>
            {categorias.map((cat) => (
              <button
                key={cat.id}
                onClick={() => elegirCategoria(cat.slug)}
                aria-pressed={categoriaActiva === cat.slug}
                style={{ '--muro': colorDeCategoria(cat.slug) }}
                className={`angosta flex items-center gap-2 ${pestana(categoriaActiva === cat.slug)}`}
              >
                <span aria-hidden="true" className={`size-3 ${categoriaActiva === cat.slug ? 'bg-cal' : 'bg-(--muro)'}`} />
                {cat.name.toUpperCase()}
              </button>
            ))}
          </div>

          <div className="flex flex-1 items-center gap-2 xl:justify-end">
            <label className="flex h-11 min-w-0 flex-1 items-center gap-2 rounded-chapa bg-cal px-3 text-asfalto focus-within:outline-3 focus-within:outline-offset-2 focus-within:outline-micro xl:max-w-72">
              <Search aria-hidden="true" className="size-4.5 shrink-0" strokeWidth={2.5} />
              <input
                type="search"
                placeholder="Busca tu equipamiento..."
                aria-label="Buscar productos"
                value={busqueda}
                onChange={(e) => setBusqueda(e.target.value)}
                className="w-full min-w-0 bg-transparent font-medium outline-none placeholder:text-humo"
              />
            </label>
            <button
              onClick={() => setOfertas((activas) => !activas)}
              aria-pressed={ofertas}
              className={`h-11 shrink-0 cursor-pointer rounded-chapa px-3 text-[0.9375rem] font-bold transition-colors ${ofertas ? 'bg-fluor text-asfalto' : 'bg-asfalto-3 text-cal hover:bg-humo'}`}
            >
              En oferta
            </button>
            <span className="relative shrink-0">
              <select
                aria-label="Ordenar productos"
                value={orden}
                onChange={(e) => setOrden(e.target.value)}
                className="h-11 w-11 cursor-pointer appearance-none rounded-chapa bg-asfalto-3 pl-3 pr-8 text-[0.9375rem] font-bold text-transparent transition-colors hover:bg-humo sm:w-auto sm:text-cal [&>option]:bg-asfalto [&>option]:text-cal"
              >
                {ORDENES.map(([valor, texto]) => <option key={valor} value={valor}>{texto}</option>)}
              </select>
              <ChevronDown aria-hidden="true" className="pointer-events-none absolute right-2.5 top-1/2 size-5 -translate-y-1/2" />
            </span>
          </div>
        </div>
      </div>

      {sinServidor && !productos && <AvisoServidor />}

      {visibles.length === 0 ? (
        <div className="px-6 py-24 text-center">
          <p className="letrero text-4xl sm:text-5xl">{productos ? 'Aquí no hay nada con ese nombre' : 'Buscando en el catálogo…'}</p>
          {productos && busqueda && (
            <button onClick={() => abrirSanti(busqueda)} className="boton boton-micro mt-6">Que Santi busque algo parecido</button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {visibles.map((p, i) => <TarjetaProducto key={p.id} producto={p} orden={i % POR_TANDA} />)}
        </div>
      )}

      {hayMas && (
        <div>
          {errorAlCargarMas && <p role="alert" className="bg-rojo px-4 py-3 text-center font-semibold">No pudimos cargar más productos. Inténtalo de nuevo.</p>}
          <button onClick={cargarMas} disabled={cargando} className="solera letrero block w-full cursor-pointer py-7 text-4xl transition-colors hover:bg-cal disabled:cursor-wait sm:text-6xl">
            {cargando ? 'Cargando…' : 'Cargar más productos'}
          </button>
        </div>
      )}
    </section>
  );
}
