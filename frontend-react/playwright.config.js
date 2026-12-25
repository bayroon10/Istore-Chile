import process from 'node:process'
import { defineConfig } from '@playwright/test'

// PW_CHANNEL=msedge usa el Edge instalado; sin él se usa el Chromium de Playwright.
export default defineConfig({
  testDir: './e2e',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  use: {
    actionTimeout: 10_000,
    baseURL: 'http://127.0.0.1:4173',
    channel: process.env.PW_CHANNEL || undefined,
    // Guardada en el navegador, la tienda contestaría antes que la API simulada. La prueba de eso los permite.
    serviceWorkers: 'block',
  },
  webServer: {
    command: 'npm run build && npm run preview -- --host 127.0.0.1 --port 4173 --strictPort',
    url: 'http://127.0.0.1:4173',
    reuseExistingServer: false,
    // Clave falsa: solo hace que el checkout intente cargar Stripe, que las pruebas bloquean.
    env: { VITE_STRIPE_PUBLISHABLE_KEY: 'pk_test_e2e' },
  },
})
