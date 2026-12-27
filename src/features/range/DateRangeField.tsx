import { useI18n } from '../../i18n/useI18n'
import { addDays, todayIso } from '../../lib/dates'
import { DatePicker, type DatePreset } from '../../puniui/components/ui/date/date-picker'
import type { useEventsInRange } from './useEventsInRange'

type Range = Pick<ReturnType<typeof useEventsInRange>, 'from' | 'setFrom' | 'to' | 'setTo'>

/** Os próximos N dias a partir de hoje: atalho do período. */
const nextDays = (count: number, label: string): DatePreset => ({
  label,
  value: () => {
    const today = todayIso()
    return [today, addDays(today, count)]
  },
})

/** Período da Revisão e das páginas do Lab: um campo só, com o calendário de intervalo da PuniUI. */
export function DateRangeField({ from, setFrom, to, setTo }: Range) {
  const { t, locale } = useI18n()
  return (
    <DatePicker
      label="Período"
      selectionMode="range"
      value={[from, to]}
      onChange={(_, dates) => {
        if (dates.length !== 2) return
        setFrom(dates[0])
        setTo(dates[1])
      }}
      trigger="button"
      monthsCount={2}
      locale={locale}
      firstWeekday={1}
      presets={[nextDays(7, 'Próximos 7 dias'), nextDays(30, 'Próximos 30 dias'), nextDays(90, 'Próximos 90 dias')]}
      presetsLabel="Atalhos"
      endPlaceholder="Fim"
      rangeEndMessage="Escolha o último dia"
      calendarButtonLabel="Escolher período"
      previousMonthLabel={t.dates.previousMonth}
      nextMonthLabel={t.dates.nextMonth}
      previousYearLabel={t.dates.previousYear}
      nextYearLabel={t.dates.nextYear}
      previousYearsLabel={t.dates.previousYears}
      nextYearsLabel={t.dates.nextYears}
      className="max-w-sm"
    />
  )
}
