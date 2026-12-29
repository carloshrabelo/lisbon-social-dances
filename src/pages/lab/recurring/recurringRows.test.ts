import { describe, expect, it } from 'vitest'
import { toDanceEvent } from '../../../domain/event'
import { recurringRows } from './recurringRows'

const event = (title: string, day: string, recurringEventId?: string) =>
  toDanceEvent({
    id: `${title}-${day}`,
    summary: `Forró • ${title} • Grátis`,
    start: { dateTime: `${day}T18:00:00Z` },
    end: { dateTime: `${day}T21:00:00Z` },
    htmlLink: '',
    ...(recurringEventId ? { recurringEventId } : {}),
  } as Parameters<typeof toDanceEvent>[0])

describe('recurringRows', () => {
  it('separa as séries do Google Agenda dos títulos repetidos à mão', () => {
    const { series, manual } = recurringRows([
      event('Forró da Liberdade', '2027-01-10', 'a'),
      event('Forró da Liberdade', '2027-01-03', 'a'),
      event('Jam session', '2027-01-03'),
      event('Jam session', '2027-01-08'),
      event('Festa única', '2027-01-03'),
      event('Mensal', '2027-01-20', 'b'),
    ])
    expect(series.map(({ key, count }) => [key, count])).toEqual([
      ['forro-da-liberdade', 2],
      ['mensal', 1],
    ])
    expect(series[0].next.slug).toContain('2027-01-03')
    expect(series[0].weekdays).toEqual(['dom.'])
    expect(manual.map(({ key, weekdays }) => [key, weekdays])).toEqual([['jam-session', ['sex.', 'dom.']]])
  })

  it('conta as edições avulsas de uma série; ignora "Sem título" e o mesmo título duas vezes no dia', () => {
    const { series, manual } = recurringRows([
      event('Festa', '2027-01-03'),
      event('Festa', '2027-01-10', 'a'),
      event('Sem título', '2027-01-03'),
      event('Sem título', '2027-01-04'),
      { ...event('Dupla', '2027-01-03'), id: '1' },
      { ...event('Dupla', '2027-01-03'), id: '2' },
    ])
    expect(series).toHaveLength(1)
    expect(series[0]).toMatchObject({ count: 2, loose: 1 })
    expect(series[0].next.slug).toContain('2027-01-10')
    expect(manual).toEqual([])
  })

  it('avisa das séries conhecidas sem edição no período', () => {
    expect(recurringRows([event('DanSunday (c\\ Workshops)', '2027-01-03')]).missing).toEqual(['UDance Social Set'])
  })
})
