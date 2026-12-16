import { type DanceEvent, type Venue } from '../../domain/event'
import { translatePrice } from '../../domain/price/translatePrice'
import { extractPromoters } from '../../domain/promoters'
import type { Locale } from '../../i18n/locale'
import { type GenreFilterValue, matchesGenres } from '../../domain/genreFilter'
import { addDays, type IsoDate, lisbonDate } from '../../lib/dates'

/** Dias da imagem da semana: o dia em foco e os 6 seguintes (quinta → quarta). */
export const WEEK_DAYS = 7

export type WeekDay = { day: IsoDate; events: DanceEvent[] }

/**
 * Eventos da semana para a imagem: os que começam de `start` até 6 dias depois, com o filtro de gêneros da agenda
 * (o mesmo da lista), em ordem de início e agrupados por dia. Dias sem evento ficam de fora. Com `count` 1, só o dia
 * (a imagem do dia).
 */
export function weekDays(
  events: readonly DanceEvent[],
  selected: readonly GenreFilterValue[],
  start: IsoDate,
  count: number = WEEK_DAYS,
): WeekDay[] {
  const end = addDays(start, count)
  const days = new Map<IsoDate, DanceEvent[]>()
  const seen = new Set<string>()
  for (const event of events.toSorted((a, b) => a.start.getTime() - b.start.getTime())) {
    const day = lisbonDate(event.start)
    if (day < start || day >= end || seen.has(event.id) || !matchesGenres(event.genres, selected)) continue
    seen.add(event.id)
    days.set(day, [...(days.get(day) ?? []), event])
  }
  return [...days].map(([day, list]) => ({ day, events: list }))
}

/** Todos os dias de `start` a `start + count - 1`, com os eventos de `days` (vazio nos dias sem evento). */
export function fillDays(days: readonly WeekDay[], start: IsoDate, count: number = WEEK_DAYS): WeekDay[] {
  const byDay = new Map(days.map(({ day, events }) => [day, events]))
  return Array.from({ length: count }, (_, index) => {
    const day = addDays(start, index)
    return { day, events: byDay.get(day) ?? [] }
  })
}

/**
 * Endereço do local para a imagem, sem o país e sem o código postal: "R. da Voz do Operário 13, 1100-621 Lisboa,
 * Portugal" → "R. da Voz do Operário 13, Lisboa". Vazio quando o local não tem endereço (só o nome).
 */
/**
 * Local da imagem: o nome e o endereço curto, sem repetir o nome quando o local é a própria rua ("R. Flores do Lima
 * 8" com o endereço "R. Flores do Lima 8, Lisboa" → "R. Flores do Lima 8 · Lisboa").
 */
export function venueLine(venue: Pick<Venue, 'name' | 'address'>): string {
  const name = venue.name.trim().toLowerCase()
  const address = shortAddress(venue.address)
    .split(',')
    .map((part) => part.trim())
    .filter((part) => part && part.toLowerCase() !== name)
    .join(', ')
  return address ? `${venue.name} · ${address}` : venue.name
}

export function shortAddress(address: string): string {
  return address
    .replace(/,\s*Portugal\s*$/i, '')
    .replace(/\b\d{4}-\d{3}\s*/g, '')
    .replace(/\s*,\s*(?=,|$)/g, '')
    .trim()
}

/**
 * Instagram de quem organiza: o primeiro perfil citado como organizador na descrição ("Organização: @perfil", ou o
 * bloco de @ do fim) e, sem ele, o perfil de um link do Instagram do evento. Sem o "@".
 */
export function organizerInstagram(event: Pick<DanceEvent, 'description' | 'links'>): string | undefined {
  const promoter = extractPromoters(event.description).mentions.find((mention) => mention.role === 'promoter')
  if (promoter) return promoter.handle
  for (const link of event.links) {
    const handle = link.match(/instagram\.com\/([a-z0-9_.]+)\/?(?:\?|$)/i)?.[1]
    if (handle && !['p', 'reel', 'reels', 'stories', 'explore'].includes(handle.toLowerCase())) return handle.toLowerCase()
  }
  return undefined
}

// Preços que não são um valor (pago, gratuito, contribuição voluntária): não levam o asterisco nem a nota de valor inferido.
const NOT_AMOUNT = /^(?:pago|paid|gratuito|free|contribuição voluntária|donation)$/i

/** Preço da imagem no idioma ("Free" → "Gratuito"), com o asterisco da nota quando é um valor. */
export function shotPrice(price: string, locale: Locale): string {
  const text = translatePrice(price, locale)
  return NOT_AMOUNT.test(text.trim()) ? text : `${text}*`
}
