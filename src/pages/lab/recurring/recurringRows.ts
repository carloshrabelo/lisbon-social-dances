import type { DanceEvent } from '../../../domain/event'
import { isGenericTitle, isMarkedRecurring, KNOWN_SERIES } from '../../../domain/series'
import { slugify } from '../../../domain/slug'
import { lisbonDate } from '../../../lib/dates'

export type RecurringRow = {
  key: string
  /** A primeira edição do período. */
  next: DanceEvent
  /** Marcado por nós no recurring-events.json; senão, inferido do calendário. */
  marked: boolean
  /** Quantas edições há no período. */
  count: number
  /** Edições criadas à mão, fora da repetição do Google Agenda. */
  loose: number
  /** Dias da semana em que acontece, de segunda a domingo ("dom.", "sex."). */
  weekdays: string[]
}

const WEEKDAY = new Intl.DateTimeFormat('pt-BR', { weekday: 'short', timeZone: 'UTC' })
/** 0 = segunda … 6 = domingo. */
const weekdayIndex = (event: DanceEvent) => (new Date(`${lisbonDate(event.start)}T00:00:00Z`).getUTCDay() + 6) % 7
// 2024-01-01 foi uma segunda-feira.
const weekdayName = (index: number) => WEEKDAY.format(new Date(Date.UTC(2024, 0, 1 + index)))

/**
 * Eventos que se repetem, juntos pela série ou pelo título, como o link fixo (domain/series.ts), do mais frequente para o
 * menos frequente: os marcados, os que têm repetição no Google Agenda (mesmo com uma só edição no período) e os que têm
 * o mesmo título em 2 dias ou mais (sem link fixo: `next.series` fica vazio). `missing`: nomes dos marcados sem edição
 * no período.
 */
export function recurringRows(events: readonly DanceEvent[]): { rows: RecurringRow[]; missing: string[] } {
  const groups = new Map<string, DanceEvent[]>()
  for (const event of events) {
    const key = event.series ?? slugify(event.title)
    if (isGenericTitle(key)) continue
    const group = groups.get(key)
    if (group) group.push(event)
    else groups.set(key, [event])
  }

  const rows: RecurringRow[] = []
  for (const [key, group] of groups) {
    const sorted = group.toSorted((a, b) => a.start.getTime() - b.start.getTime())
    const inSeries = sorted.filter((event) => event.series)
    const days = new Set(sorted.map((event) => lisbonDate(event.start)))
    if (inSeries.length === 0 && days.size < 2) continue
    // O link fixo mostra a próxima edição da série, não uma avulsa com o mesmo título.
    const next = inSeries[0] ?? sorted[0]
    rows.push({
      key,
      next,
      marked: isMarkedRecurring(next.title),
      count: sorted.length,
      loose: sorted.length - inSeries.length,
      weekdays: [...new Set(sorted.map(weekdayIndex))].sort((a, b) => a - b).map(weekdayName),
    })
  }

  rows.sort((a, b) => b.count - a.count || a.key.localeCompare(b.key))
  const missing = KNOWN_SERIES.map(({ name }) => name).filter((name) => !groups.has(slugify(name)))
  return { rows, missing }
}
