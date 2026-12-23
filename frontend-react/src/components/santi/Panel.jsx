import { useNavigate } from 'react-router-dom';
import { Maximize2, MessageSquarePlus, X } from 'lucide-react';
import { mensajesDe, nueva, useSanti } from '../../lib/santi/estado';
import Cabecera from './Cabecera';
import Conversacion from './Conversacion';

const ICONO = { 'aria-hidden': true, className: 'size-5', strokeWidth: 2.5 };
const BOTON = 'flex size-11 cursor-pointer items-center justify-center rounded-chapa transition-colors hover:bg-asfalto/45';

/** El chat que acompaña a la tienda. */
export default function Panel({ viendo, alCerrar, alAbrirProducto }) {
  const navegar = useNavigate();
  const conversando = mensajesDe(useSanti()).length > 0;
  return (
    <>
      <Cabecera viendo={viendo}>
        {conversando && <button onClick={nueva} aria-label="Conversación nueva" title="Conversación nueva" className={BOTON}><MessageSquarePlus {...ICONO} /></button>}
        <button onClick={() => { navegar('/santi'); alCerrar(); }} aria-label="Abrir en pantalla completa" title="Pantalla completa" className={BOTON}><Maximize2 {...ICONO} /></button>
        <button onClick={alCerrar} aria-label="Cerrar asistente de chat" title="Cerrar" className={BOTON}><X {...ICONO} className="size-6" /></button>
      </Cabecera>
      <Conversacion viendo={viendo} alAbrirProducto={alAbrirProducto} alAgregar={alCerrar} />
    </>
  );
}
