import type { DanceEvent } from '../../../domain/event'
import { isGenericTitle, KNOWN_SERIES } from '../../../domain/series'
import { slugify } from '../../../domain/slug'
import { lisbonDate } from '../../../lib/dates'

export type RecurringRow = {
  key: string
  /** A primeira edição do período. */
  next: DanceEvent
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
 * Eventos que se repetem, juntos pela série ou pelo título, como o link fixo (domain/series.ts):
 * - `series`: têm repetição no Google Agenda, mesmo com uma só edição no período, ou são séries conhecidas
 *   (KNOWN_SERIES): têm link fixo;
 * - `manual`: o mesmo título em 2 dias ou mais, mas criados um a um: sem link fixo.
 * - `missing`: nomes das séries conhecidas sem edição no período.
 * As listas vão da mais frequente para a menos frequente.
 */
export function recurringRows(events: readonly DanceEvent[]): {
  series: RecurringRow[]
  manual: RecurringRow[]
  missing: string[]
} {
  const groups = new Map<string, DanceEvent[]>()
  for (const event of events) {
    const key = event.series ?? slugify(event.title)
    if (isGenericTitle(key)) continue
    const group = groups.get(key)
    if (group) group.push(event)
    else groups.set(key, [event])
  }

  const series: RecurringRow[] = []
  const manual: RecurringRow[] = []
  for (const [key, group] of groups) {
    const sorted = group.toSorted((a, b) => a.start.getTime() - b.start.getTime())
    const inSeries = sorted.filter((event) => event.series)
    const row = {
      key,
      // O link fixo mostra a próxima edição da série, não uma avulsa com o mesmo título.
      next: inSeries[0] ?? sorted[0],
      count: sorted.length,
      loose: sorted.length - inSeries.length,
      weekdays: [...new Set(sorted.map(weekdayIndex))].sort((a, b) => a - b).map(weekdayName),
    }
    if (inSeries.length > 0) series.push(row)
    else if (new Set(sorted.map((event) => lisbonDate(event.start))).size > 1) manual.push(row)
  }

  const byCount = (a: RecurringRow, b: RecurringRow) => b.count - a.count || a.key.localeCompare(b.key)
  const missing = KNOWN_SERIES.map(({ name }) => name).filter((name) => !groups.has(slugify(name)))
  return { series: series.sort(byCount), manual: manual.sort(byCount), missing }
}
