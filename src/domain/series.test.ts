import { describe, expect, it } from 'vitest'
import { agendaToday } from '../lib/dates'
import { toDanceEvent } from './event'
import { slugDate, slugify } from './slug'
import {
  canonicalSlugOf,
  currentEdition,
  isGenericTitle,
  KNOWN_SERIES,
  nextOccurrence,
  pageSlugOf,
  seriesSlug,
  withPageSlugs,
} from './series'

const raw = (day: string) =>
  ({
    id: `f-${day}`,
    start: { dateTime: `${day}T16:00:00Z` },
    end: { dateTime: `${day}T21:00:00Z` },
    htmlLink: '',
  }) as Parameters<typeof toDanceEvent>[0]

const forro = (day: string, recurringEventId: string | undefined = 'serie') =>
  toDanceEvent({
    ...raw(day),
    summary: 'Forró • Forró da Liberdade • Grátis',
    ...(recurringEventId ? { recurringEventId } : {}),
  })

const sundays = [forro('2027-01-03'), forro('2027-01-10'), forro('2027-01-17')]
const linked = (now: string) =>
  withPageSlugs(sundays, agendaToday(new Date(now)))
    .filter((event) => event.pageSlug)
    .map((event) => event.slug.slice(0, 10))

describe('link fixo das séries', () => {
  it('o slug vem do título, só em eventos de uma série do calendário', () => {
    expect(sundays[0].series).toBe('forro-da-liberdade')
    expect(seriesSlug('Forró da Liberdade', undefined)).toBeUndefined()
    expect(seriesSlug('Sem título', 'x')).toBeUndefined()
    expect(seriesSlug('2027-01-03 Festa', 'x')).toBeUndefined()
  })

  it('série conhecida (DanSunday): nome curto e link fixo, mesmo criada um evento de cada vez', () => {
    const titles = ['DanSunday (c\\\\ Workshops)', 'Dansunday Social', 'Dan Sunday']
    for (const title of titles) {
      const event = toDanceEvent({ ...raw('2027-01-03'), summary: `Afro-Latinas • ${title} • 6€ ou 8€` })
      expect(event).toMatchObject({ title: 'DanSunday', series: 'dansunday' })
      expect(event.slug).toContain('2027-01-03-dan')
    }
    expect(seriesSlug('Festa DanSundays', undefined)).toBeUndefined()
  })

  it('série conhecida com edições especiais (UDance Social Set): mesmo link, título inteiro', () => {
    const special = toDanceEvent({ ...raw('2027-01-03'), summary: 'SBK • UDance Social Set • Carnaval Edition • 9€' })
    expect(special).toMatchObject({ title: 'UDance Social Set • Carnaval Edition', series: 'udance-social-set' })
    expect(seriesSlug('Udance Social na Bica', undefined)).toBeUndefined()
  })

  it('recurring-events.json: só campos conhecidos e nomes que servem de link, sem repetir', () => {
    const slugs = KNOWN_SERIES.flatMap(({ name, otherNames = [] }) => [name, ...otherNames]).map((name) => slugify(name))
    for (const slug of slugs) expect(isGenericTitle(slug) || slugDate(slug), slug).toBeFalsy()
    expect(new Set(slugs).size).toBe(slugs.length)
    const fields = new Set(KNOWN_SERIES.flatMap((series) => Object.keys(series)))
    expect([...fields].filter((field) => !['name', 'otherNames', 'onlyName'].includes(field))).toEqual([])
  })

  it('a edição do dia vale até as 05:00 da manhã seguinte', () => {
    expect(linked('2027-01-02T12:00:00Z')).toEqual(['2027-01-03'])
    expect(linked('2027-01-03T23:30:00Z')).toEqual(['2027-01-03'])
    expect(linked('2027-01-04T04:59:00Z')).toEqual(['2027-01-03'])
    expect(linked('2027-01-04T05:00:00Z')).toEqual(['2027-01-10'])
  })

  it('só a próxima edição usa o link fixo; as futuras apontam o canonical para ele', () => {
    const events = withPageSlugs(sundays, '2027-01-04')
    expect(events.map(pageSlugOf)).toEqual([sundays[0].slug, 'forro-da-liberdade', sundays[2].slug])
    expect(events.map((event) => canonicalSlugOf(event, '2027-01-04'))).toEqual([
      sundays[0].slug,
      'forro-da-liberdade',
      'forro-da-liberdade',
    ])
    expect(nextOccurrence(sundays, 'forro-da-liberdade', '2027-01-04')).toBe(sundays[1])
    expect(nextOccurrence(sundays, 'forro-da-liberdade', '2027-02-01')).toBeUndefined()
  })

  it('sem próxima marcada, o link continua na última edição', () => {
    expect(currentEdition(sundays, 'forro-da-liberdade', '2027-01-04')).toBe(sundays[1])
    expect(currentEdition(sundays, 'forro-da-liberdade', '2027-02-01')).toBe(sundays[2])
    expect(currentEdition(sundays, 'outra', '2027-02-01')).toBeUndefined()
  })
})
