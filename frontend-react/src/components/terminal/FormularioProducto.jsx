import { useEffect, useRef, useState } from 'react';
import { ImageUp, X } from 'lucide-react';
import { usePanel } from '../../hooks/usePanel';
import Campo from '../Campo';
import TarjetaProducto from '../TarjetaProducto';

const TIPOS = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];
const PESO_MAXIMO = 2 * 1024 * 1024;
const VACIO = { name: '', category_id: '', price: '', compare_price: '', stock: '', description: '' };

const valoresDe = (p) => (p ? {
  name: p.name,
  category_id: p.category?.id ?? '',
  price: p.price,
  compare_price: p.compare_price ?? '',
  stock: p.stock,
  description: p.description ?? '',
} : VACIO);

/** Crea o edita un producto, y muestra al lado cómo se verá en la tienda. */
export default function FormularioProducto({ producto, categorias, alCerrar, alGuardar, alBorrar }) {
  const { api } = usePanel();
  const ventana = useRef(null);
  const [valores, setValores] = useState(() => valoresDe(producto));
  const [originales, setOriginales] = useState(valores);
  const [foto, setFoto] = useState(null);
  const [errores, setErrores] = useState({});
  const [estado, setEstado] = useState('');
  const [porBorrar, setPorBorrar] = useState(false);

  useEffect(() => { ventana.current.showModal(); }, []);
  // La vista previa de la foto ocupa memoria hasta que se suelta.
  useEffect(() => () => { if (foto) URL.revokeObjectURL(foto.url); }, [foto]);

  const alEscribir = (campo) => (evento) => {
    setValores({ ...valores, [campo]: evento.target.value });
    setErrores({ ...errores, [campo]: undefined });
  };

  const elegirFoto = (evento) => {
    const archivo = evento.target.files[0];
    if (!archivo) return;
    const problema = !TIPOS.includes(archivo.type) ? 'Elige una foto JPG, PNG, WebP o GIF.' : archivo.size > PESO_MAXIMO ? 'La foto pesa más de 2 MB.' : undefined;
    setErrores({ ...errores, image: problema });
    setFoto(problema ? null : { archivo, url: URL.createObjectURL(archivo) });
  };

  const enviar = async (evento) => {
    evento.preventDefault();
    // Al editar viaja solo lo que cambió: así no se pisa, por ejemplo, un stock que bajó con una venta.
    const cambios = Object.entries(valores).filter(([campo, valor]) => !producto || String(valor) !== String(originales[campo]));
    if (producto && cambios.length === 0 && !foto) {
      ventana.current.close();
      return;
    }
    setEstado('guardando');
    const cuerpo = new FormData();
    cambios.forEach(([campo, valor]) => cuerpo.append(campo, valor));
    if (producto && cuerpo.has('stock')) cuerpo.append('stock_seen', originales.stock);
    if (foto) cuerpo.append('image', foto.archivo);
    if (producto) cuerpo.append('_method', 'PUT');
    try {
      const { data } = await api.post(producto ? `/products/${producto.id}` : '/products', cuerpo);
      alGuardar(data);
    } catch (error) {
      if (error.data?.code === 'STOCK_CHANGED') setOriginales({ ...originales, stock: error.data.stock });
      const malos = Object.keys(error.data?.errors ?? {});
      setErrores(Object.fromEntries(malos.map((campo) => [campo, 'El servidor no aceptó este dato.'])));
      setEstado(malos.length > 0 ? 'Revisa los datos marcados.' : `No se guardó. ${error.message}`);
    }
  };

  const borrar = async () => {
    if (!porBorrar) {
      setPorBorrar(true);
      return;
    }
    setEstado('guardando');
    try {
      await api.delete(`/products/${producto.id}`);
      alBorrar(producto);
    } catch (error) {
      setPorBorrar(false);
      setEstado(`No se borró. ${error.message}`);
    }
  };

  const campo = (nombre) => ({
    id: `producto-${nombre}`,
    name: nombre,
    value: valores[nombre],
    onChange: alEscribir(nombre),
    error: Boolean(errores[nombre]),
  });
  const ocupado = estado === 'guardando';
  const vista = {
    slug: producto?.slug ?? 'nuevo',
    name: valores.name || 'Nombre del producto',
    price: Number(valores.price) || 0,
    compare_price: Number(valores.compare_price) || 0,
    stock: 1,
    category: categorias.find(({ id }) => String(id) === String(valores.category_id)) ?? producto?.category,
    primary_image_url: foto?.url ?? producto?.primary_image_url,
  };

  return (
    <dialog
      ref={ventana}
      aria-labelledby="titulo-producto"
      onClose={alCerrar}
      onClick={(evento) => evento.target === evento.currentTarget && ventana.current.close()}
      className="cajon m-0 ml-auto h-dvh max-h-none w-[min(54rem,100vw)] max-w-none bg-cemento p-0 text-asfalto backdrop:bg-asfalto/75"
    >
      <form onSubmit={enviar} className="flex h-full flex-col">
        <div className="solera flex items-center justify-between gap-4 px-4 py-4 sm:px-7">
          <h2 id="titulo-producto" className="letrero text-4xl sm:text-5xl">{producto ? 'Editar producto' : 'Producto nuevo'}</h2>
          <button type="button" onClick={() => ventana.current.close()} aria-label="Cerrar" className="flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-chapa hover:bg-asfalto/12"><X aria-hidden="true" className="size-7" strokeWidth={2.5} /></button>
        </div>

        <div className="grid flex-1 content-start gap-x-8 gap-y-8 overflow-y-auto px-4 py-6 sm:px-7 md:grid-cols-[minmax(0,1fr)_15rem]">
          <div className="grid content-start gap-4 sm:grid-cols-2">
            <Campo {...campo('name')} texto="Nombre" required maxLength={255} autoComplete="off" ayuda={errores.name} className="sm:col-span-2" />
            <Campo {...campo('category_id')} texto="Categoría" required opciones={[['', 'Elige una'], ...categorias.map(({ id, name }) => [id, name])]} ayuda={errores.category_id} />
            <Campo {...campo('stock')} texto="Unidades" type="number" min="0" step="1" inputMode="numeric" required ayuda={errores.stock} />
            <Campo {...campo('price')} texto="Precio" type="number" min="0" step="1" inputMode="numeric" required ayuda={errores.price} />
            <Campo {...campo('compare_price')} texto="Precio anterior (opcional)" type="number" min="0" step="1" inputMode="numeric" ayuda={errores.compare_price ?? 'Si es mayor, la tienda muestra el descuento.'} />
            <Campo {...campo('description')} texto="Descripción (opcional)" filas={5} ayuda={errores.description} className="sm:col-span-2" />
            <div className="sm:col-span-2">
              <p className="mb-1.5 text-[0.9375rem] font-bold">Foto (opcional)</p>
              <label className={`relative flex min-h-16 cursor-pointer items-center gap-3 rounded-chapa bg-papel px-4 font-medium transition-colors hover:bg-micro has-focus-visible:outline-3 has-focus-visible:outline-offset-3 has-focus-visible:outline-asfalto ${errores.image ? 'shadow-[inset_0_0_0_3px_var(--color-rojo)]' : 'shadow-[inset_0_0_0_2px_#8b887f]'}`}>
                <ImageUp aria-hidden="true" className="size-6 shrink-0" strokeWidth={2.25} />
                <span className="min-w-0 flex-1 truncate">{foto?.archivo.name ?? (producto?.primary_image_url ? 'Cambiar la foto' : 'Elegir una foto')}</span>
                <input type="file" accept={TIPOS.join(',')} onChange={elegirFoto} aria-label="Foto del producto" className="absolute inset-0 cursor-pointer opacity-0" />
              </label>
              <p role="alert" className="mt-1.5 text-sm font-medium text-rojo empty:hidden">{errores.image}</p>
            </div>
          </div>

          <div className="max-md:-order-1 max-md:hidden">
            <p className="mb-1.5 text-[0.9375rem] font-bold">Así se verá en la tienda</p>
            <div aria-hidden="true" inert className="overflow-hidden rounded-chapa"><TarjetaProducto producto={vista} simple /></div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3 border-t-2 border-cemento-2 px-4 py-4 sm:px-7">
          <button type="submit" disabled={ocupado} className="boton boton-negro min-h-13! px-6! text-lg! max-sm:flex-1 sm:px-8!">{ocupado ? 'Guardando…' : producto ? 'Guardar cambios' : 'Crear producto'}</button>
          {producto && (
            <button type="button" onClick={borrar} onBlur={() => setPorBorrar(false)} disabled={ocupado} className={`boton min-h-13! px-4! ${porBorrar ? 'bg-rojo text-cal' : 'text-rojo hover:bg-rojo/10'}`}>
              {porBorrar ? 'Confirmar: borrar para siempre' : <span>Borrar<span className="max-sm:sr-only"> producto</span></span>}
            </button>
          )}
          <p role="status" className="font-bold text-rojo">{ocupado ? '' : estado}</p>
        </div>
      </form>
    </dialog>
  );
}
