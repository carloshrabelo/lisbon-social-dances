import { Chip } from '../../puniui/components/ui/chip'
import type { DanceEvent } from '../../domain/event'
import { useI18n } from '../../i18n/useI18n'
import { lisbonDate, lisbonMidnight } from '../../lib/dates'
import { formatTime } from './format'
import { useIncludedClass } from './useIncludedClass'

/**
 * Tag "Aula incluída" no card (ao lado do botão do calendário) e nos detalhes quando a descrição mostra uma aula ou
 * workshop com horário (ou abrindo a noite); com a hora da aula quando a linha dela tem uma ("Aula incluída · 20:00").
 * Os casos duvidosos ficam só na revisão (/review/classes).
 */
export function ClassChip({ event }: { event: DanceEvent }) {
  const { t, locale } = useI18n()
  const hint = useIncludedClass(event)
  if (!hint) return null
  // Hora da aula no dia do evento (Lisboa), no formato do idioma.
  const time =
    hint.startMinutes === undefined
      ? undefined
      : formatTime(new Date(lisbonMidnight(lisbonDate(event.start)).getTime() + hint.startMinutes * 60_000), locale)
  return (
    <span title={hint.snippet} data-tour="class">
      <Chip colorClassName="bg-primary/10 text-primary-ink">{`🎓 ${time ? t.event.classIncludedAt(time) : t.event.classIncluded}`}</Chip>
    </span>
  )
}
