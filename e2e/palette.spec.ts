import { expect, test } from '@playwright/test'
import { openAgenda, tracked } from './helpers'

// Paleta Açúcar FM (src/theme/palette.ts): ligada pelo link ?theme=acucar, só nesta aba.
const palette = (page: import('@playwright/test').Page) => page.locator('html').getAttribute('data-palette')

test('?theme=acucar liga a paleta, sai da URL e fica no tema claro', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'dark' })
  await openAgenda(page, '/?theme=acucar&genres=salsa')
  expect(await palette(page)).toBe('acucar')
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light')
  // O parâmetro sai; os outros ficam.
  await expect(page).toHaveURL(/\?genres=salsa$/)

  // Recarregar mantém.
  await page.reload()
  await page.locator('article').first().waitFor()
  expect(await palette(page)).toBe('acucar')
})

test('com a paleta, o seletor de tema some do Sobre', async ({ page }) => {
  await openAgenda(page, '/?theme=acucar')
  // Navegação dentro do app (sem recarregar).
  await tracked(page, 'nav.link', '/about').filter({ visible: true }).first().click()
  await expect(page).toHaveURL(/\/about/)
  await expect(page.getByRole('radiogroup', { name: 'Idioma' })).toBeVisible()
  await expect(page.getByRole('radiogroup', { name: 'Tema' })).toHaveCount(0)
  expect(await palette(page)).toBe('acucar')
})

test('quem chega de fora sem o parâmetro volta à paleta normal', async ({ page }) => {
  await openAgenda(page, '/?theme=acucar')
  expect(await palette(page)).toBe('acucar')
  // Nova navegação sem referrer do site (endereço digitado, link de outro site).
  await openAgenda(page, '/')
  expect(await palette(page)).toBeNull()
  await page.goto('/about')
  await expect(page.getByRole('radiogroup', { name: 'Tema' })).toBeVisible()
})

test('?theme= com outro valor desliga', async ({ page }) => {
  await openAgenda(page, '/?theme=acucar')
  await page.reload()
  await openAgenda(page, '/?theme=off')
  expect(await palette(page)).toBeNull()
})
