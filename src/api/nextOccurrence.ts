import type { DanceEvent } from '../domain/event'
import { currentEdition } from '../domain/series'
import { addDays, type IsoDate } from '../lib/dates'
import { editionsFromCache, fetchPublishedCache } from './eventsCache'
import { loadEvents } from './loadEvents'

/** Até onde procurar a próxima edição: o período do cache publicado. */
export const SEARCH_DAYS = 90
/** Sem o cache publicado (dev, mock): até onde procurar a última edição. */
const PAST_DAYS = 30

/**
 * A edição que o link fixo de uma série mostra, quando não está na primeira janela da agenda: a próxima (as mensais) ou,
 * sem nenhuma marcada, a última que houve. Procura no cache publicado com o site e, sem ele (dev, mock), nos
 * calendários. undefined se não há nenhuma ou se nada respondeu.
 */
export async function findCurrentEdition(series: string, today: IsoDate): Promise<DanceEvent | undefined> {
  try {
    const cache = await fetchPublishedCache()
    const events = cache ? editionsFromCache(cache) : await loadEvents(addDays(today, -PAST_DAYS), addDays(today, SEARCH_DAYS))
    return currentEdition(events, series, today)
  } catch {
    return undefined
  }
}
