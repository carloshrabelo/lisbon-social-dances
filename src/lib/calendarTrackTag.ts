import type { TrackTag } from './useTrackTags'

/** Os rótulos das setas, do título e dos atalhos de um calendário, como foram passados à PuniUI. */
export type CalendarTrackLabels = {
  previousMonth: string
  nextMonth: string
  previousYear: string
  nextYear: string
  previousYears: string
  nextYears: string
  chooseMonth: string
  presets?: string
  rangeStart?: string
  rangeEnd?: string
  open?: string
}

/**
 * Rastreamento dos botões de um calendário da PuniUI (Calendar, DatePicker, DateRangePicker): dias, setas de mês e de
 * ano, o título que abre a grade de meses e anos, a grade, os atalhos e os botões que abrem o calendário. O mesmo
 * nome em todas as telas; a página vem do `path`.
 */
export function calendarTrackTag(labels: CalendarTrackLabels): TrackTag {
  const byLabel: Record<string, ReturnType<TrackTag>> = {
    [labels.previousMonth]: { id: 'dates.calendar-previous-month' },
    [labels.nextMonth]: { id: 'dates.calendar-next-month' },
    [labels.previousYear]: { id: 'dates.calendar-previous-year' },
    [labels.nextYear]: { id: 'dates.calendar-next-year' },
    [labels.previousYears]: { id: 'dates.calendar-previous-years' },
    [labels.nextYears]: { id: 'dates.calendar-next-years' },
    ...(labels.rangeStart ? { [labels.rangeStart]: { id: 'dates.range-start' } } : {}),
    ...(labels.rangeEnd ? { [labels.rangeEnd]: { id: 'dates.range-end' } } : {}),
    ...(labels.open ? { [labels.open]: { id: 'dates.calendar-open' } } : {}),
  }
  return (element) => {
    if (element.dataset.day) return { id: 'dates.calendar-day', value: element.dataset.day }
    const label = element.getAttribute('aria-label') ?? ''
    if (byLabel[label]) return byLabel[label]
    if (label.endsWith(`, ${labels.chooseMonth}`)) return { id: 'dates.calendar-choose-month' }
    const text = (element.textContent ?? '').replace(/\s+/g, ' ').trim()
    const group = element.closest('[role="group"]')
    if (labels.presets && group?.getAttribute('aria-label') === labels.presets) return { id: 'dates.preset', value: text }
    // A grade de meses e anos: botões com aria-pressed num grupo nomeado pelo título.
    if (group && element.hasAttribute('aria-pressed')) {
      const name = text.split(' ')[0]
      return /^\d{4}$/.test(name) ? { id: 'dates.calendar-year', value: name } : { id: 'dates.calendar-month', value: name }
    }
    return undefined
  }
}
