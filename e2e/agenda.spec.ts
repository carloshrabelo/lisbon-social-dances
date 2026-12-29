import { expect, test } from '@playwright/test'
import { activeStripDay, openAgenda, strip, tracked, waitScrollEnd } from './helpers'

const isMobile = (name: string) => name === 'celular'

test('a lista carrega com cards e títulos de dia', async ({ page }) => {
  await openAgenda(page)
  await expect(page.locator('h2[data-day]').first()).toBeVisible()
  expect(await page.locator('article').count()).toBeGreaterThan(3)
})

test.describe('faixa de dias', () => {
  test('o dia ativo fica no centro da faixa', async ({ page }) => {
    await openAgenda(page)
    const list = await strip(page).boundingBox()
    const active = await strip(page).locator('button[aria-pressed="true"]').boundingBox()
    expect(Math.abs(active!.x + active!.width / 2 - (list!.x + list!.width / 2))).toBeLessThan(3)
  })

  test('clicar num dia posterior e depois num anterior rola a lista até cada um', async ({ page }) => {
    await openAgenda(page)
    const days = await page.locator('h2[data-day]').evaluateAll((headings) => headings.map((h) => (h as HTMLElement).dataset.day!))
    const [earlier, later] = [days[1], days[Math.min(5, days.length - 1)]]

    await strip(page).locator(`li[data-strip-day="${later}"] button`).click()
    const down = await waitScrollEnd(page)
    expect(down).toBeGreaterThan(0)
    expect(await activeStripDay(page)).toBe(later)

    await strip(page).locator(`li[data-strip-day="${earlier}"] button`).click()
    const up = await waitScrollEnd(page)
    expect(up).toBeLessThan(down)
    expect(await activeStripDay(page)).toBe(earlier)
  })

  test('um dia anterior ao início do feed recomeça a lista nele', async ({ page }) => {
    await openAgenda(page)
    const first = strip(page).locator('li').first()
    const day = await first.getAttribute('data-strip-day')
    await first.locator('button').click()
    await expect(page).toHaveURL(new RegExp(`[?&]date=${day}`))
    // A URL muda antes de a agenda remontar com o novo início: espera a faixa atualizar.
    await expect.poll(() => activeStripDay(page)).toBe(day)
  })
})

test('"Outra data" abre o calendário e escolhe o dia', async ({ page }, testInfo) => {
  await openAgenda(page)
  await tracked(page, 'dates.other-date').filter({ visible: true }).click()
  const picker = isMobile(testInfo.project.name) ? page.locator('dialog[open]') : page.getByRole('dialog', { name: 'Escolher data' })
  await expect(picker).toBeVisible()
  await picker.getByRole('button', { name: 'Próximo mês' }).click()
  const day = picker.locator('[data-track="dates.calendar-day"]').filter({ hasText: /^15$/ }).first()
  const value = await day.getAttribute('data-track-value')
  await day.click()
  await expect(page).toHaveURL(new RegExp(`[?&]date=${value}`))
  await expect(tracked(page, 'dates.other-date').filter({ visible: true })).toHaveAttribute('aria-pressed', 'true')
})

test.describe('filtro', () => {
  test('desmarcar um estilo deixa o conjunto intermediário; marcar de novo volta o conjunto', async ({ page }) => {
    await openAgenda(page)
    await tracked(page, 'filters.open').filter({ visible: true }).click()
    const latinas = tracked(page, 'filters.group', 'Latinas').filter({ visible: true })
    const bachata = tracked(page, 'filters.genre', 'Bachata').filter({ visible: true })

    await latinas.click()
    await expect(latinas).toBeChecked()
    await expect(bachata).toHaveAttribute('aria-pressed', 'true')
    await expect(bachata).toBeEnabled()
    // Um estilo só (o conjunto Latinas) vai para a página dele.
    await expect(page).toHaveURL(/\/latinas\/$/)

    await bachata.click()
    await expect(latinas).toHaveAttribute('aria-checked', 'mixed')
    await expect(bachata).toHaveAttribute('aria-pressed', 'false')
    await expect(page).toHaveURL(/genres=salsa,salsa-cubana,merengue/)

    await bachata.click()
    await expect(latinas).toBeChecked()
    await expect(page).toHaveURL(/\/latinas\/$/)

    await tracked(page, 'filters.clear').filter({ visible: true }).click()
    await expect(latinas).not.toBeChecked()
    await expect(page).not.toHaveURL(/genres=/)
  })
})

test('abrir e fechar os detalhes: URL do evento, título e "Abrir no mapa" fixos', async ({ page }) => {
  await openAgenda(page)
  const card = tracked(page, 'event.open').first()
  const slug = await card.getAttribute('data-track-value')
  // Sem o selo "Agora" (evento acontecendo na hora do teste), que fica no card e não no título dos detalhes.
  const title = (await card.textContent())!
    .trim()
    .replace(/^Agora/, '')
    .trim()
  await card.click()
  // A próxima edição de um evento recorrente abre no link fixo: o mesmo slug, sem o dia e o hash.
  const fixed = slug!.replace(/^\d{4}-\d{2}-\d{2}-(.+)-\w+$/, '$1')
  await expect(page).toHaveURL(new RegExp(`/event/(${slug}|${fixed})/`))
  const heading = page.getByRole('heading', { level: 1, name: title })
  await expect(heading).toBeVisible()
  await expect(page.getByText('Detalhes do evento')).toHaveCount(0)
  await tracked(page, 'event.close').filter({ visible: true }).click()
  await expect(page).not.toHaveURL(/\/event\//)
})

test.describe('celular', () => {
  test.skip(({ isMobile }) => !isMobile, 'só no celular')

  test('barra inferior: Comunidade, Sobre, Explorar e Agenda', async ({ page }) => {
    await openAgenda(page)
    const nav = page.getByRole('navigation', { name: 'Navegação principal' })
    await nav.getByRole('link', { name: 'Comunidade' }).click()
    await expect(page).toHaveURL(/\/community$/)
    await nav.getByRole('link', { name: 'Sobre' }).click()
    await expect(page).toHaveURL(/\/about$/)
    await nav.getByRole('link', { name: 'Explorar' }).click()
    await expect(page).toHaveURL(/\/map/)
    await nav.getByRole('link', { name: 'Agenda' }).click()
    await expect(page.locator('article').first()).toBeVisible()
  })

  test('/map: data fora do que foi carregado recomeça a janela nela', async ({ page }) => {
    await page.goto('/map')
    await expect(page.locator('[data-slug]').first()).toBeVisible()
    await tracked(page, 'dates.calendar-open').click()
    const picker = page.locator('dialog[open]')
    await picker.getByRole('button', { name: 'Próximo mês' }).click()
    await picker.getByRole('button', { name: 'Próximo mês' }).click()
    const day = picker.locator('[data-track="dates.calendar-day"]').filter({ hasText: /^15$/ }).first()
    const value = await day.getAttribute('data-track-value')
    await day.click()
    await expect(page).toHaveURL(new RegExp(`/map\\?date=${value}`))
    await expect.poll(() => activeStripDay(page)).toBe(value)
  })
})

test('/review carrega', async ({ page }) => {
  await page.goto('/review')
  await expect(page).toHaveTitle(/Revisão/)
  await expect(page.getByRole('main')).toBeVisible()
})

test('desktop: detalhes expandidos na tela toda, e de volta ao painel; no celular e no tablet, sem o botão', async ({ page, isMobile }) => {
  if (!isMobile) await page.setViewportSize({ width: 820, height: 1000 })
  await openAgenda(page)
  await tracked(page, 'event.open').first().click()
  await expect(page.getByRole('dialog')).toBeVisible()
  await expect(tracked(page, 'event.expand')).toHaveCount(0)
  if (isMobile) return

  await page.setViewportSize({ width: 1280, height: 900 })
  await tracked(page, 'event.expand', 'expand').click()
  const drawer = page.getByRole('dialog')
  await expect.poll(async () => (await drawer.boundingBox())?.x).toBe(0)
  expect((await drawer.boundingBox())?.width).toBe(1280)
  await tracked(page, 'event.expand', 'collapse').click()
  await expect(drawer).toHaveCount(0)
  await expect(page).toHaveURL(/\/event\//)

  // Fechar expandido fecha o evento; o próximo abre no painel.
  await tracked(page, 'event.expand', 'expand').click()
  await tracked(page, 'event.close').filter({ visible: true }).click()
  await expect(page).not.toHaveURL(/\/event\//)
  await tracked(page, 'event.open').first().click()
  await expect(tracked(page, 'event.expand', 'expand')).toBeVisible()
})

test('desktop: clicar num pino do mapa rola a lista até o card do evento', async ({ page, isMobile }) => {
  test.skip(isMobile, 'no celular o mapa é outra página')
  // Janela baixa: os cards do fim do dia ficam fora da tela.
  await page.setViewportSize({ width: 1280, height: 480 })
  await openAgenda(page)
  const day = await page.locator('[data-day]').first().getAttribute('data-day')
  const pins = page.locator('[data-track="map.pin"]')
  await expect(pins.first()).toBeAttached()

  // Cada pino de um evento só (os de vários abrem uma lista no mapa).
  let opened = 0
  for (let index = 0; index < (await pins.count()); index++) {
    const before = page.url()
    await pins.nth(index).dispatchEvent('click')
    // Pino de um evento só: a URL passa a ser a dele (o CI pode demorar).
    const changed = await page
      .waitForURL((url) => url.href !== before, { timeout: 3000 })
      .then(
        () => true,
        () => false,
      )
    if (!changed) continue
    const card = page.locator('[data-event]:has([aria-current="true"])').first()
    opened++
    await expect(card).toBeInViewport({ ratio: 0.9 })
    // O mapa continua no mesmo dia.
    await expect(page.locator('[data-day]').first()).toHaveAttribute('data-day', day ?? '')
  }
  expect(opened).toBeGreaterThan(0)
})
