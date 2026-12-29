import { TIME_ZONE } from '../api/config'
import { classHint } from './classes'
import type { DanceEvent } from './event'
import { labeledPrice } from './price/labeledPrice'
import { type Region, regionOf, REGIONS } from './region'

// Filtros além dos estilos, na URL como os gêneros (?time=18-22&price=10&noprice=hide&where=lisbon,south&near=5&outside=1&class=1).
// Todos valem juntos (E); dentro de "Onde", qualquer região marcada (OU).

/**
 * Intervalo da hora de início do evento (Lisboa), [de, até], incluindo as duas. Nas pontas do slider o lado fica aberto:
 * em HOUR_MIN entra tudo o que começa antes; em HOUR_MAX (meia-noite), tudo o que começa depois.
 */
export type HourRange = readonly [from: number, to: number]
export const HOUR_MIN = 12
export const HOUR_MAX = 24

/** Limites do slider de distância, em km; no máximo, a distância não filtra. */
export const KM_MIN = 1
export const KM_MAX = 30

/** Valor máximo do slider de preço; nele, o preço não filtra ("qualquer valor"). */
export const PRICE_MAX = 30

export type EventFilters = {
  /** Hora de início; `undefined` = qualquer horário. */
  hours?: HourRange
  /** Preço máximo em euros (0 = só grátis ou contribuição voluntária); `undefined` = qualquer valor. */
  maxPrice?: number
  /** Esconde os eventos sem preço informado (ou só "Pago", sem valor). */
  hideUnknownPrice: boolean
  /** Regiões marcadas; nenhuma (o padrão) = a Grande Lisboa inteira. */
  regions: Region[]
  /** Mostra também o que é fora da Grande Lisboa (Porto, Évora…); por padrão, não. */
  outside: boolean
  /** Distância máxima do usuário, em km; `undefined` = qualquer distância. */
  maxKm?: number
  /** Só com aula ou workshop incluído. */
  withClass: boolean
}

export const NO_FILTERS: EventFilters = { hideUnknownPrice: false, regions: [], outside: false, withClass: false }

const PARAMS = {
  hours: 'time',
  price: 'price',
  unknownPrice: 'noprice',
  regions: 'where',
  maxKm: 'near',
  outside: 'outside',
  withClass: 'class',
} as const
/** Nomes dos parâmetros da URL (para limpar todos de uma vez). */
export const FILTER_PARAMS: readonly string[] = Object.values(PARAMS)

/** "18-22" → [18, 22]; fora dos limites, invertido ou no intervalo todo, `undefined` (não filtra). */
function parseHours(value: string | null): HourRange | undefined {
  const match = value?.match(/^(\d{1,2})-(\d{1,2})$/)
  return match ? hourRange(Number(match[1]), Number(match[2])) : undefined
}

/** Intervalo válido, com pelo menos uma hora; o intervalo todo é o mesmo que não filtrar. */
export function hourRange(from: number, to: number): HourRange | undefined {
  if (from < HOUR_MIN || to > HOUR_MAX || from >= to) return undefined
  return from === HOUR_MIN && to === HOUR_MAX ? undefined : [from, to]
}

export function parseFilters(params: URLSearchParams): EventFilters {
  const hours = parseHours(params.get(PARAMS.hours))
  const price = Number(params.get(PARAMS.price) ?? Number.NaN)
  const where = params.get(PARAMS.regions)?.split(',') ?? []
  const km = Number(params.get(PARAMS.maxKm) ?? Number.NaN)
  return {
    ...(hours ? { hours } : {}),
    ...(Number.isInteger(price) && price >= 0 && price < PRICE_MAX ? { maxPrice: price } : {}),
    hideUnknownPrice: params.get(PARAMS.unknownPrice) === 'hide',
    regions: REGIONS.filter((region) => where.includes(region)),
    outside: params.get(PARAMS.outside) === '1',
    ...(Number.isInteger(km) && km >= KM_MIN && km < KM_MAX ? { maxKm: km } : {}),
    withClass: params.get(PARAMS.withClass) === '1',
  }
}

/** Grava os filtros em `params` (os desligados saem da URL). */
export function writeFilters(params: URLSearchParams, filters: EventFilters): void {
  const set = (name: string, value: string | undefined) => (value ? params.set(name, value) : params.delete(name))
  set(PARAMS.hours, filters.hours?.join('-'))
  set(PARAMS.price, filters.maxPrice === undefined ? undefined : String(filters.maxPrice))
  set(PARAMS.unknownPrice, filters.hideUnknownPrice ? 'hide' : undefined)
  set(PARAMS.regions, REGIONS.filter((region) => filters.regions.includes(region)).join(','))
  set(PARAMS.maxKm, filters.maxKm?.toString())
  set(PARAMS.outside, filters.outside ? '1' : undefined)
  set(PARAMS.withClass, filters.withClass ? '1' : undefined)
}

/** Os filtros como vêm de início (nada deles na URL). */
export function isDefault(filters: EventFilters): boolean {
  const params = new URLSearchParams()
  writeFilters(params, filters)
  return params.size === 0
}

/** Quantos filtros estão ligados (cada região conta como um). Esconder o que é fora de
 * Lisboa conta, como esconder o que não tem preço: por padrão, há um filtro ligado. */
export function activeFilterCount(filters: EventFilters): number {
  return (
    Number(filters.hours !== undefined) +
    Number(filters.maxPrice !== undefined) +
    Number(filters.hideUnknownPrice) +
    filters.regions.length +
    Number(!filters.outside) +
    Number(filters.maxKm !== undefined) +
    Number(filters.withClass)
  )
}

const TIME_IN_LISBON = new Intl.DateTimeFormat('en-GB', { timeZone: TIME_ZONE, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })

/** O evento começa no intervalo. A madrugada (até as 5h) é da noite anterior, como na agenda: 1h conta como 25h. */
export function startsWithin(start: Date, [from, to]: HourRange): boolean {
  const [hour, minute] = TIME_IN_LISBON.format(start).split(':').map(Number)
  const time = (hour < 5 ? hour + 24 : hour) + minute / 60
  return (from === HOUR_MIN || time >= from) && (to === HOUR_MAX || time <= to)
}

const DONATION = /contribui[cç][aã]o|donativo|doa[cç][aã]o|donation|by donation|pay what you/iu

/**
 * Menor valor para entrar, em euros: grátis e contribuição voluntária contam como 0; "Pago" sem valor ou sem preço
 * informado, `undefined`. Os detalhes entre parênteses ("8€ bebida incluída") não são opções.
 */
export function minPrice(price: string | undefined): number | undefined {
  if (!price) return undefined
  const values = labeledPrice(price)
    .options.filter((option) => !option.detail)
    .map((option) => (option.free || (option.text && DONATION.test(option.text)) ? 0 : option.amount))
    .filter((value): value is number => value !== undefined)
  return values.length ? Math.min(...values) : undefined
}

type Coords = { lat: number; lng: number }

/** O que o filtro precisa além do evento: a localização do usuário (se ele permitiu). */
export type FilterContext = { userCoords?: Coords; distanceKm: (from: Coords, to: Coords) => number }

export function matchesFilters(event: DanceEvent, filters: EventFilters, context: FilterContext): boolean {
  if (filters.hours && (event.allDay || !startsWithin(event.start, filters.hours))) return false

  if (filters.maxPrice !== undefined || filters.hideUnknownPrice) {
    const price = minPrice(event.price)
    if (price === undefined) {
      if (filters.hideUnknownPrice) return false
    } else if (filters.maxPrice !== undefined && price > filters.maxPrice) return false
  }

  const region = regionOf(event.venue)
  if (region === 'outside') {
    if (!filters.outside) return false
    // Local que não dá para situar ("Local secreto"): só sai quando há regiões escolhidas.
  } else if (filters.regions.length > 0 && !(region && filters.regions.includes(region))) return false
  // Distância: sem a localização do usuário, ainda não filtra; sem coordenadas do local, o evento sai.
  if (filters.maxKm !== undefined && context.userCoords) {
    const { lat, lng } = event.venue ?? {}
    if (lat === undefined || lng === undefined) return false
    if (context.distanceKm(context.userCoords, { lat, lng }) > filters.maxKm) return false
  }

  if (filters.withClass && classHint(event)?.certainty !== 'yes') return false
  return true
}
