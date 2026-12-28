import { lisbonDate } from '../lib/dates'
import type { DanceEvent, Venue } from './event'
import { type GenrePageSlug, genrePageFor } from './genrePages'
import { type Genre, visibleGenres } from './genres'
import { meters } from './venueDirectory'
import { venuePageFor } from './venuePages'

// Resumos calculados da agenda para as páginas de estilo e o guia: quantos eventos, em que dias da semana e
// onde. Só o que a agenda mostra, nada escrito à mão sobre a cena de Lisboa (que ficaria velho).

/** Praça do Comércio: o centro do raio que conta como "em Lisboa". */
const LISBON = { lat: 38.7075, lng: -9.1364 }
const LISBON_AREA_METERS = 45_000

/** O evento é na região de Lisboa? Os calendários têm também Porto, Coimbra… Sem coordenadas, não dá para dizer. */
export function inLisbonArea({ venue }: DanceEvent): boolean {
  if (venuePageFor(venue)) return true
  return venue?.lat !== undefined && venue.lng !== undefined && meters({ lat: venue.lat, lng: venue.lng }, LISBON) <= LISBON_AREA_METERS
}

/** Local num resumo: com página própria (`slug`) ou só o nome. */
export type VenueRef = { name: string; slug?: string }

const venueRef = (venue: Venue): VenueRef => {
  const page = venuePageFor(venue)
  return page ? { name: page.name, slug: page.slug } : { name: venue.name }
}

/** Dia da semana de um evento em Lisboa: 0 = segunda … 6 = domingo. */
const weekdayOf = (event: DanceEvent) => (new Date(`${lisbonDate(event.start)}T00:00:00Z`).getUTCDay() + 6) % 7

/** Os `max` mais frequentes, do mais para o menos; empate, na ordem em que apareceram. */
function mostFrequent<T>(items: readonly T[], keyOf: (item: T) => string | number, max: number): T[] {
  const counts = new Map<string | number, { item: T; count: number }>()
  for (const item of items) {
    const entry = counts.get(keyOf(item))
    if (entry) entry.count++
    else counts.set(keyOf(item), { item, count: 1 })
  }
  return [...counts.values()]
    .sort((a, b) => b.count - a.count)
    .slice(0, max)
    .map(({ item }) => item)
}

const topVenues = (events: readonly DanceEvent[], max: number) =>
  mostFrequent(
    events.flatMap(({ venue }) => (venue ? [venueRef(venue)] : [])),
    ({ name }) => name,
    max,
  )

const happening = (events: readonly DanceEvent[]) => events.filter((event) => event.status !== 'cancelled' && inLisbonArea(event))

export type ListingFacts = {
  count: number
  /** Até 3 dias da semana com mais eventos (0 = segunda), em ordem de calendário. */
  weekdays: number[]
  /** Até 4 locais com mais eventos. */
  venues: VenueRef[]
}

/** Resumo de uma lista de eventos (os de um estilo); null se não há nenhum na região. */
export function listingFacts(events: readonly DanceEvent[]): ListingFacts | null {
  const list = happening(events)
  if (list.length === 0) return null
  const weekdays = mostFrequent(list.map(weekdayOf), (day) => day, 3).sort((a, b) => a - b)
  return { count: list.length, weekdays, venues: topVenues(list, 4) }
}

export type WeekdayFacts = {
  /** 0 = segunda … 6 = domingo. */
  weekday: number
  /** Páginas de estilo mais presentes nesse dia. */
  genres: { slug: GenrePageSlug; filter: Genre }[]
  venues: VenueRef[]
}

/** O que há em cada dia da semana (guia), de segunda a domingo; dias sem evento ficam de fora. */
export function weekdayFacts(events: readonly DanceEvent[]): WeekdayFacts[] {
  const list = happening(events)
  return [0, 1, 2, 3, 4, 5, 6].flatMap((weekday) => {
    const day = list.filter((event) => weekdayOf(event) === weekday)
    if (day.length === 0) return []
    const pages = day.flatMap((event) => {
      // Um evento conta uma vez por página (Salsa e Salsa Cubana são a mesma).
      const found = visibleGenres(event.genres).flatMap((genre) => genrePageFor(genre) ?? [])
      return [...new Map(found.map((page) => [page.slug, page])).values()]
    })
    return [{ weekday, genres: mostFrequent(pages, ({ slug }) => slug, 5), venues: topVenues(day, 4) }]
  })
}
