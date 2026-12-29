import { describe, expect, it } from 'vitest'
import { distanceKm } from '../features/location/distance'
import type { DanceEvent, Venue } from './event'
import {
  activeFilterCount,
  type EventFilters,
  matchesFilters,
  minPrice,
  NO_FILTERS,
  parseFilters,
  startsWithin,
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

// Usuário no Rossio.
const context = { userCoords: { lat: 38.7139, lng: -9.1394 }, distanceKm }
const filters = (overrides: Partial<EventFilters>): EventFilters => ({ ...NO_FILTERS, ...overrides })

describe('URL', () => {
  it('lê e grava os filtros, sem parâmetros inválidos', () => {
    const params = new URLSearchParams('genres=salsa&time=18-22&price=10&noprice=hide&where=south,foo,lisbon&near=5&outside=1&class=1')
    const parsed = parseFilters(params)
    expect(parsed).toEqual({
      hours: [18, 22],
      maxPrice: 10,
      hideUnknownPrice: true,
      regions: ['lisbon', 'south'],
      maxKm: 5,
      outside: true,
      withClass: true,
    })
    expect(activeFilterCount(parsed)).toBe(7)

    const out = new URLSearchParams('genres=salsa&time=20-23')
    writeFilters(out, parsed)
    expect(out.toString()).toBe('genres=salsa&time=18-22&price=10&noprice=hide&where=lisbon%2Csouth&near=5&outside=1&class=1')
    writeFilters(out, NO_FILTERS)
    expect(out.toString()).toBe('genres=salsa')
  })

  it('horário inválido, invertido ou no intervalo todo não filtra', () => {
    for (const value of ['night', '22-18', '20-20', '3-20', '18-30', '12-24']) {
      expect(parseFilters(new URLSearchParams(`time=${value}`)).hours).toBeUndefined()
    }
  })

  it('padrão (Grande Lisboa inteira): nada na URL', () => {
    expect(parseFilters(new URLSearchParams())).toEqual(NO_FILTERS)
    expect(parseFilters(new URLSearchParams('where=foo')).regions).toEqual(NO_FILTERS.regions)
    // O que é fora de Lisboa está escondido: um filtro ligado.
    expect(activeFilterCount(NO_FILTERS)).toBe(1)
    expect(activeFilterCount(filters({ outside: true }))).toBe(0)
    const out = new URLSearchParams()
    writeFilters(out, NO_FILTERS)
    expect(out.toString()).toBe('')
  })

  it('distância no máximo do slider (ou fora da faixa) não filtra', () => {
    for (const value of ['30', '0', 'south']) expect(parseFilters(new URLSearchParams(`near=${value}`)).maxKm).toBeUndefined()
  })

  it('preço no máximo do slider (ou fora da faixa) não filtra', () => {
    expect(parseFilters(new URLSearchParams('price=30')).maxPrice).toBeUndefined()
    expect(parseFilters(new URLSearchParams('price=-1')).maxPrice).toBeUndefined()
    expect(parseFilters(new URLSearchParams('price=0')).maxPrice).toBe(0)
  })
})

describe('startsWithin (hora de Lisboa)', () => {
  const at = (iso: string) => new Date(iso)

  it('inclui as duas pontas', () => {
    expect(startsWithin(at('2026-12-18T17:59:00Z'), [18, 22])).toBe(false)
    expect(startsWithin(at('2026-12-18T18:00:00Z'), [18, 22])).toBe(true)
    expect(startsWithin(at('2026-12-18T22:00:00Z'), [18, 22])).toBe(true)
    expect(startsWithin(at('2026-12-18T22:30:00Z'), [18, 22])).toBe(false)
    // Horário de verão: 18h em Lisboa = 17h UTC.
    expect(startsWithin(at('2026-07-10T17:00:00Z'), [18, 22])).toBe(true)
  })

  it('nas pontas do slider o lado fica aberto; a madrugada é da noite anterior', () => {
    expect(startsWithin(at('2026-12-18T10:00:00Z'), [12, 18])).toBe(true)
    expect(startsWithin(at('2026-12-19T01:00:00Z'), [22, 24])).toBe(true)
    expect(startsWithin(at('2026-12-19T01:00:00Z'), [12, 18])).toBe(false)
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

describe('matchesFilters', () => {
  it('fora da Grande Lisboa só com o switch; local desconhecido só sai com regiões escolhidas', () => {
    const porto = event({ venue: venue('Largo S. Pedro 49, 4300-473 Porto') })
    const unknown = event({ venue: venue('Local Secreto') })
    expect(matchesFilters(porto, NO_FILTERS, context)).toBe(false)
    expect(matchesFilters(porto, filters({ outside: true }), context)).toBe(true)
    expect(matchesFilters(unknown, NO_FILTERS, context)).toBe(true)
    expect(matchesFilters(unknown, filters({ regions: ['lisbon'] }), context)).toBe(false)
  })

  it('sem filtros, a Grande Lisboa passa', () => {
    expect(matchesFilters(event(), NO_FILTERS, context)).toBe(true)
  })

  it('horário de início; evento de dia inteiro não tem hora', () => {
    expect(matchesFilters(event(), filters({ hours: [22, 24] }), context)).toBe(true)
    expect(matchesFilters(event(), filters({ hours: [12, 21] }), context)).toBe(false)
    expect(matchesFilters(event({ allDay: true }), filters({ hours: [12, 21] }), context)).toBe(false)
  })

  it('preço máximo; sem preço passa a não ser que o toggle esconda', () => {
    expect(matchesFilters(event({ price: '8€' }), filters({ maxPrice: 10 }), context)).toBe(true)
    expect(matchesFilters(event({ price: '12€' }), filters({ maxPrice: 10 }), context)).toBe(false)
    expect(matchesFilters(event({ price: 'Gratuito' }), filters({ maxPrice: 0 }), context)).toBe(true)
    expect(matchesFilters(event(), filters({ maxPrice: 10 }), context)).toBe(true)
    expect(matchesFilters(event({ price: 'Pago' }), filters({ maxPrice: 10, hideUnknownPrice: true }), context)).toBe(false)
    expect(matchesFilters(event(), filters({ hideUnknownPrice: true }), context)).toBe(false)
  })

  it('distância a partir do usuário; sem a localização dele, não filtra', () => {
    const near = event({ venue: venue('Jardim Roque Gameiro', 38.7095, -9.1366) })
    const far = event({ venue: venue('Mirage Lounge', 38.7915, -9.1781) })
    expect(matchesFilters(near, filters({ maxKm: 5 }), context)).toBe(true)
    expect(matchesFilters(far, filters({ maxKm: 5 }), context)).toBe(false)
    expect(matchesFilters(far, filters({ maxKm: 15 }), context)).toBe(true)
    expect(matchesFilters(event({ venue: venue('Sem coordenadas') }), filters({ maxKm: 15 }), context)).toBe(false)
    expect(matchesFilters(far, filters({ maxKm: 5 }), { ...context, userCoords: undefined })).toBe(true)
  })

  it('região (qualquer uma marcada) e aula incluída', () => {
    const almada = event({ venue: venue('Casa Amarela, Estrada dos Álamos, 2810-144 Almada, Portugal') })
    expect(matchesFilters(almada, filters({ regions: ['south'] }), context)).toBe(true)
    expect(matchesFilters(almada, filters({ regions: ['lisbon', 'south'] }), context)).toBe(true)
    expect(matchesFilters(almada, filters({ regions: ['lisbon', 'cascais'] }), context)).toBe(false)
    expect(matchesFilters(event(), filters({ regions: ['south'] }), context)).toBe(false)
    expect(matchesFilters(event({ description: '🕗 20:00 Aula de bachata' }), filters({ withClass: true }), context)).toBe(true)
    expect(matchesFilters(event({ description: 'Só festa' }), filters({ withClass: true }), context)).toBe(false)
  })
})
