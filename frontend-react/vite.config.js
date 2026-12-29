import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import paginasPropias from './scripts/paginas.mjs'
import sinInternet from './scripts/sin-internet.mjs'

// En producción, vercel.json lleva /api y /sanctum al backend. En local lo hace este proxy.
function proxyLocal(mode) {
  const { VITE_API_URL = 'http://localhost:8000/api' } = loadEnv(mode, import.meta.dirname)
  const { origin } = new URL(VITE_API_URL)
  return { '/api': origin, '/sanctum': origin }
}

// https://vite.dev/config/
export default defineConfig(({ command, mode }) => ({
  plugins: [react(), paginasPropias(), sinInternet()],
  server: command === 'serve' ? { proxy: proxyLocal(mode) } : {},
}))
