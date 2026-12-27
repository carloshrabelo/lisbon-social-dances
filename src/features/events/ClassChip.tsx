import { Chip } from '../../puniui/components/ui/chip'
import type { DanceEvent } from '../../domain/event'
import { useI18n } from '../../i18n/useI18n'
import { useClassBefore } from './useClassBefore'

/**
 * Flag classes: tag "Aula antes" no card (ao lado do botão do calendário) e nos detalhes quando a
 * descrição mostra uma aula ou workshop com horário (ou abrindo a noite). Os casos duvidosos ficam só na revisão (/review/classes). Contorno tracejado âmbar: vem de flag.
 */
export function ClassChip({ event }: { event: DanceEvent }) {
  const { t } = useI18n()
  const hint = useClassBefore(event)
  if (!hint) return null
  return (
    <span title={hint.snippet} className="rounded-xl outline-2 outline-offset-2 outline-amber-400 outline-dashed">
      <Chip colorClassName="bg-primary/10 text-primary-ink">{`🎓 ${t.event.classBefore}`}</Chip>
    </span>
  )
}
