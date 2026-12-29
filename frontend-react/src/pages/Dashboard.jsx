import { useCallback } from 'react';
import { Link } from 'react-router-dom';
import ProductoImagen from '../components/ProductoImagen';
import AjusteStock from '../components/terminal/AjusteStock';
import Espera from '../components/terminal/Espera';
import Preguntas from '../components/terminal/Preguntas';
import Salidas from '../components/terminal/Salidas';
import Semana from '../components/terminal/Semana';
import { useCargaDelPanel, usePanel } from '../hooks/usePanel';
import useTituloPagina from '../hooks/useTituloPagina';
import { colorDeCategoria } from '../lib/categorias';
import { formatearPrecio } from '../lib/formato';
import { POCO_STOCK, traerTodo } from '../lib/terminal';

const quedaPoco = ({ stock }) => stock <= POCO_STOCK;

const cargar = async (api) => {
  const [{ kpis }, semana, pedidos, productos, temas] = await Promise.all([
    api.get('/estadisticas'),
    api.get('/admin/stats/sales-trend'),
    api.get('/admin/orders?per_page=100'),
    traerTodo(api, '/products'),
    // Un servidor más antiguo que la página todavía no lo tiene: el resto del panel sirve igual.
    api.get('/admin/stats/santi').then(({ data }) => data).catch(() => null),
  ]);
  // La lista se fija al entrar, para que un producto no desaparezca mientras le cambias el stock.
  const porReponer = productos.filter(quedaPoco).sort((a, b) => a.stock - b.stock).map(({ id }) => id);
  return { kpis, semana, pedidos: pedidos.data, productos, porReponer, temas };
};

/** Separa el número y la unidad: «$768,4» y «millones» cuando la cifra es muy larga. */
const plata = (valor) => (valor < 10_000_000
  ? [formatearPrecio(valor), '']
  : [`$${(valor / 1_000_000).toLocaleString('es-CL', { maximumFractionDigits: 1 })}`, 'millones ']);

function Cifra({ destino, texto, children }) {
  return (
    <li className="relative border-asfalto/25 px-4 py-6 transition-colors even:border-l-2 hover:bg-cal nth-[n+3]:border-t-2 sm:px-6 lg:py-9 xl:nth-[n+2]:border-l-2 xl:nth-[n+3]:border-t-0">
      <Link to={destino} className="outline-offset-[-3px] after:absolute after:inset-0">
        <span className="letrero block text-[clamp(2.1rem,5vw,5.25rem)] whitespace-nowrap">{children}</span>
        <span className="mt-1.5 block font-semibold leading-snug sm:text-lg">{texto}</span>
      </Link>
    </li>
  );
}

export default function Dashboard() {
  useTituloPagina('Terminal');
  const { base } = usePanel();
  const { datos, fallo, cambiar, reintentar } = useCargaDelPanel(cargar);
  const alReponer = useCallback(({ id, stock }) => cambiar((antes) => ({
    ...antes,
    productos: antes.productos.map((p) => (p.id === id ? { ...p, stock } : p)),
  })), [cambiar]);

  if (!datos) return <Espera fallo={fallo} que="el terminal" alReintentar={reintentar} />;
  const { kpis, semana, pedidos, productos, porReponer, temas } = datos;
  const porDespachar = pedidos.filter(({ status }) => status === 'paid' || status === 'processing').length;
  const pocos = productos.filter(quedaPoco).length;
  const unidades = productos.reduce((suma, { stock }) => suma + stock, 0);
  const [vendido, deLoVendido] = plata(kpis.total_revenue);
  const [enBodega, deBodega] = plata(productos.reduce((suma, { price, stock }) => suma + price * stock, 0));

  return (
    <>
      <section aria-label="Pedidos en espera" className="sobre-oscuro bg-asfalto px-3 pb-8 pt-3 sm:px-6 lg:px-12 lg:pb-12 lg:pt-6"><Salidas pedidos={pedidos} /></section>

      <ul aria-label="Resumen" className="solera grid grid-cols-2 lg:pl-6 xl:grid-cols-4">
        <Cifra destino={`${base}/pedidos`} texto={`${deLoVendido}vendidos en ${kpis.total_orders} ${kpis.total_orders === 1 ? 'pedido' : 'pedidos'}`}>{vendido}</Cifra>
        <Cifra destino={`${base}/pedidos`} texto={porDespachar === 1 ? 'pedido por despachar' : 'pedidos por despachar'}>{porDespachar}</Cifra>
        <Cifra destino={`${base}/inventario`} texto={`${deBodega}en bodega, ${unidades.toLocaleString('es-CL')} unidades`}>{enBodega}</Cifra>
        <Cifra destino={`${base}/inventario?quedan=pocos`} texto={pocos === 1 ? 'producto por reponer' : 'productos por reponer'}>{pocos}</Cifra>
      </ul>

      <div className="grid xl:grid-cols-[7fr_5fr]">
        <Semana dias={semana} />

        <section aria-labelledby="reponer" className="bg-papel px-4 py-14 sm:px-6 lg:px-12 lg:py-20">
          <h2 id="reponer" className="letrero text-[clamp(3.4rem,7vw,6.5rem)]">Se acaba</h2>
          {porReponer.length === 0 ? (
            <p className="mt-6 max-w-md text-xl font-medium leading-snug">Todos los productos tienen más de {POCO_STOCK} unidades. No hay nada que reponer.</p>
          ) : (
            <ul className="mt-6 divide-y-2 divide-cemento">
              {porReponer.map((id) => productos.find((p) => p.id === id)).map((p) => (
                <li key={p.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 py-4">
                  <span style={{ background: colorDeCategoria(p.category?.slug) }} className="relative flex h-16 w-[3.2rem] shrink-0 items-center justify-center overflow-hidden">
                    <ProductoImagen src={p.primary_image_url} nombre={p.name} categoria={p.category?.name} className="size-full object-contain" />
                  </span>
                  <p className="min-w-40 flex-1 text-lg font-bold leading-snug">{p.name}<span className="block text-base font-medium text-humo">{p.stock === 0 ? 'Agotado' : p.stock === 1 ? 'Queda 1' : `Quedan ${p.stock}`}</span></p>
                  <AjusteStock producto={p} alGuardar={alReponer} />
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      {temas && <Preguntas temas={temas} />}
    </>
  );
}
