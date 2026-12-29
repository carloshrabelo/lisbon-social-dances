import { expect, type Page, test } from '@playwright/test'
import { openAgenda, tracked } from './helpers'

test.use({ storageState: { cookies: [], origins: [] } })

/** Ações contadas do tour e dos filtros (?track mostra no console o que iria para o analytics). */
function sentActions(page: Page) {
  const sent: string[] = []
  page.on('console', async (message) => {
    if (!message.text().startsWith('[track]')) return
    const { id, value } = (await message.args()[1].jsonValue()) as { id: string; value?: string }
    sent.push(value ? `${id}/${value}` : id)
  })
  return sent
}

test('tour dos filtros: abre sozinho e termina com os filtros abertos', async ({ page }) => {
  // Dentro do período do tour (tourWindow.ts), em qualquer data em que o teste rode.
  await page.clock.setFixedTime(new Date('2027-01-05T15:00:00Z'))
  const sent = sentActions(page)
  await openAgenda(page, '/?track')
  const card = page.locator('.filter-tour')
  await expect(card.getByRole('heading')).toHaveText('Nova tag: Aula incluída')
  for (const title of ['Exportar a semana', 'Novos filtros', 'Horário e aula', 'Preço', 'Onde', 'Fora de Lisboa']) {
    await tracked(page, 'tour.next').click()
    await expect(card.getByRole('heading')).toHaveText(title)
    await expect(card).toBeInViewport({ ratio: 1 })
  }
  await tracked(page, 'tour.finish').click()
  await expect(card).toHaveCount(0)
  await expect(page.getByRole('switch', { name: 'Mostrar eventos fora de Lisboa' })).toBeVisible()
  const steps = [1, 2, 3, 4, 5, 6].map((step) => `tour.next/${step}`)
  await expect.poll(() => sent).toEqual(['tour.start', ...steps, 'tour.finish'])

  // Sliders pelo teclado e switches pelo texto: uma contagem por mudança.
  await page.getByRole('slider', { name: 'Preço máximo' }).press('Home')
  await expect(page).toHaveURL(/price=0/)
  await page.getByText('Mostrar eventos fora de Lisboa', { exact: true }).click()
  await expect(page).toHaveURL(/outside=1/)
  await expect.poll(() => sent.slice(8)).toEqual(['filters.price/0', 'filters.outside/show'])
})

test('tour dos filtros: fechado, não volta neste aparelho', async ({ page }) => {
  await page.clock.setFixedTime(new Date('2027-01-05T15:00:00Z'))
  const sent = sentActions(page)
  await openAgenda(page, '/?track')
  await expect(page.locator('.filter-tour')).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page.locator('.filter-tour')).toHaveCount(0)
  await expect.poll(() => sent).toEqual(['tour.start', 'tour.close/1'])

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
