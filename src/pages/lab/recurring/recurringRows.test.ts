import { describe, expect, it } from 'vitest'
import { toDanceEvent } from '../../../domain/event'
import { KNOWN_SERIES } from '../../../domain/series'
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
  it('acha as séries do Google Agenda e os títulos repetidos à mão (sem link fixo)', () => {
    const { rows } = recurringRows([
      event('Forró da Liberdade', '2027-01-10', 'a'),
      event('Forró da Liberdade', '2027-01-03', 'a'),
      event('Noite Nova', '2027-01-03'),
      event('Noite Nova', '2027-01-08'),
      event('Festa única', '2027-01-03'),
      event('Mensal', '2027-01-20', 'b'),
    ])
    expect(rows.map(({ key, count, marked, next }) => [key, count, marked, !!next.series])).toEqual([
      ['forro-da-liberdade', 2, false, true],
      ['noite-nova', 2, false, false],
      ['mensal', 1, false, true],
    ])
    expect(rows[0].next.slug).toContain('2027-01-03')
    expect(rows[0].weekdays).toEqual(['dom.'])
    expect(rows[1].weekdays).toEqual(['sex.', 'dom.'])
  })

  it('conta as edições avulsas de uma série; ignora "Sem título" e o mesmo título duas vezes no dia', () => {
    const { rows } = recurringRows([
      event('Festa', '2027-01-03'),
      event('Festa', '2027-01-10', 'a'),
      event('Sem título', '2027-01-03'),
      event('Sem título', '2027-01-04'),
      { ...event('Dupla', '2027-01-03'), id: '1' },
      { ...event('Dupla', '2027-01-03'), id: '2' },
    ])
    expect(rows).toHaveLength(1)
    expect(rows[0]).toMatchObject({ count: 2, loose: 1 })
    expect(rows[0].next.slug).toContain('2027-01-10')
  })

  it('diferencia os marcados no recurring-events.json', () => {
    const { rows } = recurringRows([event('UDance Social Set', '2027-01-03')])
    expect(rows).toMatchObject([{ key: 'udance-social-set', marked: true }])
  })

  it('avisa das séries conhecidas sem edição no período', () => {
    expect(recurringRows([event('DanSunday (c\\ Workshops)', '2027-01-03')]).missing).not.toContain('DanSunday')
    expect(recurringRows([]).missing).toEqual(KNOWN_SERIES.map(({ name }) => name))
  })
})
