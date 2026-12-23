import { Link } from 'react-router-dom';

export default function Footer() {
  return (
    <footer className="w-full bg-black/40 border-t border-white/5 py-12 px-6 lg:px-10 mt-20 backdrop-blur-md">
      <div className="max-w-7xl mx-auto grid grid-cols-1 md:grid-cols-4 gap-12">

        {/* LOGO & TAGLINE */}
        <div className="space-y-4">
          <div className="flex items-center gap-2">
            <span className="text-2xl font-black tracking-tighter text-white">iStore</span>
          </div>
          <p className="text-gray-400 text-sm font-medium max-w-xs leading-relaxed">
            Laptops, componentes, periféricos y audio.
          </p>
        </div>

        {/* SHOP LINKS */}
        <div className="space-y-4">
          <h5 className="text-xs font-black uppercase tracking-[0.3em] text-urban-blue">Catálogo</h5>
          <ul className="space-y-3">
            <li><Link to="/" className="text-gray-400 hover:text-white text-sm transition-colors font-medium">Todos los Productos</Link></li>
            <li><Link to="/favoritos" className="text-gray-400 hover:text-white text-sm transition-colors font-medium">Tus favoritos</Link></li>
            <li><Link to="/comparar" className="text-gray-400 hover:text-white text-sm transition-colors font-medium">Comparador</Link></li>
          </ul>
        </div>

        {/* SUPPORT LINKS */}
        <div className="space-y-4">
          <h5 className="text-xs font-black uppercase tracking-[0.3em] text-urban-blue">Soporte</h5>
          <ul className="space-y-3">
            <li><Link to="/mi-cuenta" className="text-gray-400 hover:text-white text-sm transition-colors font-medium">Mi Cuenta</Link></li>
            <li><Link to="/privacidad" className="text-gray-400 hover:text-white text-sm transition-colors font-medium">Política de Privacidad</Link></li>
            <li><Link to="/creditos" className="text-gray-400 hover:text-white text-sm transition-colors font-medium">Créditos de imágenes</Link></li>
          </ul>
        </div>

        {/* PROYECTO */}
        <div className="space-y-4">
          <h5 className="text-xs font-black uppercase tracking-[0.3em] text-urban-blue">Proyecto</h5>
          <Link to="/proyecto" className="block text-gray-400 hover:text-white text-sm transition-colors font-medium">Cómo está hecho</Link>
          <a href="https://github.com/Bayroon10/Istore-Chile" target="_blank" rel="noreferrer" className="text-gray-400 hover:text-white text-sm transition-colors font-medium">Ver código en GitHub</a>
          <p className="text-gray-400 text-xs leading-relaxed">Tienda de demostración. Los pagos usan Stripe en modo de prueba y las imágenes son referenciales, hechas con IA.</p>
        </div>

      </div>
    </footer>
  );
}
