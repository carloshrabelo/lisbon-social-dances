import { expect, test } from '@playwright/test'
import { openAgenda, tracked } from './helpers'

test.use({ storageState: { cookies: [], origins: [] } })

test('tour dos filtros: abre sozinho e termina com os filtros abertos', async ({ page }) => {
  // Dentro do período do tour (tourWindow.ts), em qualquer data em que o teste rode.
  await page.clock.setFixedTime(new Date('2027-01-05T15:00:00Z'))
  await openAgenda(page)
  const card = page.locator('.filter-tour')
  await expect(card.getByRole('heading')).toHaveText('Nova tag: Aula incluída')
  for (const title of ['Exportar a semana', 'Novos filtros', 'Horário e aula', 'Preço', 'Onde', 'Fora de Lisboa']) {
    await tracked(page, 'tour.next').click()
    await expect(card.getByRole('heading')).toHaveText(title)
    await expect(card).toBeInViewport({ ratio: 1 })
  }
  await tracked(page, 'tour.next').click()
  await expect(card).toHaveCount(0)
  await expect(page.getByRole('switch', { name: 'Mostrar eventos fora de Lisboa' })).toBeVisible()
})

test('tour dos filtros: fechado, não volta neste aparelho', async ({ page }) => {
  await page.clock.setFixedTime(new Date('2027-01-05T15:00:00Z'))
  await openAgenda(page)
  await expect(page.locator('.filter-tour')).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page.locator('.filter-tour')).toHaveCount(0)

  await openAgenda(page)
  await page.waitForTimeout(1500)
  await expect(page.locator('.filter-tour')).toHaveCount(0)
})

test('tour dos filtros: depois do prazo, não aparece nem para quem nunca viu', async ({ page }) => {
  await page.clock.setFixedTime(new Date('2027-01-19T15:00:00Z'))
  await openAgenda(page)
  await page.waitForTimeout(1500)
  await expect(page.locator('.filter-tour')).toHaveCount(0)
})
