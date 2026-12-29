import { Chip } from '../../puniui/components/ui/chip'
import type { DanceEvent } from '../../domain/event'
import { useI18n } from '../../i18n/useI18n'
import { useIncludedClass } from './useIncludedClass'

/**
 * Tag "Aula incluída" no card (ao lado do botão do calendário) e nos detalhes quando a descrição mostra uma aula ou
 * workshop com horário (ou abrindo a noite). Os casos duvidosos ficam só na revisão (/review/classes).
 */
export function ClassChip({ event }: { event: DanceEvent }) {
  const { t } = useI18n()
  const hint = useIncludedClass(event)
  if (!hint) return null
  return (
    <span title={hint.snippet}>
      <Chip colorClassName="bg-primary/10 text-primary-ink">{`🎓 ${t.event.classIncluded}`}</Chip>
    </span>
  )
}
