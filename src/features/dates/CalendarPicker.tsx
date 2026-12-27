import { useCallback, useRef } from 'react'
import { useI18n } from '../../i18n/useI18n'
import type { IsoDate } from '../../lib/dates'
import { type TrackTag, useTrackTags } from '../../lib/useTrackTags'
import { Calendar } from '../../puniui/components/ui/date/calendar'

type Props = {
  value: IsoDate
  today: IsoDate
  onSelect: (day: IsoDate) => void
}

/**
 * Calendário do mês (o Calendar da PuniUI, com um dia): semanas começando na segunda, hoje com contorno e o dia
 * escolhido em roxo. Setas do teclado andam pelos dias e semanas, PageUp/PageDown trocam o mês, e no toque deslizar
 * para os lados também. Os textos vêm do i18n e os cliques (dia, mês anterior e próximo) são rastreados.
 */
export function CalendarPicker({ value, today, onSelect }: Props) {
  const { t, locale } = useI18n()
  const ref = useRef<HTMLDivElement>(null)
  const tag = useCallback<TrackTag>(
    (element) => {
      if (element.dataset.day) return { id: 'dates.calendar-day', value: element.dataset.day }
      const label = element.getAttribute('aria-label')
      if (label === t.dates.previousMonth) return { id: 'dates.calendar-previous-month' }
      if (label === t.dates.nextMonth) return { id: 'dates.calendar-next-month' }
      return undefined
    },
    [t],
  )
  useTrackTags(ref, 'button', tag)
  return (
    <div ref={ref}>
      <Calendar
        selected={[value]}
        onSelect={(dates) => dates[0] && onSelect(dates[0])}
        today={today}
        locale={locale}
        firstWeekday={1}
        previousMonthLabel={t.dates.previousMonth}
        nextMonthLabel={t.dates.nextMonth}
        previousYearLabel={t.dates.previousYear}
        nextYearLabel={t.dates.nextYear}
        previousYearsLabel={t.dates.previousYears}
        nextYearsLabel={t.dates.nextYears}
        chooseMonthLabel={t.dates.chooseMonth}
      />
    </div>
  )
}
