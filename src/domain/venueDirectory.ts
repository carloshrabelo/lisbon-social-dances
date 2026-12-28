import venues from '../content/venues.json'

// Locais conhecidos (src/content/venues.json), um por texto de `location` do calendário: nome e
// coordenadas (o venues:check acrescenta os novos). O mesmo lugar escrito de outro jeito no calendário vira
// outra entrada; `sameAs` (à mão) aponta para a principal, e o app usa o nome e o pino dela.

export type VenueEntry = {
  name: string
  lat: number
  lng: number
  /** Chave (location) da entrada principal deste lugar: esta é outra grafia dele. */
  sameAs?: string
}

export type VenueDirectory = Record<string, VenueEntry>

export const VENUE_DIRECTORY = venues as VenueDirectory

/** Chave da entrada principal do lugar (segue o `sameAs`, uma vez); a própria, se não tiver. */
export function canonicalVenue(location: string, directory: VenueDirectory = VENUE_DIRECTORY): string {
  const target = directory[location]?.sameAs
  return target && directory[target] ? target : location
}

const fold = (text: string) =>
  text
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()

/** Distância em metros (Haversine). */
export function meters(a: { lat: number; lng: number }, b: { lat: number; lng: number }): number {
  const rad = (degrees: number) => (degrees * Math.PI) / 180
  const h = Math.sin(rad(b.lat - a.lat) / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(rad(b.lng - a.lng) / 2) ** 2
  return 2 * 6_371_000 * Math.asin(Math.sqrt(h))
}

/** Perto o bastante para ser o mesmo prédio. */
const SAME_PLACE_METERS = 25

/**
 * Grupos de entradas que parecem o mesmo lugar: mesmo nome (sem acento e pontuação) ou pinos a menos de
 * 25 m. Quem já tem `sameAs` fica de fora (já resolvido). Cada grupo em ordem alfabética; os grupos
 * também.
 */
export function similarVenues(directory: VenueDirectory = VENUE_DIRECTORY): string[][] {
  const keys = Object.keys(directory).filter((key) => !directory[key].sameAs)
  const parent = new Map(keys.map((key) => [key, key]))
  const root = (key: string): string => {
    const up = parent.get(key) ?? key
    return up === key ? key : root(up)
  }
  for (let i = 0; i < keys.length; i++) {
    for (let j = i + 1; j < keys.length; j++) {
      const [a, b] = [directory[keys[i]], directory[keys[j]]]
      if (fold(a.name) === fold(b.name) || meters(a, b) < SAME_PLACE_METERS) parent.set(root(keys[j]), root(keys[i]))
    }
  }
  const groups = new Map<string, string[]>()
  for (const key of keys) groups.set(root(key), [...(groups.get(root(key)) ?? []), key])
  return [...groups.values()]
    .filter((group) => group.length > 1)
    .map((group) => group.sort((a, b) => a.localeCompare(b)))
    .sort((a, b) => a[0].localeCompare(b[0]))
}
