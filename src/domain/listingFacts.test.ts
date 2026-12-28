import { describe, expect, it } from 'vitest'
import type { DanceEvent } from './event'
import type { Genre } from './genres'
import { inLisbonArea, listingFacts, weekdayFacts } from './listingFacts'
import { VENUE_PAGES, venuePageFor } from './venuePages'

const at = (location: string, lat?: number, lng?: number) => ({ location, name: location, address: '', lat, lng })
const event = (day: string, genres: Genre[], venue?: DanceEvent['venue'], status?: DanceEvent['status']): DanceEvent => ({
  id: `${day}-${genres.join()}`,
  slug: day,
  title: 'Festa',
  genres,
  rawTag: '',
  start: new Date(`${day}T20:00:00Z`),
  end: new Date(`${day}T23:00:00Z`),
  allDay: false,
  links: [],
  calendarUrl: '',
  source: 'pasdedeux',
  ...(venue ? { venue } : {}),
  ...(status ? { status } : {}),
})

describe('páginas de local', () => {
  it('slugs únicos e no formato da URL', () => {
    const slugs = VENUE_PAGES.map(({ slug }) => slug)
    expect(new Set(slugs).size).toBe(slugs.length)
    for (const slug of slugs) expect(slug).toMatch(/^[a-z0-9-]+$/)
  })

  it('reconhece o lugar em outras grafias, por palavras inteiras', () => {
    expect(venuePageFor(at('R. dos Fanqueiros 286, 1100-213 Lisboa, Portugal'))?.slug).toBe('giro-dancas')
    expect(venuePageFor(at('Rua de Santa Apolonia n 59 Lisboa'))?.slug).toBe('lisboa-em-tango')
    expect(venuePageFor(at("Milonga d'A Barraca-Tango Argentino, Largo Santos 2"))?.slug).toBe('teatro-a-barraca')
    expect(venuePageFor(at('R. dos Fanqueiros 2860'))).toBeUndefined()
    expect(venuePageFor(undefined)).toBeUndefined()
  })
})

describe('resumos da agenda', () => {
  const porto = at('Porto', 41.15, -8.61)
  const giro = at('Giro Danças, Lisboa')

  it('só a região de Lisboa, com coordenadas ou página própria', () => {
    expect(inLisbonArea(event('2026-12-28', ['Salsa'], porto))).toBe(false)
    expect(inLisbonArea(event('2026-12-28', ['Salsa']))).toBe(false)
    expect(inLisbonArea(event('2026-12-28', ['Salsa'], at('Sintra', 38.8, -9.38)))).toBe(true)
    expect(inLisbonArea(event('2026-12-28', ['Salsa'], giro))).toBe(true)
  })

  it('conta, ordena os dias e junta os locais; cancelados e outras cidades ficam de fora', () => {
    const facts = listingFacts([
      event('2027-01-02', ['Salsa'], giro), // sábado
      event('2026-12-28', ['Salsa'], giro), // segunda
      event('2026-12-29', ['Salsa'], giro, 'cancelled'),
      event('2026-12-30', ['Salsa'], porto),
    ])
    expect(facts).toEqual({ count: 2, weekdays: [0, 5], venues: [{ name: 'Giro Danças', slug: 'giro-dancas' }] })
    expect(listingFacts([event('2026-12-30', ['Salsa'], porto)])).toBeNull()
  })

  it('por dia da semana, com variações na página do pai', () => {
    const week = weekdayFacts([event('2026-12-28', ['Salsa', 'Salsa Cubana'], giro)])
    expect(week).toHaveLength(1)
    expect(week[0]).toMatchObject({ weekday: 0, genres: [{ slug: 'salsa' }] })
  })
})
