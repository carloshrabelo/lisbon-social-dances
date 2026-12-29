// Depois do prerender: põe no HTML de cada página o retrato do app já montado (o DOM do #root), para o primeiro
// paint já ser o app, e não uma lista de texto que pisca quando o React monta (src/main.tsx só troca o retrato
// pelo app quando a página está pronta).
//   - agenda e páginas de estilo, comunidade, sobre, instalar, escolas, guia e locais: o retrato de cada uma, nas duas línguas;
//   - páginas de evento: o retrato da agenda da língua (o app abre os detalhes por cima ao montar);
//   - mapa: fica sem retrato (o Leaflet não sai num HTML estático).
// O bloco do prerender (lista de eventos com links e os links dos estilos) continua no HTML, só para leitores
// de tela e buscadores (um <aside> sr-only); o que o retrato já mostra na tela (nome, <h1>, introdução) sai dele.
// Precisa do Chromium do Playwright (no deploy ele já é instalado para o e2e). Sem ele, o build segue sem retrato.
import { readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { preview } from 'vite'
import { root } from './lib/app.ts'

const outDir = join(root, 'dist')
const PHONE = { width: 390, height: 844 }
// Telas de conteúdo que o retrato leva (o resto da página vem com o app).
const SCREENS = 2
const LANGS = { pt: { prefix: '', locale: 'pt-BR' }, en: { prefix: 'en/', locale: 'en-US' } } as const
type Lang = keyof typeof LANGS
// Páginas com retrato próprio, além da agenda e dos estilos (as pastas com index.html na raiz do dist).
const STATIC_PAGES = ['community/', 'about/', 'install/', 'schools/', 'guide/']
// Fora da raiz: páginas de outras línguas, de evento, do mapa, redirecionamentos antigos e assets.
const NOT_LISTING = new Set([
  'en',
  'event',
  'venue',
  'map',
  'assets',
  'evento',
  'mapa',
  'comunidade',
  'info',
  'escolas',
  ...STATIC_PAGES.map((p) => p.slice(0, -1)),
])

const isPage = (dir: string) => {
  try {
    return statSync(join(outDir, dir, 'index.html')).isFile()
  } catch {
    return false
  }
}
// Agenda e páginas de estilo: a raiz e as pastas de estilo (as que não estão na lista acima).
const listingPaths = [
  '',
  ...readdirSync(outDir)
    .filter((dir) => !NOT_LISTING.has(dir) && isPage(dir))
    .map((dir) => `${dir}/`),
]

// Páginas de local (venue/<slug>/).
const venuePaths = readdirSync(join(outDir, 'venue')).map((slug) => `venue/${slug}/`)

let chromium: typeof import('@playwright/test').chromium
try {
  ;({ chromium } = await import('@playwright/test'))
} catch {
  console.warn('snapshot: Playwright indisponível; páginas sem retrato do app.')
  process.exit(0)
}

const server = await preview({ root, logLevel: 'warn', preview: { port: 0, host: '127.0.0.1' } })
const origin = server.resolvedUrls?.local[0]?.replace(/\/$/, '') ?? ''
let browser: Awaited<ReturnType<typeof chromium.launch>>
try {
  browser = await chromium.launch()
} catch (error) {
  console.warn(
    `snapshot: Chromium indisponível (${error instanceof Error ? error.message.split('\n')[0] : String(error)}); páginas sem retrato.`,
  )
  await server.close()
  process.exit(0)
}

/** O DOM do #root de uma página, com o app montado, num celular em Lisboa, no tema claro, sem rede externa. */
async function capture(path: string, lang: Lang) {
  const context = await browser.newContext({
    viewport: PHONE,
    locale: LANGS[lang].locale,
    timezoneId: 'Europe/Lisbon',
    colorScheme: 'light',
    serviceWorkers: 'block',
  })
  // Só o próprio site: nada de analytics, API do Google ou tiles no retrato.
  await context.route('**/*', (route) => (route.request().url().startsWith(origin) ? route.continue() : route.abort()))
  const page = await context.newPage()
  await page.goto(`${origin}/${path}`, { waitUntil: 'networkidle' })
  // O app montado: elementos com data-track (src/analytics/track.ts), que o HTML do prerender não tem.
  await page.waitForSelector('#root [data-track]', { state: 'attached', timeout: 20_000 })
  const html = await page.evaluate((cutAt) => {
    // A rolagem horizontal (a faixa de dias centrada em hoje) não está no DOM: vai num atributo, que um script
    // logo depois do #root reaplica antes do primeiro paint.
    for (const element of document.querySelectorAll<HTMLElement>('#root *'))
      if (element.scrollLeft > 0) element.dataset.snapshotScroll = String(Math.round(element.scrollLeft))
    // Só o começo da página (duas telas): o resto aparece quando o app monta, sem mexer no que está à vista.
    const limit = window.innerHeight * cutAt
    const cut = (parent: Element) => {
      for (const child of [...parent.children]) {
        const box = child.getBoundingClientRect()
        if (box.width === 0 && box.height === 0) continue
        if (box.top > limit) child.remove()
        else if (box.bottom > limit) cut(child)
      }
    }
    const main = document.querySelector('#root main')
    if (main) cut(main)
    return document.getElementById('root')!.innerHTML
  }, SCREENS)
  await context.close()
  return html
}

// Reaplica a rolagem horizontal guardada no retrato (data-snapshot-scroll), antes do primeiro paint.
const SCROLL_SCRIPT =
  "<script>for(const e of document.querySelectorAll('[data-snapshot-scroll]'))e.scrollLeft=+e.dataset.snapshotScroll</script>"

/** Troca o conteúdo do #root pelo retrato e deixa o bloco do prerender só para leitores de tela e buscadores. */
function withSnapshot(file: string, snapshot: string) {
  const html = readFileSync(file, 'utf8')
  const match = /<div id="root">([\s\S]*?<\/main>)\s*<\/div>/.exec(html)
  if (!match) return
  const seo = match[1]
    // O que o retrato já mostra na tela.
    .replace(/<(h1|p)\b[^>]*\bdata-seo-shown\b[^>]*>[\s\S]*?<\/\1>\s*/g, '')
    // Sem o <main>: o retrato já tem o do app.
    .replace(/^\s*<main\b[^>]*>|<\/main>\s*$/g, '')
  const body = `<div id="root"><div data-snapshot>${snapshot}</div><aside class="sr-only">${seo}</aside></div>${SCROLL_SCRIPT}`
  writeFileSync(
    file,
    html.replace(match[0], () => body),
  )
}

const eventDirs = (lang: Lang) => {
  const dir = join(outDir, LANGS[lang].prefix, 'event')
  try {
    return readdirSync(dir).map((slug) => join(dir, slug, 'index.html'))
  } catch {
    return []
  }
}

try {
  let count = 0
  for (const lang of Object.keys(LANGS) as Lang[]) {
    const { prefix } = LANGS[lang]
    for (const path of [...listingPaths, ...STATIC_PAGES, ...venuePaths]) {
      const file = join(outDir, prefix, path, 'index.html')
      const snapshot = await capture(`${prefix}${path}`, lang).catch((error: unknown) => {
        console.warn(`snapshot: /${prefix}${path} sem retrato (${error instanceof Error ? error.message.split('\n')[0] : String(error)}).`)
        return null
      })
      if (snapshot === null) continue
      withSnapshot(file, snapshot)
      count++
      // As páginas de evento abrem sobre a agenda: o retrato dela.
      // O <h1> delas é o título do evento (no bloco do prerender): o da agenda vira texto comum.
      const behindEvent = snapshot.replace(/<(\/?)h1\b/g, '<$1div')
      if (path === '') for (const eventFile of eventDirs(lang)) withSnapshot(eventFile, behindEvent)
    }
  }
  console.log(`snapshot: retrato do app em ${count} páginas (e nas de evento, com o da agenda).`)
} finally {
  await browser.close()
  await server.close()
}
