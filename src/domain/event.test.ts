import { describe, expect, it } from 'vitest'
import type { GCalEvent } from './gcal'
import mock from '../mocks/events.json'
import { extractLinks, toDanceEvent } from './event'
import { visibleGenres } from './genres'

const items = mock.items as GCalEvent[]
const events = items.map(toDanceEvent)

describe('toDanceEvent com o mock', () => {
  it('converte os 37 eventos', () => {
    expect(events).toHaveLength(37)
  })

  it('gêneros de cada summary', () => {
    const result = items.map((item, i) => `${item.summary} → ${events[i].genres.join(', ') || '(nenhum)'}`)
    expect([...new Set(result)].sort()).toMatchSnapshot()
  })

  it('todo location do calendário no mock tem coordenadas', () => {
    const withoutCoords = events.filter((e) => e.venue && !e.venue.fromDescription && e.venue.lat === undefined).map((e) => e.venue?.name)
    expect(withoutCoords).toEqual([])
  })

  it('local da descrição no mock: só o 📍 do TIPDI', () => {
    expect(events.filter((e) => e.venue?.fromDescription).map((e) => [e.title, e.venue?.location])).toEqual([
      ['Festival TIPDI Duo', 'Lisboa Ginásio Clube'],
    ])
  })

  it('início antes do fim', () => {
    for (const event of events) expect(event.start.getTime()).toBeLessThan(event.end.getTime())
  })
})

describe('toDanceEvent', () => {
  const base: GCalEvent = {
    id: '1',
    status: 'confirmed',
    htmlLink: 'https://calendar.google.com/event?eid=1',
    summary: 'Kizomba • Festa Mirage • Pago',
    start: { dateTime: '2026-07-03T22:00:00+01:00' },
    end: { dateTime: '2026-07-04T04:00:00+01:00' },
    location: 'Mirage Lounge, R. Heróis de Chaimite 31, 2675-376 Odivelas, Portugal',
  }

  it('evento com hora', () => {
    const event = toDanceEvent(base)
    expect(event).toMatchObject({
      title: 'Festa Mirage',
      genres: ['Kizomba'],
      price: 'Pago',
      allDay: false,
      calendarUrl: base.htmlLink,
      venue: { name: 'Mirage Lounge', address: 'R. Heróis de Chaimite 31, 2675-376 Odivelas, Portugal' },
    })
    expect(event.start.toISOString()).toBe('2026-07-03T21:00:00.000Z')
    expect(event.venue?.lat).toBeTypeOf('number')
  })

  it('evento de dia inteiro usa a meia-noite de Lisboa', () => {
    const event = toDanceEvent({ ...base, start: { date: '2026-07-30' }, end: { date: '2026-08-03' } })
    expect(event.allDay).toBe(true)
    expect(event.start.toISOString()).toBe('2026-07-29T23:00:00.000Z')
    expect(event.end.toISOString()).toBe('2026-08-02T23:00:00.000Z')
  })

  it('gênero citado na descrição entra junto com os da tag', () => {
    const event = toDanceEvent({
      ...base,
      summary: 'Bachata & Kizomba • Timbre Lisboa • 10€',
      description: '🎧 Sala Bachata : DJ Ornelas<br>(70% Bachata / 30% Salsa)',
    })
    expect(event.genres).toEqual(['Salsa', 'Bachata', 'Kizomba'])
  })

  it('"Latinas" com Salsa e Bachata na descrição: exibe Latinas e, depois, Salsa e Bachata', () => {
    const event = toDanceEvent({ ...base, summary: 'Latinas • Dance Night', description: 'Salsa, Bachata e mais' })
    expect(event.genres).toEqual(['Salsa', 'Bachata', 'Latinas']) // filtros usam todos
    expect(visibleGenres(event.genres)).toEqual(['Latinas', 'Salsa', 'Bachata'])
  })

  it('"Latinas" com só Salsa na descrição: Latinas e Salsa', () => {
    const event = toDanceEvent({ ...base, summary: 'Latinas • Dance Night', description: 'Pista de salsa' })
    expect(visibleGenres(event.genres)).toEqual(['Latinas', 'Salsa'])
  })

  it('"Afro-Latinas" vale inteira, mesmo com conteúdo só latino (Latin Dance Night, 26/12/2026)', () => {
    const event = toDanceEvent({
      ...base,
      summary: 'Afro-Latinas • Latin Dance Night • 3€ ou 5€',
      description: '20:00–21:00 — Salsa Workshop\n21:00–01:00 — Latin Party with DJ Tanya Kuzmenko',
    })
    expect(event.genres).toEqual(['Salsa', 'Latinas', 'Afro'])
    expect(visibleGenres(event.genres)).toEqual(['Latinas', 'Salsa', 'Afro'])
  })

  it('"Afro-Latinas" com Kizomba na descrição: cada conjunto com o estilo citado', () => {
    const event = toDanceEvent({ ...base, summary: 'Afro-Latinas • Festa', description: 'Kizomba e salsa' })
    expect(visibleGenres(event.genres)).toEqual(['Latinas', 'Salsa', 'Afro', 'Kizomba'])
    expect(event.genres).toEqual(['Salsa', 'Latinas', 'Kizomba', 'Afro'])
  })

  it('"Afro-Latinas" sem nada que confirme: mantém Latinas e Afro', () => {
    const event = toDanceEvent({ ...base, summary: 'Afro-Latinas • Festa', description: 'Entrada 5€' })
    expect(visibleGenres(event.genres)).toEqual(['Latinas', 'Afro'])
  })

  it('"Afro-Latinas" com o estilo colado no nome da festa: "Salsaviva" vira Salsa; Afro fica', () => {
    // Evento de 12/12/2026: a descrição só tem os DJs e um link, sem "salsa" solto.
    const event = toDanceEvent({
      ...base,
      summary: 'Afro-Latinas • Salsaviva Festa_ • 5€',
      description: 'Mais info:\n\nDj\nNuno Melo\nJosé Tavares\nLuís Monteiro\n\nhttps://www.facebook.com/share/1D1iAEtYVh/',
    })
    expect(event.genres).toEqual(['Salsa', 'Latinas', 'Afro'])
    expect(visibleGenres(event.genres)).toEqual(['Latinas', 'Salsa', 'Afro'])
  })

  it('"Afro" com Kizomba na descrição: Afro e Kizomba', () => {
    const event = toDanceEvent({ ...base, summary: 'Pista Africana • Noite', description: 'Kizomba até de manhã' })
    expect(visibleGenres(event.genres)).toEqual(['Afro', 'Kizomba'])
  })

  it('"Latinas" com Merengue na descrição: Latinas e Merengue', () => {
    const event = toDanceEvent({ ...base, summary: 'Latinas • Noite Dominicana', description: 'Merengue a noite toda' })
    expect(visibleGenres(event.genres)).toEqual(['Latinas', 'Merengue'])
  })

  it('"Latinas" com Salsa Cubana: Latinas e Salsa Cubana (no lugar de Salsa)', () => {
    const event = toDanceEvent({ ...base, summary: 'Latinas • Noite', description: 'Cuban salsa a noite toda' })
    expect(visibleGenres(event.genres)).toEqual(['Latinas', 'Salsa Cubana'])
  })

  it('Salsa Cubana com "salsa" na descrição: exibe só Salsa Cubana', () => {
    const event = toDanceEvent({ ...base, summary: 'Salsa Cubana • Noite', description: 'Venha dançar salsa' })
    expect(visibleGenres(event.genres)).toEqual(['Salsa Cubana'])
  })

  it('"Latinas" sem Salsa nem Bachata informadas: exibe Latinas', () => {
    const event = toDanceEvent({ ...base, summary: 'Latinas • Dance Night', description: 'Noite latina' })
    expect(visibleGenres(event.genres)).toEqual(['Latinas'])
  })

  it('siglas na descrição não contam ("afro house" não vira Kizomba)', () => {
    const event = toDanceEvent({ ...base, summary: 'Forró • Baile', description: 'DJ de afro house no intervalo' })
    expect(event.genres).toEqual(['Forró'])
  })

  it('local desconhecido fica sem coordenadas', () => {
    const event = toDanceEvent({ ...base, location: 'Lugar Novo, Rua X, Lisboa' })
    expect(event.venue).toEqual({ location: 'Lugar Novo, Rua X, Lisboa', name: 'Lugar Novo', address: 'Rua X, Lisboa' })
  })

  it('sem location, usa a linha do 📍 da descrição e marca a origem', () => {
    const { location: _, ...withoutLocation } = base
    const event = toDanceEvent({ ...withoutLocation, description: 'Festival\n📍Lugar Novo\nVisite: x' })
    expect(event.venue).toEqual({ location: 'Lugar Novo', name: 'Lugar Novo', address: '', fromDescription: true })
  })

  it('o local do calendário vem antes do 📍 e não é marcado', () => {
    const event = toDanceEvent({ ...base, location: 'Lugar Novo, Rua X, Lisboa', description: '📍Outro Lugar' })
    expect(event.venue?.location).toBe('Lugar Novo, Rua X, Lisboa')
    expect(event.venue?.fromDescription).toBeUndefined()
  })

  it('sem location, sem venue', () => {
    const { location: _, ...withoutLocation } = base
    expect(toDanceEvent(withoutLocation).venue).toBeUndefined()
  })
})

describe('extractLinks', () => {
  it('extrai, decodifica &amp; e remove duplicados e pontuação final', () => {
    const html = 'Info: https://linktr.ee/x. Bilhetes https://a.com/?a=1&amp;b=2 e https://linktr.ee/x'
    expect(extractLinks(html)).toEqual(['https://linktr.ee/x', 'https://a.com/?a=1&b=2'])
  })

  it('sem descrição', () => {
    expect(extractLinks(undefined)).toEqual([])
  })
})
