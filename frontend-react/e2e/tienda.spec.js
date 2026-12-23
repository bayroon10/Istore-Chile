import { test, expect } from '@playwright/test'
import { simularApi } from './api-simulada.js'

test.beforeEach(({ page }) => simularApi(page))

const tarjetas = (page) => page.locator('[data-stagger]')

test('los productos se ven cuando llegan del servidor', async ({ page }) => {
  await page.goto('/')
  await expect(tarjetas(page)).toHaveCount(12)
  await tarjetas(page).first().scrollIntoViewIfNeeded()
  await expect(tarjetas(page).first()).toHaveCSS('opacity', '1')
  await expect(tarjetas(page).last()).toHaveCSS('opacity', '1')
})

test('los productos de «Cargar más» también se ven', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: /cargar más/i }).click()
  await expect(tarjetas(page)).toHaveCount(24)
  await expect(tarjetas(page).last()).toHaveCSS('opacity', '1')
})

test('los productos se ven después de filtrar por categoría', async ({ page }) => {
  await page.goto('/')
  await expect(tarjetas(page)).toHaveCount(12)
  await page.getByRole('button', { name: 'AUDIO', exact: true }).click()
  await expect(tarjetas(page).first()).toHaveCSS('opacity', '1')
})

test('una foto de relleno se reemplaza por el ícono de la categoría', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByRole('img', { name: 'Producto 1 (sin foto)', exact: true })).toBeVisible()
  await expect(page.locator('img[src*="picsum.photos"]')).toHaveCount(0)
})

test('el pie no tiene enlaces muertos', async ({ page }) => {
  await page.goto('/')
  await expect(page.locator('footer a[href^="javascript:"], footer a[href="#"]')).toHaveCount(0)
  await expect(page.getByRole('link', { name: 'Ver código en GitHub' })).toBeVisible()
})
