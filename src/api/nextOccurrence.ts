import type { DanceEvent } from '../domain/event'
import { nextOccurrence } from '../domain/series'
import { addDays, type IsoDate } from '../lib/dates'
import { eventsFromCache, fetchPublishedCache } from './eventsCache'
import { loadEvents } from './loadEvents'

/** Até onde procurar a próxima edição: o período do cache publicado. */
export const SEARCH_DAYS = 90

/**
 * Próxima edição de uma série que não está na primeira janela da agenda (as mensais). Procura no cache publicado com o
 * site e, sem ele (dev, mock), nos calendários. undefined se não há (a série acabou) ou se nada respondeu.
 */
export async function findNextOccurrence(series: string, today: IsoDate): Promise<DanceEvent | undefined> {
  const to = addDays(today, SEARCH_DAYS)
  try {
    const cache = await fetchPublishedCache()
    return nextOccurrence(cache ? eventsFromCache(cache, today, to) : await loadEvents(today, to), series, today)
  } catch {
    return undefined
  }
}
