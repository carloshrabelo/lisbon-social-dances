import { describe, expect, it } from 'vitest'
import { type DanceEvent } from '../../domain/event'
import { weekDays } from './weekShot'

const event = (id: string, start: string, genres: DanceEvent['genres'] = ['Salsa']): DanceEvent =>
  ({ id, start: new Date(start), end: new Date(start), genres, title: id }) as DanceEvent

describe('weekDays', () => {
  const events = [
    event('antes', '2026-12-16T21:00:00Z'),
    event('qui-tarde', '2026-12-17T21:00:00Z'),
    event('qui-cedo', '2026-12-17T19:00:00Z', ['Kizomba']),
    event('qua', '2026-12-23T22:30:00Z'),
    event('qui-seguinte', '2026-12-24T21:00:00Z'),
  ]

  it('de hoje até 6 dias depois, por dia e em ordem de início', () => {
    expect(weekDays(events, [], '2026-12-17').map(({ day, events: list }) => [day, list.map((e) => e.id)])).toEqual([
      ['2026-12-17', ['qui-cedo', 'qui-tarde']],
      ['2026-12-23', ['qua']],
    ])
  })

  it('mantém o filtro de gêneros da agenda', () => {
    expect(weekDays(events, ['Kizomba'], '2026-12-17').flatMap((d) => d.events.map((e) => e.id))).toEqual(['qui-cedo'])
    // O filtro de um conjunto pega os gêneros dele.
    expect(weekDays(events, ['Afro'], '2026-12-17').flatMap((d) => d.events.map((e) => e.id))).toEqual(['qui-cedo'])
  })
})
