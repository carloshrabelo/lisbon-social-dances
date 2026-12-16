import { TIME_ZONE } from '../api/config'
import { classHint } from './classes'
import type { DanceEvent, Venue } from './event'
import { labeledPrice } from './price/labeledPrice'

// Filtros além dos estilos, na URL como os gêneros (?time=evening,night&price=10&noprice=hide&near=5&now=1&class=1).
// Entre categorias, todos valem juntos (E); dentro de "Horário", qualquer faixa marcada (OU).

/** Faixa de início do evento (hora de Lisboa): de dia (5h–17h59), fim de tarde (18h–21h59) e noite (22h–4h59). */
export type TimeSlot = 'day' | 'evening' | 'night'
export const TIME_SLOTS: readonly TimeSlot[] = ['day', 'evening', 'night']

/** Até 5 km ou 15 km da localização do usuário, ou na margem sul do Tejo. */
export type Area = '5' | '15' | 'south'
export const AREAS: readonly Area[] = ['5', '15', 'south']

/** Valor máximo do slider de preço; nele, o preço não filtra ("qualquer valor"). */
export const PRICE_MAX = 30

export type EventFilters = {
  /** Só o que está acontecendo agora. */
  now: boolean
  times: TimeSlot[]
  /** Preço máximo em euros (0 = só grátis ou contribuição voluntária); `undefined` = qualquer valor. */
  maxPrice?: number
  /** Esconde os eventos sem preço informado (ou só "Pago", sem valor). */
  hideUnknownPrice: boolean
  area?: Area
  /** Só com aula ou workshop incluído. */
  withClass: boolean
}

export const NO_FILTERS: EventFilters = { now: false, times: [], hideUnknownPrice: false, withClass: false }

const PARAMS = { now: 'now', times: 'time', price: 'price', unknownPrice: 'noprice', area: 'near', withClass: 'class' } as const
/** Nomes dos parâmetros da URL (para limpar todos de uma vez). */
export const FILTER_PARAMS: readonly string[] = Object.values(PARAMS)

export function parseFilters(params: URLSearchParams): EventFilters {
  const times = (params.get(PARAMS.times) ?? '').split(',').filter((value): value is TimeSlot => TIME_SLOTS.includes(value as TimeSlot))
  const price = Number(params.get(PARAMS.price) ?? Number.NaN)
  const area = params.get(PARAMS.area)
  return {
    now: params.get(PARAMS.now) === '1',
    times: TIME_SLOTS.filter((slot) => times.includes(slot)),
    ...(Number.isInteger(price) && price >= 0 && price < PRICE_MAX ? { maxPrice: price } : {}),
    hideUnknownPrice: params.get(PARAMS.unknownPrice) === 'hide',
    ...(AREAS.includes(area as Area) ? { area: area as Area } : {}),
    withClass: params.get(PARAMS.withClass) === '1',
  }
}

/** Grava os filtros em `params` (os desligados saem da URL). */
export function writeFilters(params: URLSearchParams, filters: EventFilters): void {
  const set = (name: string, value: string | undefined) => (value ? params.set(name, value) : params.delete(name))
  set(PARAMS.now, filters.now ? '1' : undefined)
  set(PARAMS.times, TIME_SLOTS.filter((slot) => filters.times.includes(slot)).join(','))
  set(PARAMS.price, filters.maxPrice === undefined ? undefined : String(filters.maxPrice))
  set(PARAMS.unknownPrice, filters.hideUnknownPrice ? 'hide' : undefined)
  set(PARAMS.area, filters.area)
  set(PARAMS.withClass, filters.withClass ? '1' : undefined)
}

/** Quantos filtros estão ligados (cada faixa de horário conta como um). */
export function activeFilterCount(filters: EventFilters): number {
  return (
    Number(filters.now) +
    filters.times.length +
    Number(filters.maxPrice !== undefined) +
    Number(filters.hideUnknownPrice) +
    Number(filters.area !== undefined) +
    Number(filters.withClass)
  )
}

const HOUR_IN_LISBON = new Intl.DateTimeFormat('en-GB', { timeZone: TIME_ZONE, hour: 'numeric', hourCycle: 'h23' })

/** Faixa de início do evento, pela hora de Lisboa. */
export function timeSlot(start: Date): TimeSlot {
  const hour = Number(HOUR_IN_LISBON.format(start))
  if (hour >= 22 || hour < 5) return 'night'
  if (hour >= 18) return 'evening'
  return 'day'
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

// Margem sul do Tejo: códigos postais 2800–2999 (Almada, Seixal, Barreiro, Moita, Montijo, Setúbal, Palmela, Sesimbra…).
const POSTAL_CODE = /\b(\d{4})-\d{3}\b/u

/** O local fica na margem sul do Tejo (pelo código postal; sem ele, pelas coordenadas). */
export function inSouthBank(venue: Venue | undefined): boolean {
  if (!venue) return false
  const postal = venue.location.match(POSTAL_CODE)
  if (postal) return Number(postal[1]) >= 2800 && Number(postal[1]) <= 2999
  const { lat, lng } = venue
  if (lat === undefined || lng === undefined) return false
  // Ao sul do rio entre Almada e Setúbal; a longitude deixa de fora Cascais (oeste) e o Alentejo (leste).
  return lat < 38.685 && lat > 38.4 && lng > -9.3 && lng < -8.7
}

type Coords = { lat: number; lng: number }

/** O que o filtro precisa além do evento: a hora atual e a localização do usuário (se ele permitiu). */
export type FilterContext = { now: number; userCoords?: Coords; distanceKm: (from: Coords, to: Coords) => number }

export function matchesFilters(event: DanceEvent, filters: EventFilters, context: FilterContext): boolean {
  if (filters.now && !(context.now >= event.start.getTime() && context.now < event.end.getTime() && !event.allDay)) return false
  if (filters.times.length && (event.allDay || !filters.times.includes(timeSlot(event.start)))) return false

  if (filters.maxPrice !== undefined || filters.hideUnknownPrice) {
    const price = minPrice(event.price)
    if (price === undefined) {
      if (filters.hideUnknownPrice) return false
    } else if (filters.maxPrice !== undefined && price > filters.maxPrice) return false
  }

  if (filters.area === 'south' && !inSouthBank(event.venue)) return false
  // Raio: sem a localização do usuário, ainda não filtra; sem coordenadas do local, o evento sai.
  if ((filters.area === '5' || filters.area === '15') && context.userCoords) {
    const { lat, lng } = event.venue ?? {}
    if (lat === undefined || lng === undefined) return false
    if (context.distanceKm(context.userCoords, { lat, lng }) > Number(filters.area)) return false
  }

  if (filters.withClass && classHint(event)?.certainty !== 'yes') return false
  return true
}
