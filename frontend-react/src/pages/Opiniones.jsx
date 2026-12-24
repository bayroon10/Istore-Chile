import { useEffect, useState } from 'react';
import { Link, useOutletContext } from 'react-router-dom';
import Encabezado from '../components/Encabezado';
import PapelOpinion from '../components/PapelOpinion';
import ProductoImagen from '../components/ProductoImagen';
import Espera from '../components/terminal/Espera';
import { useCargaDelPanel, usePanel } from '../hooks/usePanel';
import useTituloPagina from '../hooks/useTituloPagina';
import { avisar } from '../lib/aviso';
import { colorDeCategoria } from '../lib/categorias';
import { haceCuanto, traerTodo } from '../lib/terminal';

// En lo que falta por revisar, primero lo que lleva más tiempo esperando. En lo publicado, lo más nuevo.
const FILTROS = [
  ['revisar', 'Por revisar', (o) => !o.is_approved, (a, b) => new Date(a.updated_at) - new Date(b.updated_at)],
  ['publicadas', 'Publicadas', (o) => o.is_approved, (a, b) => new Date(b.created_at) - new Date(a.created_at)],
];

const cargar = (api) => traerTodo(api, '/admin/reviews');

/** Una opinión como se verá en la tienda, con la compra que la respalda y lo que se puede hacer con ella. */
function Tarjeta({ opinion, ocupada, alDecidir, alBorrar }) {
  const { base } = usePanel();
  const { product: producto, order_number: pedido, is_approved: publicada } = opinion;
  return (
    <article className="grid h-full bg-papel sm:grid-cols-[minmax(0,1fr)_17rem]">
      <div style={{ '--muro': colorDeCategoria(producto.category?.slug) }} className="pared-alta flex items-center overflow-hidden px-5 py-9 sm:px-7">
        <div className="w-full"><PapelOpinion opinion={opinion} /></div>
      </div>
      <div className="flex flex-col gap-4 p-5">
        <div className="flex items-center gap-3">
          <span style={{ background: colorDeCategoria(producto.category?.slug) }} className="relative flex h-16 w-[3.2rem] shrink-0 items-center justify-center overflow-hidden">
            <ProductoImagen src={producto.primary_image_url} nombre={producto.name} categoria={producto.category?.name} className="size-full object-contain" />
          </span>
          <h3 className="min-w-0 font-bold leading-snug"><Link to={`/producto/${producto.slug}#opiniones`} className="hover:underline hover:decoration-2 hover:underline-offset-4">{producto.name}</Link></h3>
        </div>
        <p className="font-medium leading-snug text-humo">
          {pedido ? <Link to={`${base}/pedidos?pedido=${pedido}`} className="enlace text-asfalto">Pedido {pedido}</Link> : 'Sin pedido asociado'}
          {!publicada && <span className="block">Llegó {haceCuanto(opinion.updated_at)}</span>}
        </p>
        <div className="mt-auto flex flex-wrap gap-2">
          <button onClick={() => alDecidir(opinion, !publicada)} disabled={ocupada} className={`boton flex-1 ${publicada ? 'boton-linea' : 'boton-negro'}`}>{publicada ? 'Quitar' : 'Publicar'}<span className="sr-only"> la opinión de {opinion.author ?? 'alguien'}</span></button>
          <button onClick={() => alBorrar(opinion)} disabled={ocupada} className="boton boton-linea">Borrar<span className="sr-only"> la opinión de {opinion.author ?? 'alguien'}</span></button>
        </div>
      </div>
    </article>
  );
}

export default function Opiniones() {
  useTituloPagina('Opiniones');
  const contarPorRevisar = useOutletContext();
  const { api } = usePanel();
  const { datos: opiniones, fallo, cambiar, reintentar } = useCargaDelPanel(cargar);
  const [filtro, setFiltro] = useState('revisar');
  const [ocupada, setOcupada] = useState(null);
  const [aviso, setAviso] = useState(null);
  const porRevisar = opiniones?.filter((o) => !o.is_approved).length;

  useEffect(() => { if (porRevisar !== undefined) contarPorRevisar(porRevisar); }, [porRevisar, contarPorRevisar]);

  // El aviso con «Deshacer» se va solo; un error queda hasta la próxima acción.
  useEffect(() => {
    if (!aviso?.opinion) return undefined;
    const espera = setTimeout(() => setAviso(null), 9000);
    return () => clearTimeout(espera);
  }, [aviso]);

  if (!opiniones) return <Espera fallo={fallo} que="las opiniones" alReintentar={reintentar} />;

  /** Hace un cambio en el servidor. Si la persona cambió o borró su opinión mientras tanto, muestra cómo quedó. */
  const hacer = async ({ id }, accion) => {
    setOcupada(id);
    setAviso(null);
    try {
      await accion();
    } catch (error) {
      const cambio = { 404: 'Su autor borró esta opinión.', 409: 'Esta opinión cambió mientras la leías. Ahora la ves como quedó.' }[error.status];
      if (cambio) await cargar(api).then((nuevas) => cambiar(() => nuevas)).catch(() => {});
      setAviso({ texto: cambio ?? `No se pudo cambiar. ${error.message}` });
    } finally {
      setOcupada(null);
    }
  };

  const decidir = (opinion, publicar, deshaciendo = false) => hacer(opinion, async () => {
    const { data } = await api.put(`/admin/reviews/${opinion.id}`, { is_approved: publicar, updated_at: opinion.updated_at });
    cambiar((antes) => antes.map((o) => (o.id === data.id ? data : o)));
    setAviso({ texto: publicar ? 'Ya está en la tienda' : 'Fuera de la tienda', opinion: deshaciendo ? null : data });
  });

  const borrar = async (opinion) => {
    const { isConfirmed } = await avisar({ title: '¿Borrar esta opinión?', text: 'No se puede recuperar. Quien la escribió puede dejar otra.', icon: 'warning', showCancelButton: true, confirmButtonText: 'Sí, borrar', cancelButtonText: 'Volver' });
    if (!isConfirmed) return;
    await hacer(opinion, async () => {
      await api.delete(`/admin/reviews/${opinion.id}`);
      cambiar((antes) => antes.filter((o) => o.id !== opinion.id));
      setAviso({ texto: 'Opinión borrada' });
    });
  };

  const [, elegido, calza, orden] = FILTROS.find(([clave]) => clave === filtro);
  const visibles = opiniones.filter(calza).sort(orden);

  return (
    <>
      <Encabezado titulo="Opiniones" bajo><p>Las notas bajas también se publican. Lo que no va son los insultos, los datos personales y lo que no habla del producto.</p></Encabezado>

      <div role="group" aria-label="Filtrar las opiniones" className="top-(--barra) z-20 flex gap-1.5 border-b-2 border-cemento-2 bg-cemento px-3 py-3 sm:px-6 lg:sticky lg:px-12">
        {FILTROS.map(([clave, nombre, de]) => (
          <button key={clave} aria-pressed={filtro === clave} onClick={() => setFiltro(clave)} className={`min-h-11 cursor-pointer rounded-chapa px-4 font-bold transition-colors ${filtro === clave ? 'bg-asfalto text-micro' : 'bg-papel hover:bg-micro'}`}>{nombre} ({opiniones.filter(de).length})</button>
        ))}
      </div>

      {visibles.length === 0 ? (
        <div className="px-4 py-24 text-center">
          <p className="letrero text-5xl">{filtro === 'revisar' ? 'Todo revisado' : 'Nada por aquí'}</p>
          <p className="mt-3 text-lg font-medium">{filtro === 'revisar' ? 'Cuando alguien opine de lo que compró, aparece aquí.' : 'Todavía no hay opiniones en la tienda.'}</p>
        </div>
      ) : (
        <>
          <h2 className="sr-only">{elegido}</h2>
          <ul aria-label="Opiniones" className="mx-auto grid max-w-[110rem] gap-6 px-3 py-8 sm:px-6 lg:px-12 lg:py-12 xl:grid-cols-2">
            {visibles.map((opinion) => <li key={opinion.id}><Tarjeta opinion={opinion} ocupada={ocupada === opinion.id} alDecidir={decidir} alBorrar={borrar} /></li>)}
          </ul>
        </>
      )}

      <div role="status" className="pointer-events-none fixed inset-x-0 bottom-5 z-40 flex justify-center px-3">
        {aviso && (
          <p className="tablero pointer-events-auto mx-0! flex items-center gap-5 px-5! py-3! text-base shadow-xl sm:text-lg">
            {aviso.texto}
            {aviso.opinion && <button onClick={() => decidir(aviso.opinion, !aviso.opinion.is_approved, true)} className="cursor-pointer font-extrabold tracking-normal text-cal normal-case underline underline-offset-4">Deshacer</button>}
          </p>
        )}
      </div>
    </>
  );
}
