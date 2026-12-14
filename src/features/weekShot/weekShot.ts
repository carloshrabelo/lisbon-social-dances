import { type DanceEvent } from '../../domain/event'
import { type GenreFilterValue, matchesGenres } from '../../domain/genreFilter'
import { addDays, type IsoDate, lisbonDate } from '../../lib/dates'

/** Dias da imagem da semana: o dia em foco e os 6 seguintes (quinta → quarta). */
export const WEEK_DAYS = 7

export type WeekDay = { day: IsoDate; events: DanceEvent[] }

/**
 * Eventos da semana para a imagem: os que começam de `start` até 6 dias depois, com o filtro de gêneros da agenda
 * (o mesmo da lista), em ordem de início e agrupados por dia. Dias sem evento ficam de fora. Com `count` 1, só o dia
 * (a imagem do dia).
 */
export function weekDays(
  events: readonly DanceEvent[],
  selected: readonly GenreFilterValue[],
  start: IsoDate,
  count: number = WEEK_DAYS,
): WeekDay[] {
  const end = addDays(start, count)
  const days = new Map<IsoDate, DanceEvent[]>()
  const seen = new Set<string>()
  for (const event of events.toSorted((a, b) => a.start.getTime() - b.start.getTime())) {
    const day = lisbonDate(event.start)
    if (day < start || day >= end || seen.has(event.id) || !matchesGenres(event.genres, selected)) continue
    seen.add(event.id)
    days.set(day, [...(days.get(day) ?? []), event])
  }
  return [...days].map(([day, list]) => ({ day, events: list }))
}

/** Todos os dias de `start` a `start + count - 1`, com os eventos de `days` (vazio nos dias sem evento). */
export function fillDays(days: readonly WeekDay[], start: IsoDate, count: number = WEEK_DAYS): WeekDay[] {
  const byDay = new Map(days.map(({ day, events }) => [day, events]))
  return Array.from({ length: count }, (_, index) => {
    const day = addDays(start, index)
    return { day, events: byDay.get(day) ?? [] }
  })
}
