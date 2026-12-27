import { APP_NAME } from '../app'
import type { DanceEvent } from '../domain/event'
import { type GenrePage, genrePageFor, type GenrePageSlug } from '../domain/genrePages'
import { visibleGenres } from '../domain/genres'
import { formatDayHeading, formatTimeRange } from '../features/events/format'
import { LOCALE_OF, type PageLang } from '../i18n/localePath'
import { MESSAGES } from '../i18n/messages'
import { lisbonDate } from '../lib/dates'
import { breadcrumbJsonLd, eventJsonLd, eventListJsonLd, jsonLdGraph, organizationJsonLd, websiteJsonLd } from './eventJsonLd'
import { type Alternates, alternatesOf, eventSitePath, genreSitePath, pageUrl } from './urls'

// <head> das páginas da agenda (agenda, página de estilo e evento), igual no app (DanceHead) e nas páginas
// estáticas do build (prerender.ts): título, descrição, canonical, hreflang e JSON-LD, no idioma da URL.

export type PageHead = {
  title: string
  description: string
  canonical: string
  alternates: Alternates
  lang: PageLang
  jsonLd?: Record<string, unknown>
}

type Context = { siteUrl: string; lang: PageLang }

const textsOf = (lang: PageLang) => MESSAGES[LOCALE_OF[lang]]

/** URL de um evento no idioma da página. */
export const eventPageUrl = ({ siteUrl, lang }: Context, event: DanceEvent) => pageUrl(siteUrl, eventSitePath(event.slug), lang)

/** Agenda (/ e /en/): o site, a organização e a lista dos próximos eventos. */
export function homeHead(context: Context, upcoming: readonly DanceEvent[]): PageHead {
  const { siteUrl, lang } = context
  const t = textsOf(lang)
  const url = pageUrl(siteUrl, '', lang)
  return {
    title: t.seo.homeTitle,
    description: t.seo.homeDescription,
    canonical: url,
    alternates: alternatesOf(siteUrl, ''),
    lang,
    jsonLd: jsonLdGraph([
      websiteJsonLd(url, lang),
      organizationJsonLd(siteUrl),
      ...(upcoming.length > 0 ? [eventListJsonLd(upcoming, (event) => eventPageUrl(context, event), siteUrl)] : []),
    ]),
  }
}

/** Textos de uma página de estilo no idioma pedido: <h1>, introdução, título e descrição. */
export function genrePageTexts(lang: PageLang, slug: GenrePageSlug) {
  const t = textsOf(lang)
  const { name, heading, intro } = t.genrePages[slug]
  return { heading, intro, title: t.seo.genreTitle(heading), description: t.seo.genreDescription(name) }
}

/** Página de estilo (/bachata/, /en/bachata/): trilha e a lista dos próximos eventos do estilo. */
export function genreHead(context: Context, page: GenrePage & { slug: GenrePageSlug }, upcoming: readonly DanceEvent[]): PageHead {
  const { siteUrl, lang } = context
  const { heading, title, description } = genrePageTexts(lang, page.slug)
  const url = pageUrl(siteUrl, genreSitePath(page.slug), lang)
  return {
    title,
    description,
    canonical: url,
    alternates: alternatesOf(siteUrl, genreSitePath(page.slug)),
    lang,
    jsonLd: jsonLdGraph([
      breadcrumbJsonLd([
        { name: APP_NAME, url: pageUrl(siteUrl, '', lang) },
        { name: heading, url },
      ]),
      ...(upcoming.length > 0 ? [eventListJsonLd(upcoming, (event) => eventPageUrl(context, event), siteUrl)] : []),
    ]),
  }
}

/** Descrição curta de um evento: estilos · dia e hora · local. */
export function eventSummary(event: DanceEvent, lang: PageLang): { day: string; when: string; description: string } {
  const locale = LOCALE_OF[lang]
  const day = formatDayHeading(lisbonDate(event.start), locale)
  const when = `${day}, ${formatTimeRange(event, locale)}`
  const genres = visibleGenres(event.genres).join(', ') || event.rawTag
  return { day, when, description: [genres, when, event.venue?.name].filter(Boolean).join(' · ') }
}

/** Página de um evento: DanceEvent e a trilha agenda › estilo › evento. */
export function eventHead(context: Context, event: DanceEvent): PageHead {
  const { siteUrl, lang } = context
  const { day, description } = eventSummary(event, lang)
  const url = eventPageUrl(context, event)
  // O primeiro estilo do evento que tem página (Salsa Cubana conta como Salsa).
  const page = visibleGenres(event.genres)
    .map((genre) => genrePageFor(genre))
    .find(Boolean)
  return {
    title: textsOf(lang).seo.eventTitle(event.title, day),
    description,
    canonical: url,
    alternates: alternatesOf(siteUrl, eventSitePath(event.slug)),
    lang,
    jsonLd: jsonLdGraph([
      eventJsonLd(event, url, siteUrl),
      breadcrumbJsonLd([
        { name: APP_NAME, url: pageUrl(siteUrl, '', lang) },
        ...(page ? [{ name: genrePageTexts(lang, page.slug).heading, url: pageUrl(siteUrl, genreSitePath(page.slug), lang) }] : []),
        { name: event.title, url },
      ]),
    ]),
  }
}
