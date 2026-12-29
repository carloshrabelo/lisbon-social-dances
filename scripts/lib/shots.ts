/// <reference lib="dom" />
// Prints das telas principais com o mock (README e visual:diff): sobe o Vite de uma pasta (o checkout ou um
// worktree) e fotografa cada tela num Chrome do Playwright, com o relógio numa sexta às 18:00 de Lisboa.
import { spawn, type ChildProcess } from 'node:child_process'
import { existsSync, mkdirSync, openSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { type Browser, chromium, type Page } from '@playwright/test'
import { TOUR_DONE, TOUR_KEY } from '../../src/features/tour/tourWindow.ts'

export type Locale = 'pt-BR' | 'en-US'

/** Sexta às 18:00 em Lisboa (UTC+0 em dezembro): "Hoje" tem eventos e o selo "Agora" aparece. */
const NOW = new Date('2026-12-18T18:00:00Z')

const CI = !!process.env.CI

/** Tiles do OpenStreetMap baixados uma vez e reusados: o servidor às vezes devolve versões diferentes do mesmo tile. */
const TILES_CACHE = join(dirname(fileURLToPath(import.meta.url)), '..', '..', '.cache', 'tiles')

type ShotOptions = { mobile: boolean; dark?: boolean; flags?: string[] }
type Shot = { name: string; options: ShotOptions; run: (page: Page, base: string) => Promise<void> }

const tracked = (page: Page, id: string, value?: string) =>
  page.locator(value === undefined ? `[data-track="${id}"]` : `[data-track="${id}"][data-track-value="${value}"]`).filter({ visible: true })

/** Espera a rede, os tiles do mapa e as transições. */
async function settle(page: Page, ms = 1200) {
  await page.waitForLoadState('networkidle').catch(() => {})
  await page
    .waitForFunction(() => [...document.querySelectorAll<HTMLImageElement>('img.leaflet-tile')].every((img) => img.complete), null, {
      timeout: 15_000,
    })
    .catch(() => {})
  await page.waitForTimeout(ms)
}

async function agenda(page: Page, base: string, path = '/') {
  await page.goto(base + path)
  await page.locator('article').first().waitFor()
  await settle(page)
}

async function openSecondEvent(page: Page) {
  await page.locator('article').nth(1).click()
  await settle(page, 1800)
}

/** As telas, na ordem do README. */
const SHOTS: Shot[] = [
  { name: 'desktop', options: { mobile: false }, run: (page, base) => agenda(page, base) },
  {
    name: 'desktop-details',
    options: { mobile: false },
    run: async (page, base) => {
      await agenda(page, base)
      await openSecondEvent(page)
    },
  },
  { name: 'desktop-dark', options: { mobile: false, dark: true }, run: (page, base) => agenda(page, base, '/?genres=latinas') },
  { name: 'mobile', options: { mobile: true }, run: (page, base) => agenda(page, base) },
  {
    name: 'mobile-filters',
    options: { mobile: true },
    run: async (page, base) => {
      await agenda(page, base)
      await tracked(page, 'filters.open').click()
      await settle(page, 600)
      await tracked(page, 'filters.group', 'Latinas').click()
      await settle(page, 800)
    },
  },
  {
    name: 'mobile-details',
    options: { mobile: true },
    run: async (page, base) => {
      await agenda(page, base)
      await openSecondEvent(page)
    },
  },
  {
    name: 'mobile-map',
    options: { mobile: true },
    run: async (page, base) => {
      await page.goto(base + '/map')
      await settle(page, 3000)
    },
  },
  { name: 'mobile-dark', options: { mobile: true, dark: true }, run: (page, base) => agenda(page, base) },
  {
    name: 'mobile-export',
    options: { mobile: true },
    run: async (page, base) => {
      await agenda(page, base)
      await tracked(page, 'export.open').click()
      await settle(page, 800)
    },
  },
  {
    name: 'mobile-lab-flags',
    options: { mobile: true, flags: ['editor'] },
    run: async (page, base) => {
      await page.goto(base + '/lab')
      await settle(page)
      await page.getByText('ff:editor').first().scrollIntoViewIfNeeded()
      await page.evaluate(() => window.scrollBy(0, -120))
      await settle(page, 500)
    },
  },
  {
    name: 'mobile-details-editor',
    options: { mobile: true, flags: ['editor'] },
    run: async (page, base) => {
      await agenda(page, base)
      await openSecondEvent(page)
      await tracked(page, 'event.open-google-calendar').first().scrollIntoViewIfNeeded()
      await settle(page, 500)
    },
  },
]

export const launchBrowser = () => chromium.launch(CI ? {} : { channel: 'chrome' })

async function newPage(browser: Browser, locale: Locale, { mobile, dark = false, flags = [] }: ShotOptions) {
  const context = await browser.newContext({
    ...(mobile
      ? { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true }
      : { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 }),
    locale,
    timezoneId: 'Europe/Lisbon',
    reducedMotion: 'reduce',
  })
  await context.addInitScript(
    ([locale, dark, flags, tourKey, tourDone]) => {
      localStorage.setItem(tourKey, tourDone)
      localStorage.setItem('locale', locale)
      if (dark) localStorage.setItem('theme', 'dark')
      localStorage.setItem('install-prompt-dismissed', String(Date.now()))
      for (const flag of flags) localStorage.setItem(`ff:${flag}`, '1')
      // O fade dos tiles do Leaflet depende do relógio: sem ele, os tiles aparecem já opacos.
      document.addEventListener('DOMContentLoaded', () => {
        const style = document.createElement('style')
        style.textContent = '.leaflet-tile{opacity:1!important}'
        document.head.append(style)
      })
    },
    [locale, dark, flags, TOUR_KEY, TOUR_DONE] as const,
  )
  await context.route(/^https:\/\/tile\.openstreetmap\.org\//, async (route) => {
    const file = join(TILES_CACHE, new URL(route.request().url()).pathname)
    if (!existsSync(file)) {
      const response = await route.fetch()
      if (!response.ok()) return route.fulfill({ response })
      mkdirSync(dirname(file), { recursive: true })
      writeFileSync(file, await response.body())
    }
    await route.fulfill({ body: readFileSync(file), contentType: 'image/png' })
  })
  const page = await context.newPage()
  // O tempo anda a partir de NOW (o flyTo do mapa precisa dele andando).
  await page.clock.install({ time: NOW })
  return page
}

/** Fotografa as telas (todas, ou só `only`) em `outDir/<nome>.png`. Devolve as que falharam. */
export async function takeShots(browser: Browser, base: string, locale: Locale, outDir: string, only?: readonly string[]) {
  mkdirSync(outDir, { recursive: true })
  const failed: string[] = []
  for (const shot of SHOTS) {
    if (only?.length && !only.includes(shot.name)) continue
    const page = await newPage(browser, locale, shot.options)
    try {
      await shot.run(page, base)
      await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur?.())
      await page.waitForTimeout(300)
      await page.screenshot({ path: join(outDir, `${shot.name}.png`) })
      console.log(`  ok    ${shot.name}`)
    } catch (error) {
      failed.push(shot.name)
      console.log(`  falha ${shot.name}: ${String((error as Error).message).split('\n')[0]}`)
    } finally {
      await page.context().close()
    }
  }
  return failed
}

export type DevServer = { url: string; close: () => void }

/** Sobe o `vite` de `dir` com o mock na porta `port`; o log vai para `logFile`. */
export async function startDevServer(dir: string, port: number, logFile: string): Promise<DevServer> {
  mkdirSync(dirname(logFile), { recursive: true })
  const log = openSync(logFile, 'w')
  const child: ChildProcess = spawn(join(dir, 'node_modules', '.bin', 'vite'), ['--port', String(port), '--strictPort'], {
    cwd: dir,
    // O ambiente vence o .env.local no Vite.
    env: { ...process.env, VITE_USE_MOCK: 'true', VITE_TEST_PAGES: 'false', VITE_MOCK_DELAY_MS: '0', VITE_GOATCOUNTER_CODE: '' },
    stdio: ['ignore', log, log],
    detached: true,
  })
  const close = () => {
    try {
      process.kill(-child.pid!, 'SIGTERM')
    } catch {
      // já saiu
    }
  }
  const url = `http://localhost:${port}`
  for (let i = 0; i < 120; i++) {
    if (child.exitCode !== null) throw new Error(`o Vite saiu (código ${child.exitCode}); veja ${logFile}`)
    try {
      if ((await fetch(url)).ok) return { url, close }
    } catch {
      // ainda subindo
    }
    await new Promise((resolve) => setTimeout(resolve, 500))
  }
  close()
  throw new Error(`o Vite não respondeu em ${url}; veja ${logFile}`)
}
