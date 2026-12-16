import { describe, expect, it } from 'vitest'
import { distanceKm } from '../features/location/distance'
import type { DanceEvent, Venue } from './event'
import {
  activeFilterCount,
  type EventFilters,
  inSouthBank,
  matchesFilters,
  minPrice,
  NO_FILTERS,
  parseFilters,
  timeSlot,
  writeFilters,
} from './eventFilter'

const venue = (location: string, lat?: number, lng?: number): Venue => ({ location, name: location.split(',')[0], address: '', lat, lng })

function event(overrides: Partial<DanceEvent> = {}): DanceEvent {
  return {
    id: 'id',
    slug: 'slug',
    title: 'Social',
    genres: [],
    rawTag: '',
    start: new Date('2026-12-18T22:00:00Z'),
    end: new Date('2026-12-19T03:00:00Z'),
    allDay: false,
    links: [],
    calendarUrl: '',
    source: 'pasdedeux',
    ...overrides,
  }
}

// Sexta 18/12 às 23:00 em Lisboa (UTC+0 em dezembro), no Rossio.
const context = { now: Date.parse('2026-12-18T23:00:00Z'), userCoords: { lat: 38.7139, lng: -9.1394 }, distanceKm }
const filters = (overrides: Partial<EventFilters>): EventFilters => ({ ...NO_FILTERS, ...overrides })

describe('URL', () => {
  it('lê e grava os filtros, sem parâmetros inválidos', () => {
    const params = new URLSearchParams('genres=salsa&time=night,day,foo&price=10&noprice=hide&near=5&now=1&class=1')
    const parsed = parseFilters(params)
    expect(parsed).toEqual({ now: true, times: ['day', 'night'], maxPrice: 10, hideUnknownPrice: true, area: '5', withClass: true })
    expect(activeFilterCount(parsed)).toBe(7)

    const out = new URLSearchParams('genres=salsa&time=evening')
    writeFilters(out, parsed)
    expect(out.toString()).toBe('genres=salsa&time=day%2Cnight&now=1&price=10&noprice=hide&near=5&class=1')
    writeFilters(out, NO_FILTERS)
    expect(out.toString()).toBe('genres=salsa')
  })

  it('preço no máximo do slider (ou fora da faixa) não filtra', () => {
    expect(parseFilters(new URLSearchParams('price=30')).maxPrice).toBeUndefined()
    expect(parseFilters(new URLSearchParams('price=-1')).maxPrice).toBeUndefined()
    expect(parseFilters(new URLSearchParams('price=0')).maxPrice).toBe(0)
  })
})

describe('timeSlot (hora de Lisboa)', () => {
  it('dia até 17h59, fim de tarde das 18h às 21h59, noite das 22h às 4h59', () => {
    expect(timeSlot(new Date('2026-12-18T16:30:00Z'))).toBe('day')
    expect(timeSlot(new Date('2026-12-18T18:00:00Z'))).toBe('evening')
    expect(timeSlot(new Date('2026-12-18T21:59:00Z'))).toBe('evening')
    expect(timeSlot(new Date('2026-12-18T22:00:00Z'))).toBe('night')
    expect(timeSlot(new Date('2026-12-19T01:00:00Z'))).toBe('night')
    // Horário de verão: 18h em Lisboa = 17h UTC.
    expect(timeSlot(new Date('2026-07-10T17:00:00Z'))).toBe('evening')
  })
})

describe('minPrice', () => {
  it('menor valor para entrar; grátis e contribuição voluntária valem 0', () => {
    expect(minPrice('10€')).toBe(10)
    expect(minPrice('5€ sócios / 10€ não sócios')).toBe(5)
    expect(minPrice('10€ (8€ bebida incluída)')).toBe(10)
    expect(minPrice('Gratuito')).toBe(0)
    expect(minPrice('Contribuição voluntária')).toBe(0)
  })

  it('sem valor: undefined', () => {
    expect(minPrice(undefined)).toBeUndefined()
    expect(minPrice('Pago')).toBeUndefined()
  })
})

describe('inSouthBank', () => {
  it('pelo código postal', () => {
    expect(inSouthBank(venue('Casa Amarela, Estrada dos Álamos, 2810-144 Almada, Portugal'))).toBe(true)
    expect(inSouthBank(venue('Split Sky Club, R. Guilherme Gomes Fernandes 13, 2900-633 Setúbal, Portugal'))).toBe(true)
    expect(inSouthBank(venue('Mirage Lounge, R. Heróis de Chaimite 31, 2675-376 Odivelas, Portugal'))).toBe(false)
  })

  it('sem código postal, pelas coordenadas (Cascais e Évora ficam de fora)', () => {
    expect(inSouthBank(venue('Recreios Desportivos da Trafaria', 38.672598, -9.231537))).toBe(true)
    expect(inSouthBank(venue('Praça 1° de Maio, Costa da Caparica', 38.576667, -9.198149))).toBe(true)
    expect(inSouthBank(venue('Évora', 38.570774, -7.909281))).toBe(false)
    expect(inSouthBank(venue('Cascais', 38.6968, -9.4215))).toBe(false)
    expect(inSouthBank(venue('Sem coordenadas'))).toBe(false)
    expect(inSouthBank(undefined)).toBe(false)
  })
})

describe('matchesFilters', () => {
  it('sem filtros, tudo passa', () => {
    expect(matchesFilters(event(), NO_FILTERS, context)).toBe(true)
  })

  it('agora: só o que já começou e ainda não acabou', () => {
    expect(matchesFilters(event(), filters({ now: true }), context)).toBe(true)
    expect(matchesFilters(event({ start: new Date('2026-12-18T23:30:00Z') }), filters({ now: true }), context)).toBe(false)
    expect(matchesFilters(event({ allDay: true }), filters({ now: true }), context)).toBe(false)
  })

  it('horário: qualquer faixa marcada; evento de dia inteiro não tem faixa', () => {
    expect(matchesFilters(event(), filters({ times: ['night'] }), context)).toBe(true)
    expect(matchesFilters(event(), filters({ times: ['day', 'evening'] }), context)).toBe(false)
    expect(matchesFilters(event({ allDay: true }), filters({ times: ['day'] }), context)).toBe(false)
  })

  it('preço máximo; sem preço passa a não ser que o toggle esconda', () => {
    expect(matchesFilters(event({ price: '8€' }), filters({ maxPrice: 10 }), context)).toBe(true)
    expect(matchesFilters(event({ price: '12€' }), filters({ maxPrice: 10 }), context)).toBe(false)
    expect(matchesFilters(event({ price: 'Gratuito' }), filters({ maxPrice: 0 }), context)).toBe(true)
    expect(matchesFilters(event(), filters({ maxPrice: 10 }), context)).toBe(true)
    expect(matchesFilters(event({ price: 'Pago' }), filters({ maxPrice: 10, hideUnknownPrice: true }), context)).toBe(false)
    expect(matchesFilters(event(), filters({ hideUnknownPrice: true }), context)).toBe(false)
  })

  it('raio a partir do usuário; sem a localização dele, não filtra', () => {
    const near = event({ venue: venue('Jardim Roque Gameiro', 38.7095, -9.1366) })
    const far = event({ venue: venue('Mirage Lounge', 38.7915, -9.1781) })
    expect(matchesFilters(near, filters({ area: '5' }), context)).toBe(true)
    expect(matchesFilters(far, filters({ area: '5' }), context)).toBe(false)
    expect(matchesFilters(far, filters({ area: '15' }), context)).toBe(true)
    expect(matchesFilters(event({ venue: venue('Sem coordenadas') }), filters({ area: '15' }), context)).toBe(false)
    expect(matchesFilters(far, filters({ area: '5' }), { ...context, userCoords: undefined })).toBe(true)
  })

  it('margem sul e aula antes', () => {
    const almada = event({ venue: venue('Casa Amarela, Estrada dos Álamos, 2810-144 Almada, Portugal') })
    expect(matchesFilters(almada, filters({ area: 'south' }), context)).toBe(true)
    expect(matchesFilters(event(), filters({ area: 'south' }), context)).toBe(false)
    expect(matchesFilters(event({ description: '🕗 20:00 Aula de bachata' }), filters({ withClass: true }), context)).toBe(true)
    expect(matchesFilters(event({ description: 'Só festa' }), filters({ withClass: true }), context)).toBe(false)
  })
})
