import { useMemo } from 'react'
import { classHint } from '../../domain/classes'
import { useEventsInRange } from '../../features/range/useEventsInRange'
import { useCalendarPreference } from './components/useCalendarPreference'
import { priceRows } from './data/priceRows'
import { DIRECTORY, DUPLICATES as PEOPLE_DUPLICATES, hasNetwork } from './people/peopleData'
import { recurringRows } from './recurring/recurringRows'
import type { LabToolPath } from './registry'
import { DEFAULT_REVIEW_SOURCES } from './review/reviewSources'
import { DUPLICATES as VENUE_DUPLICATES, MISSING, PLACES } from './venues/venueData'

/** Uma contagem no card do índice: `todo` pinta de âmbar quando passa de zero; `to` leva direto à aba. */
export type LabCount = { label: string; value: number | undefined; todo?: boolean; to?: string }

const WITHOUT_NETWORK = DIRECTORY.filter(([handle, entry]) => !hasNetwork(handle, entry)).length

/**
 * O que falta corrigir em cada ferramenta, com as mesmas contas das páginas: pessoas e locais saem dos .json;
 * revisão e preços, dos eventos do período padrão (hoje + 180 dias, a mesma busca das páginas, que fica no cache).
 * A revisão respeita os calendários marcados no Lab.
 */
export function useLabCounts(): Partial<Record<LabToolPath, LabCount[]>> {
  const { query } = useEventsInRange()
  const [sources] = useCalendarPreference(DEFAULT_REVIEW_SOURCES)

  const fromEvents = useMemo(() => {
    if (!query.data) return undefined
    const events = query.data.filter((event) => sources.includes(event.source))
    const recurring = recurringRows(query.data)
    return {
      series: recurring.rows.filter(({ next }) => next.series).length,
      manual: recurring.rows.filter(({ next }) => !next.series).length,
      noPrice: events.filter((event) => !event.price).length,
      noVenue: events.filter((event) => !event.venue).length,
      classesMaybe: events.filter((event) => classHint(event)?.certainty === 'maybe').length,
      untranslated: priceRows(query.data).filter((row) => row.untranslated).length,
    }
  }, [query.data, sources])

  return {
    '/review': [
      { label: 'sem preço', value: fromEvents?.noPrice, todo: true, to: '/review/no-price' },
      { label: 'sem local', value: fromEvents?.noVenue, todo: true, to: '/review/no-venue' },
      { label: 'talvez com aula', value: fromEvents?.classesMaybe, todo: true, to: '/review/classes' },
    ],
    '/lab/recurring': [
      { label: 'com link fixo', value: fromEvents?.series },
      { label: 'sem link fixo', value: fromEvents?.manual, todo: true },
    ],
    '/lab/people': [
      { label: 'pessoas', value: DIRECTORY.length },
      { label: 'sem link', value: WITHOUT_NETWORK, todo: true },
      { label: 'possíveis duplicados', value: PEOPLE_DUPLICATES.length, todo: true },
    ],
    '/lab/venues': [
      { label: 'locais', value: PLACES.length },
      { label: 'possíveis duplicados', value: VENUE_DUPLICATES.length, todo: true },
      { label: 'com endereço no nome', value: MISSING.length, todo: true },
    ],
    '/lab/prices': [{ label: 'sem tradução', value: fromEvents?.untranslated, todo: true }],
  }
}
