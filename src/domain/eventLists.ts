import { CALENDAR_SOURCES, type CalendarSource } from './calendarSources'
import { slugify } from './slug'

// Listas de eventos guardadas por pessoa (src/content/promoters/) e por local (src/content/venues/): um
// arquivo cada, { "sources": [calendários], "events": [[id do calendário, nome], …] }, que os scripts
// diários só aumentam.

/** Um evento numa lista: [id do calendário, nome]. */
export type EventRef = [id: string, title: string]

/** Conteúdo de cada arquivo das pastas. */
export type EventListFile = {
  /** Calendários em que os eventos apareceram (ver mergeSources). */
  sources?: CalendarSource[]
  events: EventRef[]
}

/** As duas listas, sem repetir o id: as já gravadas na ordem delas, as novas no fim; o nome mais novo vale. */
export function mergeEventLists(base: readonly EventRef[], extra: readonly EventRef[]): EventRef[] {
  const merged = new Map(base)
  for (const [id, title] of extra) merged.set(id, title)
  return [...merged]
}

/** Calendários de duas listas, sem repetir, na ordem de CALENDAR_SOURCES (o principal primeiro). */
export function mergeSources(...lists: readonly (readonly string[] | undefined)[]): CalendarSource[] {
  const all = new Set(lists.flatMap((list) => list ?? []))
  return CALENDAR_SOURCES.filter((source) => all.has(source))
}

/**
 * Passa no filtro de calendários: apareceu em algum dos marcados. Sem calendário gravado, só com todos
 * marcados.
 */
export function matchesSources(sources: readonly string[] | undefined, selected: readonly string[]): boolean {
  if (!sources || sources.length === 0) return selected.length === CALENDAR_SOURCES.length
  return sources.some((source) => selected.includes(source))
}

/**
 * Arquivo do local em src/content/venues/: o endereço (a chave do venues.json) em minúsculas, sem acento e
 * com "-" ("A Voz do Operário, R. da Voz…" → "a-voz-do-operario-r-da-voz….json").
 */
export const venueFile = (location: string) => `${slugify(location, 120) || 'local'}.json`
