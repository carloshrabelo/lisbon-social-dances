import { describe, expect, it } from 'vitest'
import { type DanceEvent } from '../../domain/event'
import { fillDays, organizerInstagram, shortAddress, shotPrice, venueLine, weekDays } from './weekShot'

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

  it('fillDays completa os dias sem evento', () => {
    expect(fillDays(weekDays(events, [], '2026-12-17'), '2026-12-17').map(({ day, events: list }) => [day, list.length])).toEqual([
      ['2026-12-17', 2],
      ['2026-12-18', 0],
      ['2026-12-19', 0],
      ['2026-12-20', 0],
      ['2026-12-21', 0],
      ['2026-12-22', 0],
      ['2026-12-23', 1],
    ])
  })
})

describe('shortAddress', () => {
  it('sem país e sem código postal', () => {
    expect(shortAddress('R. da Voz do Operário 13, 1100-621 Lisboa, Portugal')).toBe('R. da Voz do Operário 13, Lisboa')
    expect(shortAddress('Largo Júlio Castilho 3, 1600-483 Lisboa')).toBe('Largo Júlio Castilho 3, Lisboa')
    expect(shortAddress('')).toBe('')
  })
})

describe('venueLine', () => {
  it('nome e endereço curto, sem repetir o nome', () => {
    expect(venueLine({ name: 'A Voz do Operário', address: 'R. da Voz do Operário 13, 1100-621 Lisboa, Portugal' })).toBe(
      'A Voz do Operário · R. da Voz do Operário 13, Lisboa',
    )
    expect(venueLine({ name: 'R. Flores do Lima 8', address: 'R. Flores do Lima 8, 1700-196 Lisboa' })).toBe('R. Flores do Lima 8 · Lisboa')
    expect(venueLine({ name: 'Split Sky Club', address: '' })).toBe('Split Sky Club')
  })
})

describe('organizerInstagram', () => {
  it('o organizador da descrição e, sem ele, o link do Instagram', () => {
    expect(organizerInstagram({ description: 'Festa!\nMais info: \n@dalebachata.pt\n@dalesalsa.pt', links: [] })).toBe('dalebachata.pt')
    expect(organizerInstagram({ description: 'Sem perfil', links: ['https://www.instagram.com/udance.pt/'] })).toBe('udance.pt')
    expect(organizerInstagram({ description: undefined, links: ['https://www.instagram.com/p/ABC123/'] })).toBeUndefined()
  })
})

describe('shotPrice', () => {
  it('valor com asterisco; pago e gratuito sem, no idioma', () => {
    expect(shotPrice('7€ ou 10€', 'pt-BR')).toBe('7€ ou 10€*')
    expect(shotPrice('Pago', 'pt-BR')).toBe('Pago')
    expect(shotPrice('Free', 'pt-BR')).toBe('Gratuito')
    expect(shotPrice('Gratuito', 'en-US')).toBe('Free')
  })
})
