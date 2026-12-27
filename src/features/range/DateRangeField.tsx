import { useMemo, useRef } from 'react'
import { CLICKABLE } from '../../lib/trackLabels'
import { useI18n } from '../../i18n/useI18n'
import { calendarTrackTag } from '../../lib/calendarTrackTag'
import { useTrackTags } from '../../lib/useTrackTags'
import { addDays, todayIso } from '../../lib/dates'
import type { DatePreset } from '../../puniui/components/ui/date/date-picker'
import { DateRangePicker } from '../../puniui/components/ui/date/date-range-picker'
import type { useEventsInRange } from './useEventsInRange'

type Range = Pick<ReturnType<typeof useEventsInRange>, 'from' | 'setFrom' | 'to' | 'setTo'>

const PRESETS_LABEL = 'Atalhos'
const START_LABEL = 'Escolher o primeiro dia'
const END_LABEL = 'Escolher o último dia'

/** Os próximos N dias a partir de hoje: atalho do período. */
const nextDays = (count: number, label: string): DatePreset => ({
  label,
  value: () => {
    const today = todayIso()
    return [today, addDays(today, count)]
  },
})

/** Período da Revisão e das páginas do Lab: início e fim em dois campos, com um calendário de intervalo de dois meses. */
export function DateRangeField({ from, setFrom, to, setTo }: Range) {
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
        // O DateRangePicker não recebe o nome do título do mês: fica o padrão da PuniUI.
        chooseMonth: 'Choose the month and year',
        presets: PRESETS_LABEL,
        rangeStart: START_LABEL,
        rangeEnd: END_LABEL,
      }),
    [t],
  )
  useTrackTags(ref, CLICKABLE, tag)
  return (
    <div ref={ref} className="contents">
      <DateRangePicker
        startLabel="De"
        endLabel="Até"
        value={[from, to]}
        onChange={(dates) => {
          if (dates.length !== 2) return
          setFrom(dates[0])
          setTo(dates[1])
        }}
        locale={locale}
        firstWeekday={1}
        presets={[nextDays(7, 'Próximos 7 dias'), nextDays(30, 'Próximos 30 dias'), nextDays(90, 'Próximos 90 dias')]}
        presetsLabel={PRESETS_LABEL}
        rangeEndMessage="Escolha o último dia"
        startCalendarLabel={START_LABEL}
        endCalendarLabel={END_LABEL}
        invalidDateMessage="Digite uma data válida."
        rangeOrderMessage="O último dia vem depois do primeiro."
        previousMonthLabel={t.dates.previousMonth}
        nextMonthLabel={t.dates.nextMonth}
        previousYearLabel={t.dates.previousYear}
        nextYearLabel={t.dates.nextYear}
        previousYearsLabel={t.dates.previousYears}
        nextYearsLabel={t.dates.nextYears}
      />
    </div>
  )
}
