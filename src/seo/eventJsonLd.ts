import { htmlToText } from '../lib/text'
import type { DanceEvent, Venue } from '../domain/event'
import { visibleGenres } from '../domain/genres'
import { extractPromoters } from '../domain/promoters'
import { normalizePrice } from '../domain/price/translatePrice'
import { priceParts } from '../domain/price/priceParts'
import { venuePageFor } from '../domain/venuePages'
import { APP_FULL_NAME } from '../app'
import { LOCALE_OF, type PageLang } from '../i18n/localePath'
import { ogImagePath } from './ogImage'

// Dados estruturados (Schema.org, JSON-LD) das páginas: o site e quem o mantém (agenda), a trilha de navegação
// (páginas de estilo e de evento), a lista dos próximos eventos e cada evento (DanceEvent). Tudo vem dos dados
// do calendário: o que não está lá fica de fora. Exceções: a imagem (desenhada no build, ou a do site) e o endereço de um
// local que temos em src/domain/venuePages.ts.

type JsonLd = Record<string, unknown>

/**
 * Imagens do evento (1200×630): a de compartilhamento dele e a geral do site. Só a geral nos que já passaram, que não têm
 * a própria; e ela vai junto nos outros porque um evento criado depois do último build ainda não tem a dele.
 */
function imagesOf(event: DanceEvent, siteUrl: string, lang: PageLang): string[] {
  const own = event.end.getTime() > Date.now() ? [`${siteUrl}${ogImagePath(event, lang)}`] : []
  return [...own, `${siteUrl}og-image.jpg`]
}

/** Vários nós num só <script> (@graph): o site, a organização, a trilha e a lista ou o evento. */
export function jsonLdGraph(nodes: readonly JsonLd[]): JsonLd {
  return {
    '@context': 'https://schema.org',
    '@graph': nodes.map((node) => Object.fromEntries(Object.entries(node).filter(([key]) => key !== '@context'))),
  }
}

/** O site (WebSite), no idioma da página: `url` é a agenda nesse idioma. */
export function websiteJsonLd(url: string, lang: PageLang): JsonLd {
  return { '@context': 'https://schema.org', '@type': 'WebSite', name: APP_FULL_NAME, url, inLanguage: LOCALE_OF[lang] }
}

/**
 * Quem publica o site (Organization). Sem `sameAs`: o app não tem perfis próprios, e as fontes citadas na
 * página Sobre (pasdedeux.pt, @ateterca) são outras entidades, não o mesmo site.
 */
export function organizationJsonLd(siteUrl: string): JsonLd {
  return {
    '@context': 'https://schema.org',
    '@type': 'Organization',
    name: APP_FULL_NAME,
    url: siteUrl,
    logo: `${siteUrl}pwa-512x512.png`,
  }
}

/** Trilha de navegação (BreadcrumbList): agenda › estilo › evento. */
export function breadcrumbJsonLd(items: readonly { name: string; url: string }[]): JsonLd {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: items.map(({ name, url }, index) => ({ '@type': 'ListItem', position: index + 1, name, item: url })),
  }
}

/**
 * O evento entra nos dados estruturados? Só com local: o Google exige `location` e recusa o evento sem ele. Esses eventos
 * ficam fora dos dados estruturados (a página continua igual), em vez de um local inventado.
 */
export const hasJsonLd = (event: DanceEvent) => event.venue !== undefined

/** Schema.org DanceEvent (https://schema.org/DanceEvent) de um evento, com os campos que o Google lê. */
export function eventJsonLd(event: DanceEvent, url: string, siteUrl: string, lang: PageLang = 'pt'): JsonLd {
  const status = event.status === 'cancelled' ? 'EventCancelled' : event.status === 'postponed' ? 'EventPostponed' : 'EventScheduled'
  const genres = visibleGenres(event.genres).join(', ')
  const description = event.description ? htmlToText(event.description).slice(0, 500) : ''
  const { organizer, performer } = people(event.description)
  const offer = offerOf(event, url)
  return {
    '@context': 'https://schema.org',
    '@type': 'DanceEvent',
    name: event.title,
    startDate: isoFor(event.start, event.allDay),
    endDate: isoFor(event.end, event.allDay),
    eventStatus: `https://schema.org/${status}`,
    eventAttendanceMode: 'https://schema.org/OfflineEventAttendanceMode',
    url,
    image: imagesOf(event, siteUrl, lang),
    // Sem descrição no calendário: estilos e local (o que a página mostra).
    description: description || [genres || event.rawTag, event.venue?.name].filter(Boolean).join(' · ') || event.title,
    ...(genres ? { keywords: genres } : {}),
    ...(event.venue ? { location: placeOf(withKnownAddress(event.venue)) } : {}),
    ...(organizer.length > 0 ? { organizer: organizer.length === 1 ? organizer[0] : organizer } : {}),
    ...(performer.length > 0 ? { performer } : {}),
    ...(offer ? { offers: offer.offer, ...(offer.free ? { isAccessibleForFree: true } : {}) } : {}),
  }
}

/** Lista de eventos (agenda, páginas de estilo e de local), só os que têm local (ver hasJsonLd). */
export function eventListJsonLd(
  events: readonly DanceEvent[],
  urlFor: (event: DanceEvent) => string,
  siteUrl: string,
  lang: PageLang = 'pt',
): JsonLd {
  return {
    '@context': 'https://schema.org',
    '@type': 'ItemList',
    itemListElement: events.filter(hasJsonLd).map((event, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      item: eventJsonLd(event, urlFor(event), siteUrl, lang),
    })),
  }
}

/** O local com o endereço completo da página dele, quando o calendário traz só o nome ou a rua sem código postal. */
function withKnownAddress(venue: Venue): Venue {
  const address = /\d{4}-\d{3}/.test(venue.address) ? undefined : venuePageFor(venue)?.address
  return address ? { ...venue, address } : venue
}

/**
 * Local (Place) com o endereço do calendário em partes (PostalAddress): "R. X 13, 1100-621 Lisboa, Portugal"
 * → rua, código postal, localidade e país. Só o que está no texto; local sem endereço fica com o nome.
 */
export function placeOf(venue: Pick<Venue, 'name' | 'address' | 'lat' | 'lng'>): JsonLd {
  const parts = venue.address
    .split(',')
    .map((part) => part.trim())
    .filter(Boolean)
  const address: JsonLd = { '@type': 'PostalAddress' }
  if (parts.length > 0 && /^portugal$/i.test(parts[parts.length - 1])) {
    address.addressCountry = 'PT'
    parts.pop()
  }
  const postal = parts.findIndex((part) => /^\d{4}-\d{3}(?:\s|$)/.test(part))
  if (postal !== -1) {
    const [, code, locality] = parts[postal].match(/^(\d{4}-\d{3})\s*(.*)$/) ?? []
    address.postalCode = code
    if (locality) address.addressLocality = locality
    parts.splice(postal, 1)
  }
  if (parts.length > 0) address.streetAddress = parts.join(', ')
  return {
    '@type': 'Place',
    name: venue.name,
    address: Object.keys(address).length > 1 ? address : venue.name,
    ...(venue.lat !== undefined && venue.lng !== undefined
      ? { geo: { '@type': 'GeoCoordinates', latitude: venue.lat, longitude: venue.lng } }
      : {}),
  }
}

/** Preço do calendário → Offer (o menor valor quando há opções). Sem valor ("Pago"), sem Offer. */
function offerOf(event: DanceEvent, url: string): { offer: JsonLd; free: boolean } | undefined {
  if (!event.price) return undefined
  const { min } = priceParts(normalizePrice(event.price))
  if (min === undefined) return undefined
  return {
    free: min === 0,
    offer: {
      '@type': 'Offer',
      price: min,
      priceCurrency: 'EUR',
      url,
      ...(event.status === 'cancelled' ? {} : { availability: 'https://schema.org/InStock' }),
    },
  }
}

const instagram = (handle: string) => `https://www.instagram.com/${handle}/`

/**
 * Quem organiza e quem se apresenta, pelo que a descrição cita (ver src/domain/promoters.ts): o perfil em
 * "Mais info:" ou a frase "Organização: …" é o organizador; DJs e professores são os performers.
 */
function people(description: string | undefined): { organizer: JsonLd[]; performer: JsonLd[] } {
  if (!description) return { organizer: [], performer: [] }
  const { mentions, named, organizedBy } = extractPromoters(description)
  const organizer = mentions
    .filter(({ role }) => role === 'promoter')
    .map(({ handle }): JsonLd => ({ '@type': 'Organization', name: `@${handle}`, url: instagram(handle) }))
  if (organizer.length === 0 && organizedBy) organizer.push({ '@type': 'Organization', name: organizedBy.trim() })
  const performer = [
    ...mentions
      .filter(({ role }) => role === 'dj' || role === 'teacher')
      .map(({ handle }): JsonLd => ({ '@type': 'Person', name: `@${handle}`, url: instagram(handle) })),
    ...named.filter(({ role }) => role === 'dj' || role === 'teacher').map(({ name }): JsonLd => ({ '@type': 'Person', name })),
  ].slice(0, 10)
  return { organizer, performer }
}

/** Evento de dia inteiro vira só a data (YYYY-MM-DD); com hora, data e hora ISO. */
function isoFor(date: Date, allDay: boolean): string {
  if (!allDay) return date.toISOString()
  // Meia-noite de Lisboa → a data de Lisboa.
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Lisbon' }).format(date)
}
