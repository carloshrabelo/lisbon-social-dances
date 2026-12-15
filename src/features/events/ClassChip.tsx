import { useMemo } from 'react'
import { Chip } from '../../components/ui/Chip'
import { classHint } from '../../domain/classes'
import type { DanceEvent } from '../../domain/event'
import { useI18n } from '../../i18n/useI18n'
import { isFeatureEnabled } from '../../lib/featureFlags'

/**
 * Flag classes: tag "Aula antes" no card e nos detalhes quando a descrição mostra uma aula ou workshop com horário
 * (ou abrindo a noite). Os casos duvidosos ficam só na revisão (/review/classes). Contorno tracejado âmbar: vem de flag.
 */
export function ClassChip({ event }: { event: DanceEvent }) {
  const { t } = useI18n()
  const hint = useMemo(() => classHint(event), [event])
  if (!isFeatureEnabled('classes') || hint?.certainty !== 'yes') return null
  return (
    <span title={hint.snippet} className="rounded-xl outline-2 outline-offset-2 outline-amber-400 outline-dashed">
      <Chip label={`🎓 ${t.event.classBefore}`} colors="bg-brand/10 text-brand" />
    </span>
  )
}
