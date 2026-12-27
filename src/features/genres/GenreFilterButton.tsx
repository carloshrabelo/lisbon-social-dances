import { FunnelIcon } from '@phosphor-icons/react'
import { TOOL, TOOL_ACTIVE, TOOL_IDLE } from '../../components/ui/buttonStyles'
import { useI18n } from '../../i18n/useI18n'
import { track } from '../../analytics/track'

type Props = {
  open: boolean
  onToggle: () => void
  /** id do painel de filtros que o botão abre/fecha. */
  controls: string
  /** Quantos gêneros estão marcados (aparece como contador). */
  activeCount: number
}

/** Abre e fecha a seção de filtros. Mostra quantos gêneros estão ativos. */
export function GenreFilterButton({ open, onToggle, controls, activeCount }: Props) {
  const { t } = useI18n()
  const label = t.filters.button(activeCount)

  return (
    <button
      {...track('filters.open')}
      type="button"
      aria-expanded={open}
      aria-controls={controls}
      aria-label={label}
      title={label}
      onClick={onToggle}
      className={`relative inline-flex size-14 shrink-0 cursor-pointer items-center justify-center focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${TOOL} ${
        open ? TOOL_ACTIVE : TOOL_IDLE
      }`}
    >
      <FunnelIcon className="size-6" aria-hidden="true" />
      {activeCount > 0 && (
        <span
          aria-hidden="true"
          className="absolute -top-1 -right-1 inline-flex size-5 items-center justify-center rounded-full bg-badge text-xs font-semibold text-badge-foreground tabular-nums"
        >
          {activeCount}
        </span>
      )}
    </button>
  )
}
