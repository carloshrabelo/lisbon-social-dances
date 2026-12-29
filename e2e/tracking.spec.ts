import { expect, type Page, test } from '@playwright/test'
import { openAgenda, tracked } from './helpers'

/**
 * Todo clicável visível tem nome de rastreamento (`data-track`, ver src/analytics/track.ts) nele ou num ancestral: o
 * clique é contado pelo listener de captura (onTrackedClick), que usa `closest('[data-track]')`. Um botão novo sem
 * `{...track(…)}` (ou, num componente da PuniUI, sem TrackArea/useTrackTags) quebra este teste.
 *
 * Fora, de propósito (UNTRACKED_OK):
 * - campos de texto e de busca: digitar não é um clique (as buscas mandam o próprio evento, se for o caso);
 * - os links de atribuição do mapa (Leaflet, OpenStreetMap): obrigatórios, não são ações do app;
 * - `[data-track-skip]`: os quadros de exemplo do UI Kit (/lab/ui-kit), que mostram componentes, não ações.
 */
const CLICKABLE = [
  'button',
  'a[href]',
  'summary',
  'select',
  'input[type="checkbox"]',
  'input[type="radio"]',
  ...['button', 'link', 'checkbox', 'radio', 'switch', 'tab', 'option', 'menuitem', 'menuitemcheckbox', 'menuitemradio'].map(
    (role) => `[role="${role}"]`,
  ),
].join(', ')

const UNTRACKED_OK = ['[data-track-skip]', '.leaflet-control-attribution']

/** Clicáveis visíveis sem `data-track` neles nem acima: "tag "nome"". */
function untracked(page: Page) {
  return page.evaluate(
    ({ clickable, allowed }) =>
      [...document.querySelectorAll<HTMLElement>(clickable)]
        .filter((element) => element.checkVisibility({ visibilityProperty: true, opacityProperty: true }))
        .filter((element) => !element.closest('[data-track]') && !allowed.some((selector) => element.closest(selector)))
        .map((element) => {
          const name = element.getAttribute('aria-label') ?? element.textContent?.replace(/\s+/g, ' ').trim().slice(0, 40)
          return `${element.tagName.toLowerCase()}${element.getAttribute('role') ? `[role=${element.getAttribute('role')}]` : ''} "${name}"`
        }),
    { clickable: CLICKABLE, allowed: UNTRACKED_OK },
  )
}

async function expectAllTracked(page: Page) {
  // Os componentes da PuniUI são marcados num MutationObserver: espera um quadro.
  await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(resolve)))
  expect(await untracked(page)).toEqual([])
}

const SCREENS = [
  '/',
  '/bachata/',
  '/en/',
  '/community',
  '/about',
  '/guide/',
  '/venue/mirage-lounge/',
  '/schools',
  '/nao-existe',
  '/lab',
  '/review',
  '/review/no-price',
  '/review/no-venue',
  '/review/classes',
  '/new',
  '/lab/people',
  '/lab/venues',
  '/lab/recurring',
  '/lab/recurring/no-link',
  '/lab/prices',
  '/lab/week-shot',
  '/lab/icons',
  '/lab/genre-colors',
  '/lab/price-formats',
  '/lab/skeleton-resize',
  '/lab/ui-kit',
]

test.describe('rastreamento: todo clicável tem data-track', () => {
  for (const path of SCREENS) {
    test(path, async ({ page }) => {
      await page.goto(path)
      await page.waitForLoadState('networkidle')
      await expectAllTracked(page)
    })
  }

  test('/map, com os controles do Leaflet', async ({ page }) => {
    await page.goto('/map')
    await expect(page.locator('.leaflet-control-zoom-in')).toBeVisible()
    await expectAllTracked(page)
  })

  test('agenda: filtros, outra data, detalhes do evento e exportar', async ({ page }) => {
    await openAgenda(page)

    await tracked(page, 'filters.open').filter({ visible: true }).click()
    await expect(tracked(page, 'filters.group', 'Latinas').filter({ visible: true })).toBeVisible()
    await expectAllTracked(page)
    await page.keyboard.press('Escape')
    await expect(tracked(page, 'filters.group', 'Latinas').filter({ visible: true })).toBeHidden()

    await tracked(page, 'dates.other-date').filter({ visible: true }).click()
    await expect(page.locator('[data-track="dates.calendar-day"]').filter({ visible: true }).first()).toBeVisible()
    await expectAllTracked(page)
    await page.keyboard.press('Escape')

    await tracked(page, 'event.open').first().click()
    await expect(page.getByRole('region', { name: /descrição|description/i }).first()).toBeVisible()
    await expectAllTracked(page)
    await tracked(page, 'event.close').filter({ visible: true }).click()

    await tracked(page, 'export.open').filter({ visible: true }).click()
    await expect(tracked(page, 'export.shot').filter({ visible: true }).first()).toBeVisible()
    await expectAllTracked(page)
  })

  test('revisão: o calendário do período', async ({ page }) => {
    await page.goto('/review/no-price')
    await page.getByRole('button', { name: 'Escolher o primeiro dia' }).click()
    await expect(page.locator('[data-track="dates.calendar-day"]').filter({ visible: true }).first()).toBeVisible()
    await expectAllTracked(page)
  })
})
