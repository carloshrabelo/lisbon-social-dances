// Gera as páginas estáticas depois do `vite build` (SEO sem servidor: GitHub Pages):
//   dist/event/<slug>/index.html  — uma por evento (de ontem a 90 dias à frente: o período do cache)
//   dist/index.html                — agenda com a lista dos próximos eventos
//   dist/<estilo>/index.html       — uma por página de estilo (src/domain/genrePages.ts), com os eventos dela
//   dist/map/, community/, about/, schools/ — páginas fixas com o <head> de cada uma
//   dist/en/…                      — tudo isso em inglês (/en/, /en/<estilo>/, /en/event/<slug>/, /en/map/…)
//   dist/404.html                  — fallback de SPA (cópia do index.html original)
//   dist/sitemap.xml               — rotas fixas, estilos e eventos futuros, nas duas línguas (com hreflang)
//   dist/evento/<slug>/, mapa/…    — redirecionam das rotas antigas (em português) para as novas
//   dist/events-cache.json         — cache dos eventos (o app o usa quando a Google Calendar API falha)
// Com o mock (VITE_USE_MOCK), os eventos vêm dele; com a API, do cache (scripts/lib/eventsCache.ts:
// gerado de novo se tiver mais de 6 horas, com o publicado no site como base se a API falhar). Sem
// nenhum, o build segue só com as páginas fixas.
import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { root, startApp } from './lib/app.ts'
import { CACHE_PATH, loadCachedEvents, readCache } from './lib/eventsCache.ts'
import type { DatesModule, IsoDate, ScriptEvent } from './lib/types.ts'

type PageLang = 'pt' | 'en'
type GenrePage = { slug: string; filter: string }
type StaticPagePath = 'map/' | 'community/' | 'about/' | 'schools/'

type PrerenderModule = {
  PAGE_LANGS: readonly PageLang[]
  eventPagePath: (event: ScriptEvent, lang?: PageLang) => string
  genreRoutes: () => string[]
  legacyEventPagePath: (event: ScriptEvent) => string
  renderRedirectPage: (url: string) => string
  loadEvents: (from: IsoDate, to: IsoDate) => Promise<ScriptEvent[]>
  renderEventPage: (template: string, event: ScriptEvent, siteUrl: string, lang: PageLang) => string
  renderHomePage: (template: string, events: ScriptEvent[], siteUrl: string, lang: PageLang) => string
  renderGenrePage: (template: string, page: GenrePage, events: ScriptEvent[], siteUrl: string, lang: PageLang) => string
  renderStaticPage: (template: string, path: StaticPagePath, siteUrl: string, lang: PageLang) => string
  renderSitemap: (siteUrl: string, routes: readonly string[], events: ScriptEvent[], today: IsoDate) => string
}

const outDir = join(root, 'dist')
const siteUrl = process.env.SITE_URL ?? (process.env.GITHUB_PAGES ? 'https://lisbondance.com/' : 'http://localhost:4173/')
const PUBLIC_ROUTES = ['', 'map/', 'community/', 'about/']
// Páginas fixas com <head> próprio (Escolas, oculta, sai com noindex e fica fora do sitemap).
const STATIC_PAGES: StaticPagePath[] = ['map/', 'community/', 'about/', 'schools/']
// Rotas antigas, em português → novas: páginas que só redirecionam (links já compartilhados).
const LEGACY_ROUTES: Record<string, string> = { 'mapa/': 'map/', 'comunidade/': 'community/', 'info/': 'about/', 'escolas/': 'schools/' }
// Eventos de ontem ainda têm página (a madrugada); o sitemap só tem os futuros. Link de evento mais
// antigo abre pelo app (busca o dia na API), sem a página estática.
const DAYS_BEFORE = 1
const DAYS_AFTER = 90

// A chave da API é restrita por referer (o site): a mesma origem do app.
const app = await startApp({ name: 'prerender', referer: siteUrl })
try {
  const {
    PAGE_LANGS,
    eventPagePath,
    genreRoutes,
    legacyEventPagePath,
    loadEvents,
    renderEventPage,
    renderGenrePage,
    renderHomePage,
    renderRedirectPage,
    renderStaticPage,
    renderSitemap,
  } = await app.load<PrerenderModule>('/src/seo/prerender.ts')
  const { GENRE_PAGES } = await app.load<{ GENRE_PAGES: readonly GenrePage[] }>('/src/domain/genrePages.ts')
  const { addDays, todayIso } = await app.load<DatesModule>('/src/lib/dates.ts')
  const { USE_MOCK, WINDOW_DAYS } = await app.load<{ USE_MOCK: boolean; WINDOW_DAYS: number }>('/src/api/config.ts')
  const { agendaToday, lisbonMidnight } = await app.load<DatesModule & { agendaToday: () => IsoDate }>('/src/lib/dates.ts')
  const { itemsInWindow } = await app.load<{ itemsInWindow: (items: unknown[], timeMin: Date, timeMax: Date) => unknown[] }>(
    '/src/api/eventsCache.ts',
  )
  const { initialEventsScript } = await app.load<{ initialEventsScript: (data: unknown) => string }>('/src/api/initialEvents.ts')
  const { slugDate } = await app.load<{ slugDate: (slug: string) => IsoDate | undefined }>('/src/domain/slug.ts')

  const template = readFileSync(join(outDir, 'index.html'), 'utf8')
  writeFileSync(join(outDir, '404.html'), template)

  const today = todayIso()
  let events: ScriptEvent[] = []
  try {
    const [from, to] = [addDays(today, -DAYS_BEFORE), addDays(today, DAYS_AFTER)]
    if (USE_MOCK) events = await loadEvents(from, to)
    else {
      events = await loadCachedEvents(app, from, to)
      copyFileSync(CACHE_PATH, join(outDir, 'events-cache.json'))
    }
  } catch (error) {
    console.warn(`prerender: eventos indisponíveis (${error instanceof Error ? error.message : String(error)}); só páginas fixas.`)
  }

  const writePage = (path: string, html: string) => {
    mkdirSync(join(outDir, path), { recursive: true })
    writeFileSync(join(outDir, path, 'index.html'), html)
  }
  // Janela de eventos embutida no HTML (src/api/initialEvents.ts): a agenda e os detalhes aparecem sem
  // esperar o SWR nem a API, que atualizam em seguida. Uma por dia de início (várias páginas repetem).
  const cache = USE_MOCK ? undefined : readCache()
  const agendaStart = agendaToday()
  const windowScripts = new Map<IsoDate, string>()
  const windowScript = (start: IsoDate) => {
    if (!cache) return ''
    let script = windowScripts.get(start)
    if (script === undefined) {
      const end = addDays(start, WINDOW_DAYS)
      const items = itemsInWindow(cache.items, lisbonMidnight(start), lisbonMidnight(end))
      script = initialEventsScript({ generatedAt: cache.generatedAt, page: { start, end, items } })
      windowScripts.set(start, script)
    }
    return script
  }
  const withWindow = (html: string, start: IsoDate) => {
    const script = windowScript(start)
    return script ? html.replace('</head>', `${script}\n</head>`) : html
  }

  for (const event of events) {
    // O mesmo início do feed que o eventsLoader escolhe para o link direto: a agenda de hoje, ou o dia
    // do evento quando ele cai fora da primeira janela.
    const day = slugDate(event.slug) ?? agendaStart
    const start = day >= agendaStart && day < addDays(agendaStart, WINDOW_DAYS) ? agendaStart : day
    for (const lang of PAGE_LANGS) writePage(eventPagePath(event, lang), withWindow(renderEventPage(template, event, siteUrl, lang), start))
    writePage(legacyEventPagePath(event), renderRedirectPage(`${siteUrl}${eventPagePath(event)}`))
  }
  for (const [from, to] of Object.entries(LEGACY_ROUTES)) writePage(from, renderRedirectPage(`${siteUrl}${to}`))

  const upcoming = events.filter((event) => event.end.getTime() > Date.now())
  // Páginas por idioma (para o resumo no fim).
  const pages: Record<PageLang, number> = { pt: 0, en: 0 }
  const writeLangPage = (lang: PageLang, path: string, html: string) => {
    writePage(`${lang === 'en' ? 'en/' : ''}${path}`, html)
    pages[lang]++
  }
  for (const lang of PAGE_LANGS) {
    // Primeira janela da agenda no HTML: os cards aparecem sem esperar a API.
    writeLangPage(lang, '', withWindow(renderHomePage(template, upcoming, siteUrl, lang), agendaStart))
    for (const page of GENRE_PAGES)
      writeLangPage(lang, `${page.slug}/`, withWindow(renderGenrePage(template, page, upcoming, siteUrl, lang), agendaStart))
    for (const path of STATIC_PAGES) writeLangPage(lang, path, renderStaticPage(template, path, siteUrl, lang))
  }
  if (cache) console.log(`prerender: janelas de eventos embutidas no HTML (${windowScripts.size} dias de início).`)
  writeFileSync(join(outDir, 'sitemap.xml'), renderSitemap(siteUrl, [...PUBLIC_ROUTES, ...genreRoutes()], upcoming, today))

  const sitemapUrls = (PUBLIC_ROUTES.length + genreRoutes().length + upcoming.length) * PAGE_LANGS.length
  console.log(
    `prerender: ${events.length} eventos (uma página por idioma); páginas fixas e de estilo: ${pages.pt} em português, ${pages.en} em inglês (+ ${events.length} de evento em cada); ${sitemapUrls} URLs no sitemap.`,
  )
} finally {
  await app.close()
}
