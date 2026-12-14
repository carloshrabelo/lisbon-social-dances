import { describe, expect, it } from 'vitest'
import { type DanceEvent } from '../../domain/event'
import { placeLine, weekText } from './weekText'

const event = (id: string, venue?: { name: string; address: string }): DanceEvent =>
  ({
    id,
    title: id,
    allDay: false,
    start: new Date('2026-12-18T19:45:00Z'),
    end: new Date('2026-12-18T23:00:00Z'),
    links: [`https://www.instagram.com/p/${id}`],
    ...(venue ? { venue: { location: '', ...venue } } : {}),
  }) as DanceEvent

describe('weekText', () => {
  it('segue o formato dos posts: cabeçalho, dias bilíngues, 📌 local e 🔗 link', () => {
    const factory = event('A', { name: 'Dance Factory', address: 'R. X 1, 1070-123 Lisboa, Portugal' })
    const iate = event('B', { name: 'Iate Ben', address: 'Av. Y, 2775-123 Carcavelos, Portugal' })
    const text = weekText(
      [
        { day: '2026-12-18', events: [factory] },
        { day: '2026-12-19', events: [iate, event('C')] },
      ],
      (e) => e.links[0] ?? '',
    )
    expect(text).toBe(`This week's parties!
< More parties at https://lisbondance.com/ and https://pasdedeux.pt/ (created by AtéTerça) >


🗓️ *6a Feira/Friday*
💃 A
🕘 19:45 – 23:00
📌 Dance Factory, Lisboa
🔗 https://www.instagram.com/p/A


🗓️ *Sábado/Saturday*
💃 B
🕘 19:45 – 23:00
📌 Iate Ben, Carcavelos
🔗 https://www.instagram.com/p/B

💃 C
🕘 19:45 – 23:00
🔗 https://www.instagram.com/p/C
`)
  })

  it('dia sem evento mostra ---', () => {
    expect(weekText([{ day: '2026-12-20', events: [] }], () => '')).toContain('🗓️ *Domingo/Sunday*\n---\n')
  })

  it('com filtro, os gêneros na primeira linha', () => {
    const first = (genres: string[]) => weekText([], () => '', genres).split('\n')[0]
    expect(first([])).toBe("This week's parties!")
    expect(first(['Latinas'])).toBe("This week's Latinas parties!")
    expect(first(['Salsa', 'Bachata', 'Kizomba'])).toBe("This week's Salsa, Bachata & Kizomba parties!")
  })

  it('local sem código postal, ou com a cidade no nome, fica só com o nome', () => {
    expect(placeLine(event('x', { name: 'Biblioteca Municipal de Palmela', address: '' }))).toBe('Biblioteca Municipal de Palmela')
    expect(placeLine(event('x', { name: 'BreakPoint Ericeira', address: 'Rua 6, 2655-319 Ericeira, Portugal' }))).toBe(
      'BreakPoint Ericeira',
    )
  })
})
