// Páginas estáticas geradas no build (scripts/prerender.ts), lidas por buscadores e redes sociais
// sem executar JavaScript. Ao abrir no navegador, o React substitui o conteúdo de #root pelo app.
// Roda no Node (via Vite ssrLoadModule): nada de window/document aqui.
//
// Cada página sai nas duas línguas: em português na raiz (/, /bachata/, /event/<slug>/, /about/) e em inglês
// sob /en/, com o <head> (título, descrição, canonical, hreflang, Open Graph, JSON-LD) da versão.

import type { OgCard } from './ogCard'
import { type IsoDate, lisbonDate } from '../lib/dates'
import type { DanceEvent } from '../domain/event'
import { matchesGenres } from '../domain/genreFilter'
import { GENRE_PAGES, type GenrePage, genrePageFor, type GenrePageSlug } from '../domain/genrePages'
import { visibleGenres } from '../domain/genres'
import { listingFacts, type VenueRef, weekdayFacts } from '../domain/listingFacts'
import { canonicalSlugOf } from '../domain/series'
import { VENUE_PAGES, type VenuePage, venuePageFor } from '../domain/venuePages'
import { formatDayHeading, formatTimeRange } from '../features/events/format'
import { LOCALE_OF, type PageLang } from '../i18n/localePath'
import { MESSAGES } from '../i18n/messages'
import { translatePrice } from '../domain/price/translatePrice'
import { APP_FULL_NAME } from '../app'
import { factsText, weekdayName } from './listingText'
import {
  eventHead,
  eventPageUrl,
  eventSummary,
  genreHead,
  genrePageTexts,
  guideHead,
  homeHead,
  type PageHead,
  venueHead,
} from './pageHeads'
import {
  alternatesOf,
  eventSitePath,
  genreSitePath,
  GUIDE_SITE_PATH,
  HREFLANG,
  OG_LOCALE,
  pageUrl,
  type SitePath,
  venueSitePath,
} from './urls'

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

/** Caminhos do guia e das páginas de local ('venue/giro-dancas/'), para o sitemap. */
export const contentRoutes = (): SitePath[] => [GUIDE_SITE_PATH, ...VENUE_PAGES.map(({ slug }) => venueSitePath(slug))]

export { ogCard } from './ogCard'
export { withPageSlugs } from '../domain/series'
export { UPCOMING_DAYS } from '../api/upcomingEvents'
export { VENUE_PAGES } from '../domain/venuePages'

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

/** Página de um evento: <head> próprio (título, descrição, canonical, Open Graph, JSON-LD) e conteúdo. Sem `card`, a imagem geral. */
export function renderEventPage(template: string, event: DanceEvent, siteUrl: string, lang: PageLang = 'pt', card?: OgCard): string {
  const t = MESSAGES[LOCALE_OF[lang]]
  const { when } = eventSummary(event, lang)
  const genres = visibleGenres(event.genres).join(', ') || event.rawTag
  // Quem chega por um evento que já passou segue para os próximos: o estilo e o local dele, e a agenda.
  const past = event.end.getTime() < Date.now()
  const styles = [...new Set(visibleGenres(event.genres).flatMap((genre) => genrePageFor(genre)?.slug ?? []))]
  const venuePage = venuePageFor(event.venue)
  const links = [
    ...styles.map(
      (slug) => `<a href="${pageUrl(siteUrl, genreSitePath(slug), lang)}">${escapeHtml(genrePageTexts(lang, slug).heading)}</a>`,
    ),
    ...(venuePage ? [venueLink({ name: venuePage.name, slug: venuePage.slug }, siteUrl, lang)] : []),
  ]

  const body = `<main class="mx-auto max-w-3xl space-y-4 p-6">
  <p><a href="${pageUrl(siteUrl, '', lang)}">${APP_FULL_NAME}</a></p>
  <article class="space-y-3">
    <h1 class="text-2xl font-semibold">${escapeHtml(event.title)}</h1>
    <p><time datetime="${event.start.toISOString()}">${escapeHtml(when)}</time></p>
    ${event.status === 'cancelled' ? `<p><strong>${escapeHtml(t.event.cancelled)}</strong></p>` : ''}
    ${past ? `<p><strong>${escapeHtml(t.seo.pastEvent)}</strong></p>` : ''}
    ${genres ? `<p>${escapeHtml(genres)}</p>` : ''}
    ${event.price ? `<p>${escapeHtml(translatePrice(event.price, LOCALE_OF[lang]))}</p>` : ''}
    ${event.venue ? `<address>${escapeHtml([event.venue.name, event.venue.address].filter(Boolean).join(', '))}</address>` : ''}
    ${event.description ? `<div>${paragraphs(event.description)}</div>` : ''}
  </article>
  ${links.length > 0 ? `<p>${escapeHtml(t.seo.upcoming)}: ${links.join(' · ')}</p>` : ''}
</main>`

  return withBody(
    withHead(template, eventHead({ siteUrl, lang }, event), {
      article: true,
      image: card && { url: `${siteUrl}${card.path}`, alt: card.alt },
    }),
    body,
  )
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
  <p ${SHOWN}>${APP_FULL_NAME}</p>
  <h1 ${SHOWN} class="text-2xl font-semibold">${escapeHtml(t.nav.agendaHeading)}</h1>
  <p ${SHOWN}>${escapeHtml(t.seo.homeDescription)}</p>
${eventList(upcoming, siteUrl, lang)}
${stylesNav(siteUrl, lang)}
${venuesNav(siteUrl, lang)}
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
  /** Primeira janela da agenda (duas semanas), a mesma do app: a base do resumo do estilo. */
  firstWindow: readonly DanceEvent[] = [],
): string {
  const t = MESSAGES[LOCALE_OF[lang]]
  const facts = listingFacts(firstWindow.filter((event) => matchesGenres(event.genres, [page.filter])))
  const { heading, intro } = genrePageTexts(lang, page.slug)
  const upcoming = events.filter((event) => matchesGenres(event.genres, [page.filter])).slice(0, LIST_SIZE)
  const body = `<main class="mx-auto max-w-3xl space-y-4 p-6">
  <p ${SHOWN}><a href="${pageUrl(siteUrl, '', lang)}">${APP_FULL_NAME}</a></p>
  <h1 ${SHOWN} class="text-2xl font-semibold">${escapeHtml(heading)}</h1>
  <p ${SHOWN}>${escapeHtml(intro)}</p>
${facts ? `  <p ${SHOWN}>${escapeHtml(factsText(facts, lang))}${facts.venues.length > 0 ? ` ${escapeHtml(t.listing.where)} ${venueLinks(facts.venues, siteUrl, lang)}.` : ''}</p>` : ''}
  <h2 class="text-lg font-semibold">${escapeHtml(t.seo.upcoming)}</h2>
${upcoming.length > 0 ? eventList(upcoming, siteUrl, lang) : `  <p>${escapeHtml(t.seo.noUpcoming)}</p>`}
${stylesNav(siteUrl, lang, page.slug)}
${venuesNav(siteUrl, lang)}
</main>`
  return withBody(withHead(template, genreHead({ siteUrl, lang }, page, upcoming)), body)
}

/** Página de local (/venue/giro-dancas/): endereço, os próximos eventos nele e os outros locais. */
export function renderVenuePage(template: string, page: VenuePage, events: readonly DanceEvent[], siteUrl: string, lang: PageLang): string {
  const t = MESSAGES[LOCALE_OF[lang]]
  const upcoming = events.filter((event) => venuePageFor(event.venue) === page)
  const body = `<main class="mx-auto max-w-3xl space-y-4 p-6">
  <h1 ${SHOWN} class="text-2xl font-semibold">${escapeHtml(page.name)}</h1>
  <address>${escapeHtml(page.address)}</address>
  <p ${SHOWN}>${escapeHtml(t.venuePages.intro)}</p>
  <h2 class="text-lg font-semibold">${escapeHtml(t.seo.upcoming)}</h2>
${upcoming.length > 0 ? eventList(upcoming, siteUrl, lang) : `  <p>${escapeHtml(t.venuePages.noUpcoming)}</p>`}
${venuesNav(siteUrl, lang, page.slug)}
${stylesNav(siteUrl, lang)}
</main>`
  return withBody(withHead(template, venueHead({ siteUrl, lang }, page, upcoming)), body)
}

/** Guia (/guide/): onde dançar em cada dia da semana, a primeira vez, os estilos e os locais. */
export function renderGuidePage(template: string, events: readonly DanceEvent[], siteUrl: string, lang: PageLang): string {
  const t = MESSAGES[LOCALE_OF[lang]]
  const week = weekdayFacts(events).map(({ weekday, genres, venues }) => {
    const styles = genres.map(({ slug, filter }) => `<a href="${pageUrl(siteUrl, genreSitePath(slug), lang)}">${escapeHtml(filter)}</a>`)
    const where = venues.length > 0 ? `<p>${escapeHtml(t.listing.where)} ${venueLinks(venues, siteUrl, lang)}</p>` : ''
    return `  <h3>${escapeHtml(weekdayName(weekday, lang))}</h3>\n  ${styles.length > 0 ? `<p>${styles.join(', ')}</p>` : ''}${where}`
  })
  const body = `<main class="mx-auto max-w-3xl space-y-4 p-6">
  <h1 ${SHOWN} class="text-2xl font-semibold">${escapeHtml(t.guide.heading)}</h1>
  <p ${SHOWN}>${escapeHtml(t.guide.intro)}</p>
${week.length > 0 ? `  <h2 class="text-lg font-semibold">${escapeHtml(t.guide.week)}</h2>\n${week.join('\n')}` : ''}
  <h2 class="text-lg font-semibold">${escapeHtml(t.guide.firstTime)}</h2>
  <ul>
${t.guide.tips.map((tip) => `    <li>${escapeHtml(tip)}</li>`).join('\n')}
  </ul>
${stylesNav(siteUrl, lang)}
${venuesNav(siteUrl, lang)}
</main>`
  return withBody(withHead(template, guideHead({ siteUrl, lang })), body)
}

/** Páginas fixas (mapa, comunidade, sobre, instalar, escolas): o <head> da página; o conteúdo vem do app. */
const STATIC_PAGES = {
  'map/': (t: (typeof MESSAGES)['pt-BR']) => ({ title: t.seo.mapTitle, description: t.seo.mapDescription, heading: t.nav.map }),
  'community/': (t: (typeof MESSAGES)['pt-BR']) => ({
    title: t.seo.communityTitle,
    description: t.seo.communityDescription,
    heading: t.nav.community,
  }),
  'about/': (t: (typeof MESSAGES)['pt-BR']) => ({ title: t.seo.infoTitle, description: t.seo.infoDescription, heading: t.nav.info }),
  'install/': (t: (typeof MESSAGES)['pt-BR']) => ({
    title: t.seo.installTitle,
    description: t.install.intro,
    heading: t.install.heading,
  }),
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
${venuesNav(siteUrl, lang)}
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
    // Uma entrada por série, no link fixo (muda a cada edição: `lastmod` é o dia do build); o resto, uma por evento.
    ...[...new Set(events.flatMap(({ series }) => series ?? []))].flatMap((series) => entries(eventSitePath(series), today, 'daily')),
    ...events
      .filter((event) => canonicalSlugOf(event) === event.slug)
      .flatMap((event) => entries(eventPagePath(event), event.updated ? lisbonDate(event.updated) : today, 'weekly')),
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

const venueLink = ({ name, slug }: VenueRef, siteUrl: string, lang: PageLang) =>
  slug ? `<a href="${pageUrl(siteUrl, venueSitePath(slug), lang)}">${escapeHtml(name)}</a>` : escapeHtml(name)

const venueLinks = (venues: readonly VenueRef[], siteUrl: string, lang: PageLang) =>
  venues.map((venue) => venueLink(venue, siteUrl, lang)).join(', ')

/** Links para o guia e para todas as páginas de local, no idioma da página (a atual, sem link). */
function venuesNav(siteUrl: string, lang: PageLang, current?: string): string {
  const t = MESSAGES[LOCALE_OF[lang]]
  const items = VENUE_PAGES.map(({ name, slug }) =>
    slug === current ? `    <li aria-current="page">${escapeHtml(name)}</li>` : `    <li>${venueLink({ name, slug }, siteUrl, lang)}</li>`,
  )
  return `  <nav aria-label="${escapeHtml(t.venuePages.list)}">
  <p><a href="${pageUrl(siteUrl, GUIDE_SITE_PATH, lang)}">${escapeHtml(t.guide.open)}</a></p>
  <h2 class="text-lg font-semibold">${escapeHtml(t.venuePages.list)}</h2>
  <ul>
${items.join('\n')}
  </ul>
  </nav>`
}

// ---------------------------------------------------------------------------

const withBody = (html: string, body: string) => html.replace('<div id="root"></div>', `<div id="root">${body}</div>`)

/** Troca as tags do index.html que dependem da página (os valores da agenda em português vêm como padrão). */
function withHead(
  template: string,
  head: PageHead,
  { article = false, noindex = false, image }: { article?: boolean; noindex?: boolean; image?: { url: string; alt: string } } = {},
): string {
  const title = escapeHtml(head.title)
  const description = escapeHtml(head.description)
  const other: PageLang = head.lang === 'pt' ? 'en' : 'pt'
  const html = template
    .replace(/<html lang="[^"]*"/, `<html lang="${LOCALE_OF[head.lang]}"`)
    .replace(/<title>[^<]*<\/title>/, `<title>${title}</title>`)
    .replace(/(<meta\s+name="description"\s+content=")[^"]*(")/, `$1${description}$2`)
    .replace(/(<meta\s+name="robots"\s+content=")[^"]*(")/, `$1${noindex ? 'noindex, follow' : 'index, follow'}$2`)
    .replace(/(<meta\s+property="og:type"\s+content=")[^"]*(")/, `$1${article ? 'article' : 'website'}$2`)
    .replace(/(<meta\s+property="og:title"\s+content=")[^"]*(")/, `$1${title}$2`)
    .replace(/(<meta\s+property="og:description"\s+content=")[^"]*(")/, `$1${description}$2`)
    .replace(/(<meta\s+property="og:url"\s+content=")[^"]*(")/, `$1${head.canonical}$2`)
    .replace(
      /(<meta\s+property="og:image:alt"\s+content=")[^"]*(")/,
      `$1${escapeHtml(image?.alt ?? MESSAGES[LOCALE_OF[head.lang]].seo.ogImageAlt)}$2`,
    )
    .replace(/(<meta\s+(?:property="og:image"|name="twitter:image")\s+content=")[^"]*(")/g, (tag, before: string, after: string) =>
      image ? `${before}${image.url}${after}` : tag,
    )
    .replace(/(<meta\s+property="og:locale"\s+content=")[^"]*(")/, `$1${OG_LOCALE[head.lang]}$2`)
    .replace(/(<meta\s+property="og:locale:alternate"\s+content=")[^"]*(")/, `$1${OG_LOCALE[other]}$2`)
    .replace(/(<meta\s+name="twitter:title"\s+content=")[^"]*(")/, `$1${title}$2`)
    .replace(/(<meta\s+name="twitter:description"\s+content=")[^"]*(")/, `$1${description}$2`)
    .replace(/(<link\s+rel="canonical"\s+href=")[^"]*(")/, `$1${head.canonical}$2`)
    .replace(/(<link\s+rel="alternate"\s+hreflang="pt"\s+href=")[^"]*(")/, `$1${head.alternates.pt}$2`)
    .replace(/(<link\s+rel="alternate"\s+hreflang="en"\s+href=")[^"]*(")/, `$1${head.alternates.en}$2`)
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
