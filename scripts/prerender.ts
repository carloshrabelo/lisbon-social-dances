// Gera as páginas estáticas depois do `vite build` (SEO sem servidor: GitHub Pages):
//   dist/event/<slug>/index.html  — uma por evento (de 30 dias atrás a 90 à frente)
//   dist/event/<série>/index.html  — link fixo dos eventos que se repetem: a próxima edição
//                                    ou, sem nenhuma marcada, a última (src/domain/series.ts)
//   dist/index.html                — agenda com a lista dos próximos eventos
//   dist/guide/, venue/<local>/     — guia e páginas de local (src/domain/venuePages.ts)
//   dist/<estilo>/index.html       — uma por página de estilo (src/domain/genrePages.ts), com os eventos dela
//   dist/map/, community/, about/, schools/ — páginas fixas com o <head> de cada uma
//   dist/en/…                      — tudo isso em inglês (/en/, /en/<estilo>/, /en/event/<slug>/, /en/map/…)
//   dist/404.html                  — fallback de SPA (cópia do index.html original)
//   dist/sitemap.xml               — rotas fixas, estilos e eventos futuros, nas duas línguas (com hreflang)
//   dist/og-cards.json             — dados das imagens de compartilhamento (og-images.ts as desenha e apaga o arquivo)
//   dist/evento/<slug>/, mapa/…    — redirecionam das rotas antigas (em português) para as novas
//   dist/events-cache.json         — cache dos eventos (o app o usa quando a Google Calendar API falha)
// Com o mock (VITE_USE_MOCK), os eventos vêm dele; com a API, do cache (scripts/lib/eventsCache.ts:
// gerado de novo se tiver mais de 6 horas, com o publicado no site como base se a API falhar). Sem
// nenhum, o build segue só com as páginas fixas.
import { copyFileSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { root, startApp } from './lib/app.ts'
import { CACHE_PATH, loadCachedEvents, loadLastEditions, loadPastEvents, readCache } from './lib/eventsCache.ts'
import type { DatesModule, IsoDate, OgCard, ScriptEvent } from './lib/types.ts'

type PageLang = 'pt' | 'en'
type GenrePage = { slug: string; filter: string }
type VenuePage = { slug: string }
type StaticPagePath = 'map/' | 'community/' | 'about/' | 'install/' | 'schools/'

type PrerenderModule = {
  PAGE_LANGS: readonly PageLang[]
  eventPagePath: (event: ScriptEvent, lang?: PageLang) => string
  genreRoutes: () => string[]
  contentRoutes: () => string[]
  VENUE_PAGES: readonly VenuePage[]
  UPCOMING_DAYS: number
  withPageSlugs: (events: ScriptEvent[]) => ScriptEvent[]
  legacyEventPagePath: (event: ScriptEvent) => string
  renderRedirectPage: (url: string) => string
  loadEvents: (from: IsoDate, to: IsoDate) => Promise<ScriptEvent[]>
  ogCard: (event: ScriptEvent, lang: PageLang) => OgCard
  renderEventPage: (template: string, event: ScriptEvent, siteUrl: string, lang: PageLang, card?: OgCard) => string
  renderHomePage: (template: string, events: ScriptEvent[], siteUrl: string, lang: PageLang) => string
  renderGenrePage: (
    template: string,
    page: GenrePage,
    events: ScriptEvent[],
    siteUrl: string,
    lang: PageLang,
    firstWindow: ScriptEvent[],
  ) => string
  renderVenuePage: (template: string, page: VenuePage, events: ScriptEvent[], siteUrl: string, lang: PageLang) => string
  renderGuidePage: (template: string, events: ScriptEvent[], siteUrl: string, lang: PageLang) => string
  renderStaticPage: (template: string, path: StaticPagePath, siteUrl: string, lang: PageLang) => string
  renderSitemap: (siteUrl: string, routes: readonly string[], events: ScriptEvent[], today: IsoDate) => string
}

const outDir = join(root, 'dist')
const siteUrl = process.env.SITE_URL ?? (process.env.GITHUB_PAGES ? 'https://lisbondance.com/' : 'http://localhost:4173/')
const PUBLIC_ROUTES = ['', 'map/', 'community/', 'about/', 'install/']
// Páginas fixas com <head> próprio (Escolas, oculta, sai com noindex e fica fora do sitemap).
const STATIC_PAGES: StaticPagePath[] = ['map/', 'community/', 'about/', 'install/', 'schools/']
// Rotas antigas, em português → novas: páginas que só redirecionam (links já compartilhados).
const LEGACY_ROUTES: Record<string, string> = { 'mapa/': 'map/', 'comunidade/': 'community/', 'info/': 'about/', 'escolas/': 'schools/' }
// Eventos de ontem ainda estão no cache (a madrugada); os mais antigos, até 30 dias, vêm de um arquivo à parte
// (loadPastEvents): a página continua no ar, com links para os próximos do mesmo estilo e local, em vez de virar 404
// no dia seguinte. O sitemap só tem os futuros. Link de evento ainda mais antigo abre pelo app (busca o dia na API).
const DAYS_BEFORE = 1
// Código de cada página (chaves do manifesto do Vite), para o modulepreload. O mapa (Leaflet) só na página do mapa.
const DANCE = ['src/pages/Dance.tsx']
const STATIC_PAGE_CODE: Record<StaticPagePath, string[]> = {
  'map/': ['src/pages/MapPage.tsx', 'src/features/map/EventsMap.tsx'],
  'community/': ['src/pages/Community.tsx'],
  'about/': ['src/pages/Info.tsx'],
  'install/': ['src/pages/Install.tsx'],
  'schools/': ['src/pages/Schools.tsx'],
}
const DAYS_AFTER = 90

// A chave da API é restrita por referer (o site): a mesma origem do app.
const app = await startApp({ name: 'prerender', referer: siteUrl })
try {
  const {
    PAGE_LANGS,
    UPCOMING_DAYS,
    VENUE_PAGES,
    contentRoutes,
    eventPagePath,
    genreRoutes,
    legacyEventPagePath,
    loadEvents,
    ogCard,
    renderEventPage,
    renderGenrePage,
    renderGuidePage,
    renderHomePage,
    renderRedirectPage,
    renderStaticPage,
    renderSitemap,
    renderVenuePage,
    withPageSlugs,
  } = await app.load<PrerenderModule>('/src/seo/prerender.ts')
  const { GENRE_PAGES } = await app.load<{ GENRE_PAGES: readonly GenrePage[] }>('/src/domain/genrePages.ts')
  const { addDays, todayIso } = await app.load<DatesModule>('/src/lib/dates.ts')
  const { USE_MOCK, WINDOW_DAYS } = await app.load<{ USE_MOCK: boolean; WINDOW_DAYS: number }>('/src/api/config.ts')
  const { agendaToday, lisbonMidnight } = await app.load<DatesModule>('/src/lib/dates.ts')
  const { itemsInWindow } = await app.load<{ itemsInWindow: (items: unknown[], timeMin: Date, timeMax: Date) => unknown[] }>(
    '/src/api/eventsCache.ts',
  )
  const { initialEventsScript } = await app.load<{ initialEventsScript: (data: unknown) => string }>('/src/api/initialEvents.ts')
  const { slugDate } = await app.load<{ slugDate: (slug: string) => IsoDate | undefined }>('/src/domain/slug.ts')

  const template = readFileSync(join(outDir, 'index.html'), 'utf8')
  writeFileSync(join(outDir, '404.html'), template)
  const preload = preloader(template)

  const today = todayIso()
  let events: ScriptEvent[] = []
  let past: ScriptEvent[] = []
  let lastEditions: ScriptEvent[] = []
  try {
    const [from, to] = [addDays(today, -DAYS_BEFORE), addDays(today, DAYS_AFTER)]
    if (USE_MOCK) events = await loadEvents(from, to)
    else {
      events = await loadCachedEvents(app, from, to)
      copyFileSync(CACHE_PATH, join(outDir, 'events-cache.json'))
      const current = new Set(events.map((event) => event.slug))
      past = (await loadPastEvents(app)).filter((event) => !current.has(event.slug))
      lastEditions = await loadLastEditions(app)
    }
  } catch (error) {
    console.warn(`prerender: eventos indisponíveis (${error instanceof Error ? error.message : String(error)}); só páginas fixas.`)
  }

  events = withPageSlugs(events)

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

  // Imagens de compartilhamento, desenhadas depois (scripts/og-images.ts). Uma por arquivo: o link fixo de uma série
  // mostra a próxima edição, a primeira da lista.
  const cards = new Map<string, OgCard>()
  for (const event of events) {
    // O mesmo início do feed que o eventsLoader escolhe para o link direto: a agenda de hoje, ou o dia
    // do evento quando ele cai fora da primeira janela.
    const day = slugDate(event.slug) ?? agendaStart
    const start = day >= agendaStart && day < addDays(agendaStart, WINDOW_DAYS) ? agendaStart : day
    for (const lang of PAGE_LANGS) {
      const own = ogCard(event, lang)
      const card = cards.get(own.path) ?? own
      cards.set(card.path, card)
      const html = withWindow(preload(renderEventPage(template, event, siteUrl, lang, card), DANCE), start)
      writePage(eventPagePath(event, lang), html)
      if (event.pageSlug) writePage(eventPagePath({ ...event, slug: event.pageSlug }, lang), html)
    }
    writePage(legacyEventPagePath(event), renderRedirectPage(`${siteUrl}${eventPagePath(event)}`))
  }
  writeFileSync(join(outDir, 'og-cards.json'), JSON.stringify([...cards.values()]))
  // Já passaram: com a imagem geral e sem a janela de eventos embutida (o cache não tem esses dias).
  for (const event of past) {
    for (const lang of PAGE_LANGS) writePage(eventPagePath(event, lang), preload(renderEventPage(template, event, siteUrl, lang), DANCE))
    writePage(legacyEventPagePath(event), renderRedirectPage(`${siteUrl}${eventPagePath(event)}`))
  }
  // Séries sem próxima edição marcada: o link fixo continua na última, com o canonical nele mesmo.
  const linked = new Set(events.flatMap(({ pageSlug }) => pageSlug ?? []))
  for (const event of lastEditions) {
    if (!event.series || linked.has(event.series)) continue
    const page = { ...event, slug: event.series }
    for (const lang of PAGE_LANGS) writePage(eventPagePath(page, lang), preload(renderEventPage(template, page, siteUrl, lang), DANCE))
  }
  for (const [from, to] of Object.entries(LEGACY_ROUTES)) writePage(from, renderRedirectPage(`${siteUrl}${to}`))

  const upcoming = events.filter((event) => event.end.getTime() > Date.now())
  const startingBefore = (list: ScriptEvent[], day: IsoDate) => list.filter((event) => event.start < lisbonMidnight(day))
  // O que o app usa em cada página: a primeira janela da agenda (estilos) e as próximas semanas (guia e locais).
  const firstWindow = startingBefore(events, addDays(agendaStart, WINDOW_DAYS)).filter((event) => event.end > lisbonMidnight(agendaStart))
  const nextWeeks = startingBefore(upcoming, addDays(today, UPCOMING_DAYS))
  // Páginas por idioma (para o resumo no fim).
  const pages: Record<PageLang, number> = { pt: 0, en: 0 }
  const writeLangPage = (lang: PageLang, path: string, html: string) => {
    writePage(`${lang === 'en' ? 'en/' : ''}${path}`, html)
    pages[lang]++
  }
  for (const lang of PAGE_LANGS) {
    // Primeira janela da agenda no HTML: os cards aparecem sem esperar a API.
    writeLangPage(lang, '', withWindow(preload(renderHomePage(template, upcoming, siteUrl, lang), DANCE), agendaStart))
    for (const page of GENRE_PAGES)
      writeLangPage(
        lang,
        `${page.slug}/`,
        withWindow(preload(renderGenrePage(template, page, upcoming, siteUrl, lang, firstWindow), DANCE), agendaStart),
      )
    writeLangPage(lang, 'guide/', preload(renderGuidePage(template, nextWeeks, siteUrl, lang), ['src/pages/Guide.tsx']))
    for (const page of VENUE_PAGES)
      writeLangPage(
        lang,
        `venue/${page.slug}/`,
        preload(renderVenuePage(template, page, nextWeeks, siteUrl, lang), ['src/pages/VenuePage.tsx']),
      )
    for (const path of STATIC_PAGES)
      writeLangPage(lang, path, preload(renderStaticPage(template, path, siteUrl, lang), STATIC_PAGE_CODE[path]))
  }
  if (cache) console.log(`prerender: janelas de eventos embutidas no HTML (${windowScripts.size} dias de início).`)
  const routes = [...PUBLIC_ROUTES, ...genreRoutes(), ...contentRoutes()]
  const sitemap = renderSitemap(siteUrl, routes, upcoming, today)
  writeFileSync(join(outDir, 'sitemap.xml'), sitemap)

  const sitemapUrls = sitemap.split('<loc>').length - 1
  console.log(
    `prerender: ${events.length} eventos e ${past.length} já passados (uma página por idioma); páginas fixas, de estilo e de local: ${pages.pt} em português, ${pages.en} em inglês; ${sitemapUrls} URLs no sitemap.`,
  )
} finally {
  await app.close()
}
// O manifesto só serve ao prerender: não vai para o site.
rmSync(join(outDir, '.vite'), { recursive: true, force: true })

type ManifestChunk = { file: string; imports?: string[]; dynamicImports?: string[]; css?: string[] }

/**
 * Põe no <head> de uma página o modulepreload do código da rota dela (o chunk lazy e tudo o que ele importa),
 * e o preload das fontes do primeiro paint. Sem isso, o navegador só pede o chunk da rota depois de baixar e
 * rodar o index.js (uma cascata de ~2 s no 3G).
 */
function preloader(template: string) {
  const manifest = JSON.parse(readFileSync(join(outDir, '.vite', 'manifest.json'), 'utf8')) as Record<string, ManifestChunk>
  // Prefixo dos assets (base do Vite), como no script de entrada do index.html.
  const base = /src="([^"]*)assets\/index-[^"]+\.js"/.exec(template)?.[1] ?? '/'
  const files = (keys: readonly string[]) => {
    const js = new Set<string>()
    const css = new Set<string>()
    const visit = (key: string) => {
      const chunk = manifest[key]
      if (!chunk || js.has(chunk.file)) return
      js.add(chunk.file)
      for (const file of chunk.css ?? []) css.add(file)
      for (const child of chunk.imports ?? []) visit(child)
    }
    for (const key of keys) visit(key)
    return { js: [...js].filter((file) => !template.includes(file)), css: [...css].filter((file) => !template.includes(file)) }
  }
  const assets = readdirSync(join(outDir, 'assets'))
  // Texto (Nunito) e títulos (Fredoka), subconjunto latin: o que o primeiro paint usa.
  const fonts = ['nunito-latin-wght-normal-', 'fredoka-latin-wght-normal-'].flatMap((prefix) =>
    assets.filter((file) => file.startsWith(prefix) && file.endsWith('.woff2')),
  )
  const fontLinks = fonts.map((file) => `<link rel="preload" as="font" type="font/woff2" crossorigin href="${base}assets/${file}">`)
  const cache = new Map<string, string>()
  return (html: string, keys: readonly string[]) => {
    const id = keys.join()
    let links = cache.get(id)
    if (links === undefined) {
      const { js, css } = files(keys)
      links = [
        ...fontLinks,
        ...css.map((file) => `<link rel="preload" as="style" crossorigin href="${base}${file}">`),
        ...js.map((file) => `<link rel="modulepreload" crossorigin href="${base}${file}">`),
      ].join('\n    ')
      cache.set(id, links)
    }
    // Antes dos modulepreload do index.html, no começo do <head>: antes do JSON dos eventos, que é grande.
    const at = html.indexOf('<link rel="modulepreload"')
    return at === -1 ? html.replace('</head>', `    ${links}\n</head>`) : `${html.slice(0, at)}${links}\n    ${html.slice(at)}`
  }
}
