import { expect, test, type Page } from '@playwright/test'
import { openAgenda, tracked } from './helpers'

/** JSON-LD da página: os nós do @graph (ou o objeto sozinho). */
async function jsonLdNodes(page: Page) {
  return page.evaluate(() =>
    [...document.querySelectorAll('script[type="application/ld+json"]')].flatMap((script) => {
      const data = JSON.parse(script.textContent!)
      return (data['@graph'] ?? [data]) as Record<string, unknown>[]
    }),
  )
}

const head = (page: Page, selector: string, attribute: string) => page.locator(`head ${selector}`).getAttribute(attribute)

test('/bachata/ é a agenda só com bachata, com o chip marcado', async ({ page }) => {
  await openAgenda(page, '/bachata/')
  await expect(page.getByRole('heading', { level: 1 })).toContainText(/bachata/i)
  await tracked(page, 'filters.open').filter({ visible: true }).click()
  await expect(tracked(page, 'filters.genre', 'Bachata').filter({ visible: true })).toHaveAttribute('aria-pressed', 'true')
  // Todo card listado tem Bachata, ou o conjunto Latinas (que inclui Bachata), entre os estilos; e há menos cards
  // que na agenda sem filtro (o mock tem eventos de vários estilos).
  const cards = page.locator('article')
  const count = await cards.count()
  expect(count).toBeGreaterThan(0)
  for (let i = 0; i < count; i++) await expect(cards.nth(i)).toContainText(/bachata|latinas/i)
  // JSON-LD: trilha e a lista dos eventos do estilo, cada um um DanceEvent.
  const nodes = await jsonLdNodes(page)
  expect(nodes.map((node) => node['@type'])).toEqual(expect.arrayContaining(['BreadcrumbList', 'ItemList']))
  const list = nodes.find((node) => node['@type'] === 'ItemList') as { itemListElement: { item: { '@type': string } }[] }
  expect(list.itemListElement.length).toBeGreaterThan(0)
  for (const { item } of list.itemListElement) expect(item['@type']).toBe('DanceEvent')
  await openAgenda(page)
  expect(await page.locator('article').count()).toBeGreaterThan(count)
})

test('marcar um estilo leva à página dele; outro estilo volta a /?genres=; limpar volta a /', async ({ page }) => {
  await openAgenda(page)
  await tracked(page, 'filters.open').filter({ visible: true }).click()
  await tracked(page, 'filters.genre', 'Zouk').filter({ visible: true }).click()
  await expect(page).toHaveURL(/\/zouk\/$/)

  await tracked(page, 'filters.genre', 'Kizomba').filter({ visible: true }).click()
  await expect(page).toHaveURL(/\/\?genres=(zouk,kizomba|kizomba,zouk)$/)

  await tracked(page, 'filters.genre', 'Zouk').filter({ visible: true }).click()
  await expect(page).toHaveURL(/\/kizomba\/$/)

  await tracked(page, 'filters.clear').filter({ visible: true }).click()
  await expect(page).toHaveURL(/:\d+\/$/)
})

test('a URL marca o chip: /?genres=salsa vai para /salsa/', async ({ page }) => {
  await openAgenda(page, '/?genres=salsa')
  await expect(page).toHaveURL(/\/salsa\/$/)
  await tracked(page, 'filters.open').filter({ visible: true }).click()
  await expect(tracked(page, 'filters.genre', 'Salsa').filter({ visible: true })).toHaveAttribute('aria-pressed', 'true')
})

test('outros filtros ficam na query: a página de estilo continua, o canonical não muda e limpar volta a /', async ({ page }) => {
  await openAgenda(page, '/?genres=bachata&time=22-24')
  // O redirecionamento para a página do estilo leva os outros filtros junto.
  await expect(page).toHaveURL(/\/bachata\/\?time=22-24$/)
  await tracked(page, 'filters.open').filter({ visible: true }).click()
  const from = page.getByRole('slider', { name: 'Hora de início, a partir de' }).filter({ visible: true })
  await expect(from).toHaveAttribute('aria-valuetext', '22h')
  await from.press('ArrowLeft')
  await expect(page).toHaveURL(/\/bachata\/\?time=21-24$/)

  // As regiões vêm desmarcadas (a Grande Lisboa inteira).
  await expect(tracked(page, 'filters.area', 'lisbon').filter({ visible: true })).toHaveAttribute('aria-pressed', 'false')
  await tracked(page, 'filters.area', 'lisbon').filter({ visible: true }).click()
  await expect(page).toHaveURL(/\/bachata\/\?(.*&)?where=lisbon/)
  expect(await head(page, 'link[rel="canonical"]', 'href')).toMatch(/\/bachata\/$/)
  // O botão de filtros conta o estilo, os outros dois e o que é fora de Lisboa, escondido por padrão.
  await expect(tracked(page, 'filters.open').filter({ visible: true })).toContainText('4')

  // Só com aula: liga e desliga na URL.
  const onlyClasses = page.getByRole('switch', { name: 'Somente com aula incluída' }).filter({ visible: true })
  await onlyClasses.press('Space')
  await expect(page).toHaveURL(/class=1/)
  await expect(onlyClasses).toBeChecked()
  await onlyClasses.press('Space')
  await expect(page).not.toHaveURL(/class=1/)

  // Onde: as regiões somam, e a distância fica à parte.
  const area = (value: string) => tracked(page, 'filters.area', value).filter({ visible: true })
  await area('south').click()
  await expect(page).toHaveURL(/where=lisbon(,|%2C)south/)
  await page.getByRole('slider', { name: 'Distância máxima' }).filter({ visible: true }).press('PageDown')
  await expect(page).toHaveURL(/near=\d+/)

  const outside = page.getByRole('switch', { name: 'Mostrar eventos fora de Lisboa' }).filter({ visible: true })
  await expect(outside).not.toBeChecked()
  await outside.press('Space')
  await expect(page).toHaveURL(/outside=1/)
  await expect(outside).toBeChecked()
  await outside.press('Space')
  await expect(page).not.toHaveURL(/outside=1/)

  // Outro estilo: vai para a agenda com os dois estilos e mantém os outros filtros.
  await tracked(page, 'filters.genre', 'Zouk').filter({ visible: true }).click()
  await expect(page).toHaveURL(/\/\?.*genres=/)
  await expect(page).toHaveURL(/where=lisbon/)

  await tracked(page, 'filters.clear').filter({ visible: true }).click()
  await expect(page).toHaveURL(/:\d+\/$/)
  // De volta ao padrão: nada para limpar.
  await expect(tracked(page, 'filters.clear').filter({ visible: true })).toHaveCount(0)
})

test('/en/zouk/ em inglês: lang, título, canonical, hreflang e JSON-LD', async ({ page }) => {
  // O mock pode não ter zouk nos próximos dias: espera a página, não os cards.
  await page.goto('/en/zouk/')
  await expect(page.locator('html')).toHaveAttribute('lang', 'en-US')
  await expect(page).toHaveTitle(/^Zouk in Lisbon/)
  await expect(page.getByRole('heading', { level: 1 })).toContainText(/zouk in lisbon/i)
  expect(await head(page, 'link[rel="canonical"]', 'href')).toMatch(/\/en\/zouk\/$/)
  expect(await head(page, 'link[hreflang="pt"]', 'href')).toMatch(/:\d+\/zouk\/$/)
  expect(await head(page, 'link[hreflang="en"]', 'href')).toMatch(/\/en\/zouk\/$/)
  expect(await head(page, 'link[hreflang="x-default"]', 'href')).toMatch(/:\d+\/zouk\/$/)
  expect(await head(page, 'meta[property="og:locale"]', 'content')).toBe('en_US')

  const types = (await jsonLdNodes(page)).map((node) => node['@type'])
  expect(types).toContain('BreadcrumbList')
})

test('/bachata/ em português mesmo com o navegador em inglês', async ({ browser }) => {
  const context = await browser.newContext({ locale: 'en-US' })
  const page = await context.newPage()
  await openAgenda(page, '/bachata/')
  await expect(page.locator('html')).toHaveAttribute('lang', 'pt-BR')
  await expect(page).toHaveTitle(/^Dançar bachata em Lisboa/)
  await context.close()
})

test('a agenda tem WebSite, Organization e ItemList', async ({ page }) => {
  await openAgenda(page)
  const types = (await jsonLdNodes(page)).map((node) => node['@type'])
  expect(types).toEqual(expect.arrayContaining(['WebSite', 'Organization', 'ItemList']))
})

test('filtro de distância: a área aparece no mapa', async ({ page, context, isMobile }) => {
  await context.grantPermissions(['geolocation'])
  await context.setGeolocation({ latitude: 38.7139, longitude: -9.1394 })
  await page.goto(isMobile ? '/map?near=5' : '/?near=5')
  await expect(page.locator('path.map-range')).toBeVisible()
  await page.goto(isMobile ? '/map' : '/')
  await expect(page.locator('.leaflet-container')).toBeVisible()
  await expect(page.locator('path.map-range')).toHaveCount(0)
})

test('no celular, só a lista de filtros rola: o painel não ganha uma segunda rolagem', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'no computador o painel é um popover')
  await page.setViewportSize({ width: 412, height: 560 })
  await openAgenda(page)
  await tracked(page, 'filters.open').filter({ visible: true }).click()
  const sheet = page.locator('dialog[open]')
  await expect(sheet).toBeVisible()
  expect(await sheet.evaluate((dialog) => dialog.scrollHeight - dialog.clientHeight)).toBe(0)
})
