import { StrictMode, startTransition } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.jsx'
import { AuthProvider } from './contexts/AuthContext'
import { CartProvider } from './contexts/CartContext'
import { prepararAvisos } from './lib/aviso'
import { esperarOferta } from './lib/instalar'
import { guardarLaTienda } from './lib/sinInternet'

prepararAvisos()
esperarOferta()
guardarLaTienda()

// Con startTransition, React arma la tienda por partes y no traba el celular mientras tanto.
startTransition(() => {
  createRoot(document.getElementById('root')).render(
    <StrictMode>
      <AuthProvider>
        <CartProvider>
          <App />
        </CartProvider>
      </AuthProvider>
    </StrictMode>,
  )
})
