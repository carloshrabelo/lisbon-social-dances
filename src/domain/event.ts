import { canonicalVenue, VENUE_DIRECTORY } from './venueDirectory'
import { lisbonMidnight } from '../lib/dates'
import type { GCalDateTime, GCalEvent } from './gcal'
import type { CalendarSource } from './calendarSources'
import { GENRES, type Genre } from './genres'
import { genresInText, genresInTitleWords } from './parseGenres'
import { priceFromDescription } from './price/descriptionPrice'
import { type EventStatus, parseSummary } from './parseSummary'
import { displayTitle, seriesSlug } from './series'
import { eventSlug } from './slug'
import { htmlToText } from '../lib/text'
import { locationFromDescription } from './venueFromDescription'

export type Venue = {
  /** Texto original do `location` no calendário (chave do venues.json e da geocodificação). */
  location: string
  name: string
  /** Texto do location sem o nome do local. '' quando o location é só o nome. */
  address: string
  lat?: number
  lng?: number
  /** Local lido da descrição (📍 ou "Where:" do tango), não do campo local do calendário. */
  fromDescription?: true
}

export type DanceEvent = {
  id: string
  /** Parte da URL do evento: /event/<slug>/ (ver domain/slug.ts). */
  slug: string
  /** Slug fixo da série, se o evento se repete no calendário (ver domain/series.ts). */
  series?: string
  /** Slug do link, quando não é o do dia: o fixo, na próxima edição de uma série (withPageSlugs). */
  pageSlug?: string
  /** Marcado no título do calendário como cancelado ou adiado. */
  status?: EventStatus
  title: string
  genres: Genre[]
  /** Tag original do summary, para exibir quando genres = []. */
  rawTag: string
  price?: string
  start: Date
  /** Exclusivo, como na API: um evento de dia inteiro em 30/07 termina em 31/07 00:00. */
  end: Date
  allDay: boolean
  venue?: Venue
  /** HTML vindo do calendário. Sanitizar antes de renderizar. */
  description?: string
  links: string[]
  calendarUrl: string
  /** Calendário de onde veio (pasdedeux, tangolx, tradicionais). */
  source: CalendarSource
  /** Última alteração no calendário (lastmod do sitemap). */
  updated?: Date
}

export function toDanceEvent(event: GCalEvent): DanceEvent {
  const { genres: tagGenres, rawTag, title, price: titlePrice, status } = parseSummary(event.summary)
  const description = event.description?.trim() || undefined
  // Sem preço no título, procura na descrição ("12€ | 10€", "Entrada grátis", "Free entry"…).
  const price = titlePrice ?? priceFromDescription(description)
  // Sem local no calendário, procura a linha do 📍 na descrição.
  const pinLocation = event.location ? undefined : locationFromDescription(description, VENUE_DIRECTORY, title)
  const location = event.location ?? pinLocation
  const fromDescription = !!pinLocation || !!event.locationFromDescription
  // A tag do título é a fonte principal; gêneros citados no título ou na descrição completam
  // (ex.: tag "Bachata & Kizomba" com "70% Bachata / 30% Salsa" na descrição → inclui Salsa).
  // Inclusive os que a tag já implica: "Latinas" com Salsa e Bachata na descrição mostra os três.
  const text = `${title}\n${htmlToText(description, { tagSeparator: ' ' })}`
  // Também estilos colados no começo de uma palavra do título ("Salsaviva" → Salsa).
  const textGenres = [...new Set([...genresInText(text), ...genresInTitleWords(title)])]
  // A tag do título vale inteira, também a composta ("Afro-Latinas" → Latinas e Afro, mesmo sem Kizomba no texto).
  const genres = GENRES.filter((genre) => tagGenres.includes(genre) || textGenres.includes(genre))

  const series = seriesSlug(title, event.recurringEventId)

  return {
    id: event.id,
    // Com o título do calendário, não o de exibição: os links já compartilhados não mudam.
    slug: eventSlug({ id: event.id, title, start: toDate(event.start) }),
    ...(series ? { series } : {}),
    ...(status ? { status } : {}),
    title: displayTitle(title),
    genres,
    rawTag,
    ...(price ? { price } : {}),
    start: toDate(event.start),
    end: toDate(event.end),
    allDay: !event.start.dateTime,
    ...(location ? { venue: toVenue(location, fromDescription) } : {}),
    ...(description ? { description } : {}),
    links: extractLinks(description),
    calendarUrl: event.htmlLink,
    source: event.source ?? 'pasdedeux',
    ...(event.updated ? { updated: new Date(event.updated) } : {}),
  }
}

function toDate(value: GCalDateTime): Date {
  if (value.dateTime) return new Date(value.dateTime)
  if (value.date) return lisbonMidnight(value.date)
  throw new Error('Evento sem data de início/fim.')
}

function toVenue(location: string, fromDescription: boolean): Venue {
  const [first, ...rest] = location.split(',').map((part) => part.trim())
  // Outra grafia do mesmo lugar (sameAs no venues.json): nome e pino da principal.
  const known = VENUE_DIRECTORY[canonicalVenue(location)]
  return {
    location,
    name: known?.name ?? first,
    address: rest.join(', '),
    ...(known ? { lat: known.lat, lng: known.lng } : {}),
    ...(fromDescription ? { fromDescription: true as const } : {}),
  }
}

const URL_PATTERN = /https?:\/\/[^\s"'<>]+/g

/** Links da descrição, sem repetição e sem pontuação final colada. */
export function extractLinks(html: string | undefined): string[] {
  if (!html) return []
  const urls = html
    .replaceAll('&amp;', '&')
    .match(URL_PATTERN)
    ?.map((url) => url.replace(/[.,;:!?)\]]+$/, ''))
  return [...new Set(urls)]
}
