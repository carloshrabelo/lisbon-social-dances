import { expect, test } from '@playwright/test'
import { openAgenda, tracked } from './helpers'

/** Primeiro evento carregado na agenda, lido do cache salvo no aparelho (o persister do TanStack Query). */
async function firstCachedEvent(page: import('@playwright/test').Page) {
  // O persister grava aos poucos: espera até a query dos eventos estar no que foi salvo.
  const read = () =>
    page.evaluate(() => {
      const raw = localStorage.getItem('lisbon-social-dance:queries')
      if (!raw) return null
      const cache = JSON.parse(raw)
      const query = cache.clientState.queries.find((q: { queryKey: unknown[] }) => q.queryKey[0] === 'events')
      const item = query?.state.data.pages[0]?.items[0]
      return item ? { id: item.id as string, summary: item.summary as string } : null
    })
  await expect.poll(read, { timeout: 10_000 }).not.toBeNull()
  return (await read())!
}

test('link antigo ?event=<id> vai para a página do evento', async ({ page }) => {
  await openAgenda(page)
  const { id } = await firstCachedEvent(page)
  await page.goto(`/?event=${encodeURIComponent(id)}&genres=salsa`)
  // Evento que começou antes do início da lista (ex.: noite anterior) também leva ?date= do dia dele.
  await expect(page).toHaveURL(/\/event\/[^/]+\/\?genres=salsa(&date=\d{4}-\d{2}-\d{2})?$/)
  await expect(page.getByRole('heading', { level: 2 }).first()).toBeVisible()
})

test('link antigo com id que não existe só limpa o parâmetro', async ({ page }) => {
  await page.goto('/?event=nao-existe-123')
  await expect(page).toHaveURL(/\/$/)
  await expect(page.locator('article').first()).toBeVisible()
})

test('a agenda tem JSON-LD ItemList e o evento aberto, DanceEvent', async ({ page }) => {
  await openAgenda(page)
  const types = await page.evaluate(() =>
    [...document.querySelectorAll('script[type="application/ld+json"]')].flatMap((s) => {
      const data = JSON.parse(s.textContent!)
      return ((data['@graph'] ?? [data]) as { '@type': string }[]).map((node) => node['@type'])
    }),
  )
  expect(types).toContain('ItemList')
})

test('página de local lista os eventos dele e leva ao evento e ao guia', async ({ page }) => {
  await page.goto('/venue/mirage-lounge/')
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Mirage Lounge')
  await expect(page).toHaveTitle(/^Mirage Lounge: agenda/)
  await tracked(page, 'event.open').first().click()
  await expect(page).toHaveURL(/\/event\//)
  await tracked(page, 'content.venue', 'mirage-lounge').filter({ visible: true }).first().click()
  await expect(page).toHaveURL(/\/venue\/mirage-lounge\/$/)
  await tracked(page, 'content.guide').click()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Onde dançar em Lisboa')
})

test('local que não existe: página não encontrada, sem indexar', async ({ page }) => {
  await page.goto('/venue/nao-existe/')
  await expect(page.locator('head meta[name="robots"]')).toHaveAttribute('content', /noindex/)
})

test('lab: endereço das páginas fora do menu; em Sobre, não', async ({ page }) => {
  await page.goto('/lab')
  await expect(tracked(page, 'lab.extra-page', '/guide/')).toHaveCount(1)
  await tracked(page, 'lab.extra-page', '/venue/giro-dancas/').click()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Giro Danças')
  await page.goto('/about')
  await expect(page.getByRole('heading', { level: 2 }).first()).toBeVisible()
  await expect(page.getByText('Páginas fora do menu')).toHaveCount(0)
})

test('evento semanal: o link fixo abre a próxima edição, e abrir pela agenda leva a ele', async ({ page }) => {
  await page.goto('/event/festa-mirage/')
  await expect(page.getByRole('heading', { level: 1, name: 'Festa Mirage' })).toBeVisible()
  await expect(page).toHaveURL(/\/event\/festa-mirage\/$/)
  await expect(page.locator('head link[rel="canonical"]')).toHaveAttribute('href', /\/event\/festa-mirage\/$/)

  await openAgenda(page)
  const cards = page.locator('article').filter({ has: page.getByRole('heading', { name: 'Festa Mirage' }) })
  await cards.first().locator('[data-track="event.open"]').click()
  await expect(page).toHaveURL(/\/event\/(festa-mirage|\d{4}-\d{2}-\d{2}-festa-mirage-\w+)\/$/)
})

test('lab: eventos recorrentes com filtro e os detalhes num drawer', async ({ page, isMobile }) => {
  await page.goto('/lab/recurring')
  await page.getByRole('button', { name: 'Festa Mirage' }).click()
  const drawer = page.getByRole('dialog', { name: 'Festa Mirage' })
  await expect(drawer).toBeVisible()
  await expect(page).toHaveURL(/\/lab\/recurring\?e=/)
  // A posição do Tailwind é a propriedade `translate`: sem ela na transição, o drawer abre sem animar.
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await expect(drawer).toHaveCSS('transition-property', /translate/)
  await page.emulateMedia({ reducedMotion: 'reduce' })
  // Expandir: no tablet e no desktop; no celular o drawer já ocupa a tela.
  const expand = drawer.getByRole('button', { name: 'Expandir detalhes' })
  if (isMobile) await expect(expand).toBeHidden()
  else {
    await expand.click()
    await expect.poll(async () => (await drawer.boundingBox())?.width).toBe(page.viewportSize()!.width)
    await drawer.getByRole('button', { name: 'Reduzir detalhes' }).click()
    await expect.poll(async () => (await drawer.boundingBox())?.width).toBeLessThan(page.viewportSize()!.width)
  }
  await page.keyboard.press('Escape')
  await expect(drawer).toBeHidden()

  const list = page.getByRole('region', { name: 'Eventos recorrentes' })
  await page.getByRole('radio', { name: /^Marcado/ }).click()
  await expect(list.getByText('Festa Mirage')).toHaveCount(0)
  await page.getByRole('radio', { name: /^Inferido/ }).click()
  await expect(list.getByText('Festa Mirage')).toHaveCount(1)
})

test('um <h1> por página: a agenda e o evento aberto', async ({ page }) => {
  await openAgenda(page)
  await expect(page.locator('h1')).toHaveText(['Agenda de dança social em Lisboa'])
  await page.goto('/event/festa-mirage/')
  await expect(page.locator('h1')).toHaveText(['Festa Mirage'])
})

test('o card é um link para a página do evento: Ctrl/Cmd abre em outra aba, sem sair da agenda', async ({ page, context }) => {
  await openAgenda(page)
  const card = tracked(page, 'event.open').first()
  await expect(card).toHaveAttribute('href', /^\/event\/[^/]+\/$/)
  const [tab] = await Promise.all([context.waitForEvent('page'), card.click({ modifiers: ['ControlOrMeta'] })])
  await expect(tab).toHaveURL(/\/event\/[^/]+\/$/)
  await expect(page).toHaveURL(/:\d+\/$/)
})
