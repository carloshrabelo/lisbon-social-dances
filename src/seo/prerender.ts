// Páginas estáticas geradas no build (scripts/prerender.ts), lidas por buscadores e redes sociais
// sem executar JavaScript. Ao abrir no navegador, o React substitui o conteúdo de #root pelo app.
// Roda no Node (via Vite ssrLoadModule): nada de window/document aqui.
//
// Cada página sai nas duas línguas: em português na raiz (/, /bachata/, /event/<slug>/, /about/) e em inglês
// sob /en/, com o <head> (título, descrição, canonical, hreflang, Open Graph, JSON-LD) da versão.

import { type IsoDate, lisbonDate } from '../lib/dates'
import type { DanceEvent } from '../domain/event'
import { matchesGenres } from '../domain/genreFilter'
import { GENRE_PAGES, type GenrePage, type GenrePageSlug } from '../domain/genrePages'
import { visibleGenres } from '../domain/genres'
import { formatDayHeading, formatTimeRange } from '../features/events/format'
import { LOCALE_OF, type PageLang } from '../i18n/localePath'
import { MESSAGES } from '../i18n/messages'
import { translatePrice } from '../domain/price/translatePrice'
import { APP_FULL_NAME } from '../app'
import { eventHead, eventPageUrl, eventSummary, genreHead, genrePageTexts, homeHead, type PageHead } from './pageHeads'
import { alternatesOf, genreSitePath, HREFLANG, OG_LOCALE, pageUrl, type SitePath } from './urls'

/** Idiomas de todas as páginas. */
export const PAGE_LANGS: readonly PageLang[] = ['pt', 'en']

/** Quantos eventos entram na lista da agenda e de cada página de estilo. */
const LIST_SIZE = 40

export { loadEvents } from '../api/loadEvents'

/** Pasta da página de um evento no dist/ (en/event/<slug>/ em inglês). */
export const eventPagePath = (event: DanceEvent, lang: PageLang = 'pt') => `${lang === 'en' ? 'en/' : ''}event/${event.slug}/`

/** Caminho antigo, em português, da página de um evento (ainda nas agendas e links já compartilhados). */
export const legacyEventPagePath = (event: DanceEvent) => `evento/${event.slug}/`

/** Caminhos das páginas de estilo ('bachata/'), para o sitemap e o build. */
export const genreRoutes = (): SitePath[] => GENRE_PAGES.map(({ slug }) => genreSitePath(slug))

/**
 * Página estática que só redireciona (rotas antigas, em português). O JavaScript mantém a busca e o
 * hash da URL; o meta refresh cobre quem não executa JavaScript, e o canonical aponta o buscador
 * para a página nova.
 */
export function renderRedirectPage(url: string): string {
  const href = escapeHtml(url)
  return `<!doctype html>
<html lang="pt-BR">
<head>
<meta charset="utf-8">
<title>Lisbon Dance with Pas de Deux</title>
<link rel="canonical" href="${href}">
<meta name="robots" content="noindex">
<meta http-equiv="refresh" content="0; url=${href}">
<script>location.replace(${JSON.stringify(url).replaceAll('<', '\\u003c')} + location.search + location.hash)</script>
</head>
<body><p><a href="${href}">${href}</a></p></body>
</html>
`
}

/** Página de um evento: <head> próprio (título, descrição, canonical, Open Graph, JSON-LD) e conteúdo. */
export function renderEventPage(template: string, event: DanceEvent, siteUrl: string, lang: PageLang = 'pt'): string {
  const t = MESSAGES[LOCALE_OF[lang]]
  const { when } = eventSummary(event, lang)
  const genres = visibleGenres(event.genres).join(', ') || event.rawTag

  const body = `<main class="mx-auto max-w-3xl space-y-4 p-6">
  <p><a href="${pageUrl(siteUrl, '', lang)}">${APP_FULL_NAME}</a></p>
  <article class="space-y-3">
    <h1 class="text-2xl font-semibold">${escapeHtml(event.title)}</h1>
    <p><time datetime="${event.start.toISOString()}">${escapeHtml(when)}</time></p>
    ${event.status === 'cancelled' ? `<p><strong>${escapeHtml(t.event.cancelled)}</strong></p>` : ''}
    ${genres ? `<p>${escapeHtml(genres)}</p>` : ''}
    ${event.price ? `<p>${escapeHtml(translatePrice(event.price, LOCALE_OF[lang]))}</p>` : ''}
    ${event.venue ? `<address>${escapeHtml([event.venue.name, event.venue.address].filter(Boolean).join(', '))}</address>` : ''}
    ${event.description ? `<div>${paragraphs(event.description)}</div>` : ''}
  </article>
</main>`

  return withBody(withHead(template, eventHead({ siteUrl, lang }, event), { article: true }), body)
}

/** Agenda: próximos eventos como links (o buscador chega às páginas de cada um) e a lista dos estilos. */
/**
 * Marca o que o app já mostra na tela (o nome no header, o <h1> e a introdução da página de estilo): com o retrato
 * do app no HTML (scripts/snapshot.ts), esses trechos saem do bloco para leitores de tela e buscadores, que fica só
 * com a lista de eventos e os links dos estilos.
 */
const SHOWN = 'data-seo-shown'

export function renderHomePage(template: string, events: readonly DanceEvent[], siteUrl: string, lang: PageLang = 'pt'): string {
  const t = MESSAGES[LOCALE_OF[lang]]
  const upcoming = events.slice(0, LIST_SIZE)
  const body = `<main class="mx-auto max-w-3xl space-y-4 p-6">
  <h1 ${SHOWN} class="text-2xl font-semibold">${APP_FULL_NAME}</h1>
  <p ${SHOWN}>${escapeHtml(t.seo.homeDescription)}</p>
${eventList(upcoming, siteUrl, lang)}
${stylesNav(siteUrl, lang)}
</main>`
  return withBody(withHead(template, homeHead({ siteUrl, lang }, upcoming)), body)
}

/** Página de estilo (/bachata/, /en/bachata/): <h1>, introdução, os próximos eventos do estilo e os outros estilos. */
export function renderGenrePage(
  template: string,
  page: GenrePage & { slug: GenrePageSlug },
  events: readonly DanceEvent[],
  siteUrl: string,
  lang: PageLang,
): string {
  const t = MESSAGES[LOCALE_OF[lang]]
  const { heading, intro } = genrePageTexts(lang, page.slug)
  const upcoming = events.filter((event) => matchesGenres(event.genres, [page.filter])).slice(0, LIST_SIZE)
  const body = `<main class="mx-auto max-w-3xl space-y-4 p-6">
  <p ${SHOWN}><a href="${pageUrl(siteUrl, '', lang)}">${APP_FULL_NAME}</a></p>
  <h1 ${SHOWN} class="text-2xl font-semibold">${escapeHtml(heading)}</h1>
  <p ${SHOWN}>${escapeHtml(intro)}</p>
  <h2 class="text-lg font-semibold">${escapeHtml(t.seo.upcoming)}</h2>
${upcoming.length > 0 ? eventList(upcoming, siteUrl, lang) : `  <p>${escapeHtml(t.seo.noUpcoming)}</p>`}
${stylesNav(siteUrl, lang, page.slug)}
</main>`
  return withBody(withHead(template, genreHead({ siteUrl, lang }, page, upcoming)), body)
}

/** Páginas fixas (mapa, comunidade, sobre, escolas): o <head> da página; o conteúdo vem do app. */
const STATIC_PAGES = {
  'map/': (t: (typeof MESSAGES)['pt-BR']) => ({ title: t.seo.mapTitle, description: t.seo.mapDescription, heading: t.nav.map }),
  'community/': (t: (typeof MESSAGES)['pt-BR']) => ({
    title: t.seo.communityTitle,
    description: t.seo.communityDescription,
    heading: t.nav.community,
  }),
  'about/': (t: (typeof MESSAGES)['pt-BR']) => ({ title: t.seo.infoTitle, description: t.seo.infoDescription, heading: t.nav.info }),
  'schools/': (t: (typeof MESSAGES)['pt-BR']) => ({ title: t.seo.schoolsTitle, description: t.schools.text, heading: t.nav.schools }),
}
export type StaticPagePath = keyof typeof STATIC_PAGES

/** Página fixa num idioma. Escolas está oculta: sai com noindex (e fica fora do sitemap). */
export function renderStaticPage(template: string, path: StaticPagePath, siteUrl: string, lang: PageLang): string {
  const { title, description, heading } = STATIC_PAGES[path](MESSAGES[LOCALE_OF[lang]])
  const head: PageHead = { title, description, canonical: pageUrl(siteUrl, path, lang), alternates: alternatesOf(siteUrl, path), lang }
  const body = `<main class="mx-auto max-w-3xl space-y-4 p-6">
  <p ${SHOWN}><a href="${pageUrl(siteUrl, '', lang)}">${APP_FULL_NAME}</a></p>
  <h1 ${SHOWN} class="text-2xl font-semibold">${escapeHtml(heading)}</h1>
  <p ${SHOWN}>${escapeHtml(description)}</p>
${stylesNav(siteUrl, lang)}
</main>`
  return withBody(withHead(template, head, { noindex: path === 'schools/' }), body)
}

/**
 * sitemap.xml com as rotas fixas, as páginas de estilo e as dos eventos, cada uma nas duas línguas, com as
 * alternativas (xhtml:link hreflang) em cada entrada. `lastmod` do evento é a última alteração no calendário
 * (o buscador só volta às páginas que mudaram); das rotas fixas, o dia do build.
 */
export function renderSitemap(siteUrl: string, routes: readonly SitePath[], events: readonly DanceEvent[], today: IsoDate): string {
  const entries = (path: SitePath, lastmod: IsoDate, changefreq: string) => {
    const alternates = alternatesOf(siteUrl, path)
    const links = [
      ...PAGE_LANGS.map((lang) => `<xhtml:link rel="alternate" hreflang="${HREFLANG[lang]}" href="${alternates[lang]}"/>`),
      `<xhtml:link rel="alternate" hreflang="x-default" href="${alternates.pt}"/>`,
    ].join('')
    return PAGE_LANGS.map(
      (lang) => `  <url><loc>${alternates[lang]}</loc><lastmod>${lastmod}</lastmod><changefreq>${changefreq}</changefreq>${links}</url>`,
    )
  }
  const urls = [
    ...routes.flatMap((route) => entries(route, today, 'daily')),
    ...events.flatMap((event) => entries(eventPagePath(event), event.updated ? lisbonDate(event.updated) : today, 'weekly')),
  ]
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">
${urls.join('\n')}
</urlset>
`
}

/** Lista de eventos com link para a página de cada um, no idioma da página. */
function eventList(events: readonly DanceEvent[], siteUrl: string, lang: PageLang): string {
  const locale = LOCALE_OF[lang]
  const items = events.map((event) => {
    const when = `${formatDayHeading(lisbonDate(event.start), locale)}, ${formatTimeRange(event, locale)}`
    return `    <li><a href="${eventPageUrl({ siteUrl, lang }, event)}">${escapeHtml(event.title)}</a> — <time datetime="${event.start.toISOString()}">${escapeHtml(when)}</time>${event.venue ? ` · ${escapeHtml(event.venue.name)}` : ''}</li>`
  })
  return `  <ul class="space-y-1">\n${items.join('\n')}\n  </ul>`
}

/** Links para todas as páginas de estilo, no idioma da página (a atual, sem link). */
function stylesNav(siteUrl: string, lang: PageLang, current?: GenrePageSlug): string {
  const t = MESSAGES[LOCALE_OF[lang]]
  const items = GENRE_PAGES.map(({ slug }) => {
    const { heading } = genrePageTexts(lang, slug)
    return slug === current
      ? `    <li aria-current="page">${escapeHtml(heading)}</li>`
      : `    <li><a href="${pageUrl(siteUrl, genreSitePath(slug), lang)}">${escapeHtml(heading)}</a></li>`
  })
  return `  <nav aria-label="${escapeHtml(t.seo.styles)}">
  <h2 class="text-lg font-semibold">${escapeHtml(t.seo.styles)}</h2>
  <ul>
${items.join('\n')}
  </ul>
  </nav>`
}

// ---------------------------------------------------------------------------

const withBody = (html: string, body: string) => html.replace('<div id="root"></div>', `<div id="root">${body}</div>`)

/** Troca as tags do index.html que dependem da página (os valores da agenda em português vêm como padrão). */
function withHead(template: string, head: PageHead, { article = false, noindex = false } = {}): string {
  const title = escapeHtml(head.title)
  const description = escapeHtml(head.description)
  const other: PageLang = head.lang === 'pt' ? 'en' : 'pt'
  const html = template
    .replace(/<html lang="[^"]*"/, `<html lang="${HREFLANG[head.lang]}"`)
    .replace(/<title>[^<]*<\/title>/, `<title>${title}</title>`)
    .replace(/(<meta\s+name="description"\s+content=")[^"]*(")/, `$1${description}$2`)
    .replace(/(<meta\s+name="robots"\s+content=")[^"]*(")/, `$1${noindex ? 'noindex, follow' : 'index, follow'}$2`)
    .replace(/(<meta\s+property="og:type"\s+content=")[^"]*(")/, `$1${article ? 'article' : 'website'}$2`)
    .replace(/(<meta\s+property="og:title"\s+content=")[^"]*(")/, `$1${title}$2`)
    .replace(/(<meta\s+property="og:description"\s+content=")[^"]*(")/, `$1${description}$2`)
    .replace(/(<meta\s+property="og:url"\s+content=")[^"]*(")/, `$1${head.canonical}$2`)
    .replace(/(<meta\s+property="og:image:alt"\s+content=")[^"]*(")/, `$1${escapeHtml(MESSAGES[LOCALE_OF[head.lang]].seo.ogImageAlt)}$2`)
    .replace(/(<meta\s+property="og:locale"\s+content=")[^"]*(")/, `$1${OG_LOCALE[head.lang]}$2`)
    .replace(/(<meta\s+property="og:locale:alternate"\s+content=")[^"]*(")/, `$1${OG_LOCALE[other]}$2`)
    .replace(/(<meta\s+name="twitter:title"\s+content=")[^"]*(")/, `$1${title}$2`)
    .replace(/(<meta\s+name="twitter:description"\s+content=")[^"]*(")/, `$1${description}$2`)
    .replace(/(<link\s+rel="canonical"\s+href=")[^"]*(")/, `$1${head.canonical}$2`)
    .replace(/(<link\s+rel="alternate"\s+hreflang="pt-BR"\s+href=")[^"]*(")/, `$1${head.alternates.pt}$2`)
    .replace(/(<link\s+rel="alternate"\s+hreflang="en-US"\s+href=")[^"]*(")/, `$1${head.alternates.en}$2`)
    .replace(/(<link\s+rel="alternate"\s+hreflang="x-default"\s+href=")[^"]*(")/, `$1${head.alternates.pt}$2`)
  return head.jsonLd ? addJsonLd(html, head.jsonLd) : html
}

function addJsonLd(html: string, data: Record<string, unknown>): string {
  // "</" dentro do JSON fecharia o <script>.
  const json = JSON.stringify(data).replaceAll('</', '<\\/')
  return html.replace('</head>', `    <script type="application/ld+json" id="page-json-ld">${json}</script>\n  </head>`)
}

function escapeHtml(text: string): string {
  return text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;')
}

/** Descrição do calendário (HTML) como texto puro em parágrafos. */
function paragraphs(html: string): string {
  const text = html
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/p>/gi, '\n')
    .replace(/<[^>]*>/g, '')
    .replaceAll('&nbsp;', ' ')
    .replaceAll('&amp;', '&')
    .replaceAll('&lt;', '<')
    .replaceAll('&gt;', '>')
    .replaceAll('&quot;', '"')
  return text
    .split(/\n{2,}/)
    .map((block) => block.trim())
    .filter(Boolean)
    .map((block) => `<p>${escapeHtml(block).replaceAll('\n', '<br>')}</p>`)
    .join('')
}
