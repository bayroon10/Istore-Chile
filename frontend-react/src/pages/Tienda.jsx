import { lazy, useState, useEffect } from 'react'
import { useCart } from '../contexts/CartContext';
import api from '../lib/api';
import { filtrarCopia } from '../lib/catalogo';
import AvisoServidor from '../components/AvisoServidor';
import CargaDiferida from '../components/CargaDiferida';
import Footer from '../components/Footer';
import Portada from '../components/Portada';
import TarjetaProducto from '../components/TarjetaProducto';
import { useDebounce } from '../hooks/useDebounce';

const POR_PAGINA = 12;
// Pausas entre reintentos: el servidor gratuito puede tardar cerca de un minuto en despertar.
const REINTENTOS_MS = [3000, 6000, 12000, 20000, 30000];

const ORDENES = [['', 'Más nuevos'], ['price_asc', 'Menor precio'], ['price_desc', 'Mayor precio']];

const BENEFICIOS = [
  ['Pago con Stripe', 'En modo de prueba: puedes recorrer la compra completa sin gastar.'],
  ['Santi, asistente con IA', 'Busca en el catálogo y compara precios contigo.'],
  ['Bolsa sin registro', 'Agrega productos antes de crear una cuenta.'],
];

// Stripe pesa y solo hace falta al pagar, así que se descarga al abrir el checkout.
const CheckoutPago = lazy(() => import('../components/CheckoutPago'));

function categoriasDeCopia() {
  return [...new Map(filtrarCopia().filter((p) => p.category).map((p) => [p.category.id, p.category])).values()];
}

function rutaProductos(pagina, busqueda, categoria, orden, ofertas) {
  const filtros = new URLSearchParams({ page: pagina, per_page: POR_PAGINA });
  if (busqueda) filtros.set('search', busqueda);
  if (categoria !== 'Todas') filtros.set('category', categoria);
  if (orden) filtros.set('sort', orden);
  if (ofertas) filtros.set('on_sale', '1');
  return `/products?${filtros}`;
}

export default function Tienda() {
  // null: el servidor todavía no responde para estos filtros y se muestra la copia.
  const [productos, setProductos] = useState(null);
  const [categorias, setCategorias] = useState(categoriasDeCopia);
  const [sinServidor, setSinServidor] = useState(false);
  const [busqueda, setBusqueda] = useState('');
  const [categoriaActiva, setCategoriaActiva] = useState('Todas');
  const [orden, setOrden] = useState('');
  const [ofertas, setOfertas] = useState(false);
  const [mostrarCheckout, setMostrarCheckout] = useState(false);

  // Estados de paginación y carga
  const [pagina, setPagina] = useState(1);
  const [hayMas, setHayMas] = useState(false);
  const [cargando, setCargando] = useState(false);

  const [errorAlCargarMas, setErrorAlCargarMas] = useState(false);

  const debouncedSearch = useDebounce(busqueda, 500);

  // Carrito del backend vía CartContext
  const { totalPrice, refreshCart } = useCart();

  // Detectar ?checkout=true en la URL para abrir el modal de checkout si viene redirigido desde CartDrawer
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('checkout') === 'true') {
      setMostrarCheckout(true);
    }
  }, []);

  // 1. Cargar categorías al inicio
  useEffect(() => {
    api.get('/categories?with_count=1')
      .then(res => {
        const conProductos = (res.data ?? []).filter((c) => c.products_count !== 0);
        if (conProductos.length > 0) setCategorias(conProductos);
      })
      .catch(err => {
        console.error('Error cargando categorías:', err);
      });
  }, []);

  // 2. Primera página de cada filtro. Si el servidor no responde, se reintenta solo.
  useEffect(() => {
    let vigente = true;
    let espera;

    const cargar = async (intento) => {
      try {
        const { data, meta } = await api.get(rutaProductos(1, debouncedSearch, categoriaActiva, orden, ofertas));
        if (!vigente) return;
        setProductos(data);
        setHayMas(meta.current_page < meta.last_page);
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
    setHayMas(false);
    // Una respuesta lenta también es el servidor despertando.
    const demora = setTimeout(() => vigente && setSinServidor(true), 4000);
    cargar(0).finally(() => clearTimeout(demora));

    return () => {
      vigente = false;
      clearTimeout(espera);
      clearTimeout(demora);
    };
  }, [debouncedSearch, categoriaActiva, orden, ofertas]);

  const handleCargarMas = async () => {
    const filtros = [debouncedSearch, categoriaActiva, orden, ofertas];
    setCargando(true);
    try {
      const { data, meta } = await api.get(rutaProductos(pagina + 1, ...filtros));
      setProductos((previos) => [...(previos ?? []), ...data]);
      setHayMas(meta.current_page < meta.last_page);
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
  const visibles = productos ?? (sinServidor ? copia : copia.slice(0, POR_PAGINA));

  return (
    <div className="min-h-screen">

      {/* 💳 MODAL DE CHECKOUT (GLASSMORPHISM) */}
      {mostrarCheckout && (
        <div className="fixed inset-0 z-[100] flex overflow-y-auto p-4 backdrop-blur-xl bg-black/60 transition-all duration-300">
          <div className="glass-dark m-auto w-full max-w-md p-6 sm:p-8 rounded-[2.5rem] shadow-neon-glow border border-white/10 animate-in fade-in zoom-in duration-300">
            <div className="text-center mb-8">
              <h2 className="text-3xl font-black text-white mb-2 leading-tight">Checkout Seguro</h2>
              <p className="text-gray-400 text-sm">Completa tu orden con tecnología de encriptación Stripe.</p>
            </div>

            <CargaDiferida alCerrar={() => setMostrarCheckout(false)}>
              <CheckoutPago
                total={totalPrice}
                cerrarModal={() => {
                  // Si el pedido alcanzó a crearse, el servidor ya vació la bolsa.
                  refreshCart();
                  setMostrarCheckout(false);
                }}
                onSuccess={() => {
                  refreshCart();
                  setMostrarCheckout(false);
                }}
              />
            </CargaDiferida>
          </div>
        </div>
      )}

      {/* 🌃 CONTENIDO PRINCIPAL */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-10">

        <Portada />

        {/* 🔍 FILTROS URBANO */}
        <div id="catalogo" className="scroll-mt-16 flex flex-col md:flex-row gap-4 items-center justify-between pt-14 pb-4">
          <div className="w-full md:max-w-md relative group">
            <input
              type="text"
              placeholder="Busca tu equipamiento..."
              aria-label="Buscar productos"
              value={busqueda}
              onChange={(e) => setBusqueda(e.target.value)}
              className="w-full h-14 glass-dark pl-14 pr-6 rounded-2xl outline-none border border-white/5 focus:border-urban-blue/50 focus:shadow-neon-blue transition-all duration-300"
            />
            <span className="absolute left-6 top-1/2 -translate-y-1/2 text-xl opacity-50 group-focus-within:opacity-100 transition-opacity">🔍</span>
          </div>

          <div className="flex gap-2 overflow-x-auto md:flex-wrap md:justify-end w-full md:w-auto pb-4 md:pb-0 no-scrollbar">
            <button
              onClick={() => setCategoriaActiva('Todas')}
              className={`px-6 py-3 rounded-full text-sm font-black transition-smooth whitespace-nowrap border ${categoriaActiva === 'Todas' ? 'bg-urban-blue text-white border-urban-blue shadow-neon-blue' : 'glass border-white/5 text-gray-400 hover:text-white'}`}
            >
              TODAS
            </button>
            {categorias.map(cat => (
              <button
                key={cat.id}
                onClick={() => setCategoriaActiva(cat.slug)}
                className={`px-6 py-3 rounded-full text-sm font-black transition-smooth whitespace-nowrap border ${categoriaActiva === cat.slug ? 'bg-urban-blue text-white border-urban-blue shadow-neon-blue' : 'glass border-white/5 text-gray-400 hover:text-white'}`}
              >
                {cat.name.toUpperCase()}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-end gap-3 pb-6">
          <button
            onClick={() => setOfertas((activas) => !activas)}
            aria-pressed={ofertas}
            className={`h-11 cursor-pointer rounded-full border px-5 text-sm font-bold transition-colors ${ofertas ? 'border-emerald-400 bg-emerald-400 text-black' : 'border-white/15 text-gray-300 hover:border-white/40'}`}
          >
            En oferta
          </button>
          <select
            aria-label="Ordenar productos"
            value={orden}
            onChange={(e) => setOrden(e.target.value)}
            className="h-11 cursor-pointer rounded-full border border-white/15 bg-[#0d0f14] px-5 text-sm font-bold text-gray-300 outline-none transition-colors hover:border-white/40 focus:border-urban-blue"
          >
            {ORDENES.map(([valor, texto]) => <option key={valor} value={valor}>{texto}</option>)}
          </select>
        </div>

        {/* 📦 PRODUCTOS */}
        <div className="pb-20">
          {sinServidor && !productos && <AvisoServidor className="mb-6" />}

          {visibles.length === 0 ? (
            <div className="text-center py-20 rounded-3xl border border-dashed border-white/10 text-gray-300 text-lg">
              {productos ? 'No encontramos productos con esa búsqueda.' : 'Buscando en el catálogo…'}
            </div>
          ) : (
            <div className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3 sm:gap-6">
              {visibles.map((p, i) => <TarjetaProducto key={p.id} producto={p} orden={i % POR_PAGINA} />)}
            </div>
          )}

          {hayMas && (
            <div className="mt-12 text-center">
              {errorAlCargarMas && <p role="alert" className="mb-4 text-sm text-red-400">No pudimos cargar más productos. Inténtalo de nuevo.</p>}
              <button
                onClick={handleCargarMas}
                disabled={cargando}
                className="cursor-pointer rounded-full border border-white/20 px-10 py-4 text-sm font-black transition-colors hover:border-urban-blue hover:bg-urban-blue/20 disabled:cursor-wait disabled:opacity-60"
              >
                {cargando ? 'Cargando…' : 'Cargar más productos'}
              </button>
            </div>
          )}
        </div>

        <section className="grid gap-4 border-t border-white/10 py-12 md:grid-cols-3 md:gap-8">
          {BENEFICIOS.map(([titulo, texto]) => (
            <div key={titulo}>
              <h2 className="font-black">{titulo}</h2>
              <p className="mt-1 text-sm text-gray-400">{texto}</p>
            </div>
          ))}
        </section>

      </div>

      <Footer />
    </div>
  )
}