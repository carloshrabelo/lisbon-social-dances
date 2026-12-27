import { useMemo, useRef } from 'react'
import { useI18n } from '../../i18n/useI18n'
import type { IsoDate } from '../../lib/dates'
import { calendarTrackTag } from '../../lib/calendarTrackTag'
import { useTrackTags } from '../../lib/useTrackTags'
import { Calendar } from '../../puniui/components/ui/date/calendar'

type Props = {
  value: IsoDate
  today: IsoDate
  onSelect: (day: IsoDate) => void
}

/**
 * Calendário do mês (o Calendar da PuniUI, com um dia): semanas começando na segunda, hoje com contorno e o dia
 * escolhido em roxo. Setas do teclado andam pelos dias e semanas, PageUp/PageDown trocam o mês, e no toque deslizar
 * para os lados também. Os textos vêm do i18n e os cliques (dias, setas, o título e a grade de meses e anos) são rastreados.
 */
export function CalendarPicker({ value, today, onSelect }: Props) {
  const { t, locale } = useI18n()
  const ref = useRef<HTMLDivElement>(null)
  const tag = useMemo(
    () =>
      calendarTrackTag({
        previousMonth: t.dates.previousMonth,
        nextMonth: t.dates.nextMonth,
        previousYear: t.dates.previousYear,
        nextYear: t.dates.nextYear,
        previousYears: t.dates.previousYears,
        nextYears: t.dates.nextYears,
        chooseMonth: t.dates.chooseMonth,
      }),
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
