import type { CalendarSource } from '../../../domain/calendarSources'
import { type EventListFile, type EventRef, mergeEventLists, mergeSources, venueFile } from '../../../domain/eventLists'
import { canonicalVenue, similarVenues, VENUE_DIRECTORY, type VenueEntry } from '../../../domain/venueDirectory'

// Dados da página de locais: o venues.json, os eventos de cada local (src/content/venues/, gravados pelo
// venues:check).

const EVENT_FILES = import.meta.glob<EventListFile>('../../../content/venues/*.json', { eager: true, import: 'default' })

export type Place = {
  /** Chave da entrada principal (o `location` do calendário). */
  key: string
  entry: VenueEntry
  /** Esta e as outras grafias (as que têm `sameAs` apontando para ela). */
  spellings: string[]
  events: EventRef[]
  /** Calendários em que aparece (de todas as grafias). */
  sources: CalendarSource[]
}

/** Nome que é só um endereço ("R. dos Fanqueiros 286"): falta o nome do lugar. */
const NAME_IS_ADDRESS = /^(r\.|rua|av\.?|avenida|largo|lgo\.?|travessa|tv\.|praça|pç\.?|estrada|calçada|alameda|beco|cais|\d)/i

const fileOf = (key: string) => EVENT_FILES[`../../../content/venues/${venueFile(key)}`]
const storedEvents = (key: string) => fileOf(key)?.events ?? []

const spellingsOf = new Map<string, string[]>()
for (const key of Object.keys(VENUE_DIRECTORY)) {
  const main = canonicalVenue(key)
  spellingsOf.set(main, [...(spellingsOf.get(main) ?? []), key])
}

/** Um lugar por entrada principal, com os eventos de todas as grafias; do que tem mais eventos ao que tem menos. */
export const PLACES: Place[] = [...spellingsOf]
  .map(([key, spellings]) => {
    const entry = VENUE_DIRECTORY[key]
    return {
      key,
      entry,
      spellings: spellings.sort((a, b) => Number(b === key) - Number(a === key) || a.localeCompare(b)),
      events: spellings.reduce<EventRef[]>((all, spelling) => mergeEventLists(all, storedEvents(spelling)), []),
      sources: mergeSources(...spellings.map((spelling) => fileOf(spelling)?.sources)),
    }
  })
  .sort((a, b) => b.events.length - a.events.length || a.entry.name.localeCompare(b.entry.name, 'pt'))

export const PLACE_BY_KEY = new Map(PLACES.map((place) => [place.key, place]))

/** Eventos gravados de uma entrada (sem as outras grafias), para comparar duplicados. */
export const eventCount = (key: string) => storedEvents(key).length

/** O que falta preencher no lugar. */
export function missingInfo(place: Place): string[] {
  const missing: string[] = []
  if (NAME_IS_ADDRESS.test(place.entry.name)) missing.push('Nome (é o endereço)')
  return missing
}

export const mapsLink = ({ lat, lng }: { lat: number; lng: number }) => `https://www.google.com/maps/search/?api=1&query=${lat},${lng}`

/** Lugares com alguma informação faltando (ver missingInfo). */
export const MISSING = PLACES.filter((place) => missingInfo(place).length > 0)

/** Grafias que parecem o mesmo lugar (mesmo nome ou pinos muito perto). */
export const DUPLICATES = similarVenues()
