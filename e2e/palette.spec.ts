import AxeBuilder from '@axe-core/playwright'
import { expect, test, type FrameLocator, type Page } from '@playwright/test'
import { openAgenda } from './helpers'

// Tema externo Açúcar FM (src/theme/palette.ts): ?external_theme=acucar, só com o site dentro de um iframe.

/** Uma página "da rádio", noutra origem, que embute o app num iframe com `path`. Espera o app abrir. */
async function openEmbedded(page: Page, path: string, ready = 'main'): Promise<FrameLocator> {
  const src = new URL(path, test.info().project.use.baseURL).href
  // Outra origem (127.0.0.1 em vez de localhost), como o site da rádio.
  const host = new URL('/__radio__', src.replace('//localhost', '//127.0.0.1')).href
  // A página da rádio vem do page.route (conta como pública): libera o acesso dela ao app em localhost.
  await page.context().grantPermissions(['local-network-access'])
  await page.route(host, (route) =>
    route.fulfill({
      contentType: 'text/html; charset=utf-8',
      body: `<!doctype html><html lang="pt"><head><title>Rádio</title><style>body{margin:0}iframe{border:0;width:100vw;height:100vh;display:block}</style></head>
        <body><main><h1 style="position:absolute;left:-9999px">Rádio</h1><iframe title="Agenda de dança" src="${src}"></iframe></main></body></html>`,
    }),
  )
  await page.goto(host)
  const frame = page.frameLocator('iframe')
  await expect(frame.locator(ready).first()).toBeVisible()
  return frame
}

const appFrame = (page: Page) => page.frames().find((f) => f !== page.mainFrame())!
const palette = (frame: FrameLocator) => frame.locator(':root').getAttribute('data-palette')

test('no iframe, ?external_theme=acucar liga o tema, sai da URL e fica no claro', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'dark' })
  const frame = await openEmbedded(page, '/?external_theme=acucar&genres=salsa', 'article')
  expect(await palette(frame)).toBe('acucar')
  await expect(frame.locator(':root')).not.toHaveClass(/\bdark\b/)
  // O parâmetro sai; o filtro fica (um estilo só: a página dele).
  expect(await appFrame(page).evaluate(() => location.pathname + location.search)).toBe('/salsa/')

  // Sem os atalhos de dia nem o botão de exportar.
  await expect(frame.getByRole('group', { name: 'Atalhos de dia' })).toHaveCount(0)
  await expect(frame.getByRole('button', { name: 'Exportar' })).toHaveCount(0)

  // Recarregar o iframe mantém.
  await appFrame(page).evaluate(() => location.reload())
  await expect(frame.locator('article').first()).toBeVisible()
  expect(await palette(frame)).toBe('acucar')
})

test('no iframe, o seletor de tema some do Sobre (navegando dentro do app)', async ({ page }) => {
  const frame = await openEmbedded(page, '/?external_theme=acucar', 'article')
  await frame.locator('[data-track="nav.link"][data-track-value="/about"]').filter({ visible: true }).first().click()
  await expect(frame.getByRole('radiogroup', { name: 'Idioma' })).toBeVisible()
  await expect(frame.getByRole('radiogroup', { name: 'Tema' })).toHaveCount(0)
  await expect(frame.getByRole('heading', { name: 'Instalar o app' })).toHaveCount(0)
  expect(await palette(frame)).toBe('acucar')
})

test('aberto direto (fora do iframe), o parâmetro é ignorado e vale o tema da pessoa', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'dark' })
  await openAgenda(page, '/?external_theme=acucar')
  await expect(page.locator(':root')).not.toHaveAttribute('data-palette', /./)
  await expect(page.locator(':root')).toHaveClass(/\bdark\b/)
  await expect(page.getByRole('group', { name: 'Atalhos de dia' }).filter({ visible: true })).toHaveCount(1)
  await expect(page.getByRole('button', { name: 'Exportar' })).toBeVisible()
  await expect(page).not.toHaveURL(/external_theme/)
  await page.goto('/about')
  await expect(page.getByRole('radiogroup', { name: 'Tema' })).toBeVisible()
})

test('no iframe sem o parâmetro, ou com outro valor, fica o tema normal', async ({ page }) => {
  expect(await palette(await openEmbedded(page, '/', 'article'))).toBeNull()
  expect(await palette(await openEmbedded(page, '/?external_theme=outro', 'article'))).toBeNull()
})

// Acessibilidade (axe) com o tema externo, dentro do iframe.
for (const [name, path] of [
  ['agenda', '/'],
  ['Sobre', '/about'],
  ['mapa', '/map'],
] as const) {
  test(`acessibilidade no iframe com o tema externo: ${name}`, async ({ page }) => {
    const frame = await openEmbedded(page, `${path}?external_theme=acucar`)
    expect(await palette(frame)).toBe('acucar')
    await page.waitForLoadState('networkidle')
    await page.mouse.move(0, 0)
    const { violations } = await new AxeBuilder({ page })
      .include('iframe')
      .withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'best-practice'])
      .analyze()
    const summary = violations.map(
      (v) =>
        `[${v.impact}] ${v.id} (${v.nodes.length}): ${v.help}\n  ${v.nodes
          .slice(0, 3)
          .map((n) => n.target.join(' '))
          .join('\n  ')}`,
    )
    expect(summary, summary.join('\n')).toEqual([])
  })
}
