import { slugify } from './slug'

// Listas de eventos guardadas por pessoa (src/content/promoters/) e por local (src/content/venues/): um
// arquivo cada, { "events": [[id do calendário, nome], …] }, que os scripts diários só aumentam.

/** Um evento numa lista: [id do calendário, nome]. */
export type EventRef = [id: string, title: string]

/** Conteúdo de cada arquivo das pastas. */
export type EventListFile = { events: EventRef[] }

/** As duas listas, sem repetir o id: as já gravadas na ordem delas, as novas no fim; o nome mais novo vale. */
export function mergeEventLists(base: readonly EventRef[], extra: readonly EventRef[]): EventRef[] {
  const merged = new Map(base)
  for (const [id, title] of extra) merged.set(id, title)
  return [...merged]
}

/**
 * Arquivo do local em src/content/venues/: o endereço (a chave do venues.json) em minúsculas, sem acento e
 * com "-" ("A Voz do Operário, R. da Voz…" → "a-voz-do-operario-r-da-voz….json").
 */
export const venueFile = (location: string) => `${slugify(location, 120) || 'local'}.json`
