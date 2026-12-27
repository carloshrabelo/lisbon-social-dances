import { useI18n } from '../../i18n/useI18n'
import { RangeFields as PuniRangeFields } from '../../puniui/components/ui/date/date-field'
import type { useEventsInRange } from './useEventsInRange'

type Range = Pick<ReturnType<typeof useEventsInRange>, 'from' | 'setFrom' | 'to' | 'setTo'>

/** Campos "De" e "Até" do período (Revisão e páginas do Lab): os da PuniUI, com o calendário do app e os textos dele. */
export function RangeFields(range: Range) {
  const { t, locale } = useI18n()
  return (
    <PuniRangeFields
      {...range}
      fromLabel="De"
      toLabel="Até"
      locale={locale}
      previousMonthLabel={t.dates.previousMonth}
      nextMonthLabel={t.dates.nextMonth}
    />
  )
}
