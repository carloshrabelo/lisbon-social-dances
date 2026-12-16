import { useInfiniteQuery } from '@tanstack/react-query'
import { useMemo } from 'react'
import { eventsInfiniteQueryOptions, flattenEvents } from '../../api/queries'
import type { DanceEvent } from '../../domain/event'
import type { IsoDate } from '../../lib/dates'

/** Quantos eventos do feed (o que já foi carregado) passam pelo filtro. */
export function useFeedCount(startDate: IsoDate, matches: (event: DanceEvent) => boolean): number {
  const { data } = useInfiniteQuery(eventsInfiniteQueryOptions(startDate))
  return useMemo(() => flattenEvents(data?.pages ?? []).filter(matches).length, [data, matches])
}
