import { BroadcastIcon, CheckCircleIcon, ClockCountdownIcon, XCircleIcon } from '@phosphor-icons/react'
import type { DanceEvent } from '../../domain/event'
import { useI18n } from '../../i18n/useI18n'

/**
 * "Agora": o ícone de transmissão com uma cópia dele por cima que cresce e some (a onda do "ao vivo"). Parado com
 * movimento reduzido.
 */
function LiveIcon({ className }: { className?: string }) {
  return (
    <span aria-hidden="true" className={`relative inline-flex ${className ?? ''}`}>
      <BroadcastIcon className="absolute inset-0 size-full animate-ping opacity-60 motion-reduce:hidden" />
      <BroadcastIcon className="relative size-full" />
    </span>
  )
}

const STATUS = {
  live: { icon: LiveIcon, classes: 'bg-genre-green text-genre-green-fg' },
  ended: { icon: CheckCircleIcon, classes: 'bg-genre-neutral text-genre-neutral-fg' },
  cancelled: { icon: XCircleIcon, classes: 'bg-genre-red text-genre-red-fg' },
  postponed: { icon: ClockCountdownIcon, classes: 'bg-genre-yellow text-genre-yellow-fg' },
} as const

/**
 * Aviso de evento cancelado ou adiado (marcado no título do calendário), ou do momento: acontecendo
 * agora ou já encerrado.
 */
export function EventStatusBadge({
  status,
  className = '',
  small = false,
}: {
  status: NonNullable<DanceEvent['status']> | 'live' | 'ended'
  className?: string
  /** Menor (24px, texto 12px): antes do título do card. */
  small?: boolean
}) {
  const { t } = useI18n()
  const { icon: Icon, classes } = STATUS[status]
  const label = t.event[status]
  return (
    <span
      className={`inline-flex shrink-0 items-center gap-1 font-sans font-bold ${
        small ? 'h-6 rounded-lg px-1.5 text-xs' : 'h-7 rounded-xl px-2 text-[13px]'
      } ${classes} ${className}`}
    >
      <Icon className={small ? 'size-3.5' : 'size-4'} aria-hidden="true" />
      {label}
    </span>
  )
}
