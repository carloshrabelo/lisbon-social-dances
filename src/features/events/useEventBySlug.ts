import { useInfiniteQuery } from '@tanstack/react-query'
import { useCallback, useMemo } from 'react'
import type { IsoDate } from '../../lib/dates'
import { eventsInfiniteQueryOptions, flattenEvents } from '../../api/queries'
import type { DanceEvent } from '../../domain/event'
import { currentEdition, pageSlugOf } from '../../domain/series'

/** Evento pelo slug (o do dia ou o fixo de uma série, que dá a próxima edição ou, sem ela, a última) ou pelo id, a partir do cache do feed. undefined enquanto carrega; null se não existe (ou sem chave). */
export function useEventBySlug(startDate: IsoDate, slug: string | null, by: 'slug' | 'id' = 'slug'): DanceEvent | null | undefined {
  const { data, isPending } = useInfiniteQuery(eventsInfiniteQueryOptions(startDate))
  return useMemo(() => {
    if (!slug) return null
    if (isPending) return undefined
    const events = flattenEvents(data?.pages ?? [])
    return events.find((event) => event[by] === slug) ?? (by === 'slug' ? currentEdition(events, slug) : undefined) ?? null
  }, [data, isPending, slug, by])
}

/** Slug do dia → slug do link do evento (o fixo, na próxima edição de uma série), a partir do cache do feed. */
export function usePageSlug(startDate: IsoDate): (slug: string) => string {
  const { data } = useInfiniteQuery(eventsInfiniteQueryOptions(startDate))
  return useCallback(
    (slug) => {
      const event = flattenEvents(data?.pages ?? []).find((item) => item.slug === slug)
      return event ? pageSlugOf(event) : slug
    },
    [data],
  )
}
