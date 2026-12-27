import { XIcon } from '@phosphor-icons/react'
import { type ReactNode, useEffect, useId } from 'react'
import { Link } from 'react-router'
import { IconButton } from '../../../puniui/components/ui/button'
import { Card } from '../../../puniui/components/ui/card'
import type { DanceEvent } from '../../../domain/event'
import { EventDetails } from '../../../features/events/EventDetails'
import { eventPath } from '../../../features/events/useSelectedEvent'
import { track } from '../../../analytics/track'

/** Linha "rótulo: valor" no topo do painel (ex.: "Valor na descrição: 5€"). */
export function InfoLine({ label, children }: { label: string; children: ReactNode }) {
  return (
    <p>
      <span className="text-muted-foreground">{label}: </span>
      {children}
    </p>
  )
}

/**
 * Detalhes do evento escolhido numa tabela do /lab: coluna lateral fixa a partir de `lg` (com um aviso
 * quando nada está escolhido) e painel por cima da tela abaixo disso. `extra`: linhas próprias da página.
 */
export function EventDetailsAside({
  event,
  summary,
  extra,
  onClose,
}: {
  event?: DanceEvent
  summary: string
  extra?: ReactNode
  onClose: () => void
}) {
  const headingId = useId()

  useEffect(() => {
    if (!event) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [event, onClose])

  if (!event) {
    return (
      <aside className="sticky top-4 hidden w-[26rem] shrink-0 lg:block">
        <Card className="text-center text-sm text-muted-foreground">Escolha um evento na tabela para ver os detalhes.</Card>
      </aside>
    )
  }

  return (
    <aside
      aria-labelledby={headingId}
      className="fixed inset-0 z-30 overflow-y-auto bg-background p-4 lg:sticky lg:top-4 lg:z-auto lg:max-h-[calc(100dvh-2rem)] lg:w-[26rem] lg:shrink-0 lg:rounded-xl lg:p-0"
    >
      <Card className="space-y-4">
        <div className="flex items-start gap-2">
          <div className="min-w-0 flex-1 space-y-1 text-sm">
            <p className="text-muted-foreground">Título no calendário</p>
            <p className="font-medium break-words">{summary}</p>
            {extra}
            <p>
              <Link
                {...track('lab.event-page', event.slug)}
                to={eventPath(event.slug)}
                className="font-medium text-primary-ink hover:underline"
              >
                Abrir no app
              </Link>
              {' · '}
              <a
                {...track('lab.event-google', event.slug)}
                href={event.calendarUrl}
                target="_blank"
                rel="noreferrer"
                className="font-medium text-primary-ink hover:underline"
              >
                Google Agenda
              </a>
            </p>
          </div>
          <IconButton
            {...track('lab.details-close')}
            label="Fechar detalhes"
            icon={<XIcon className="size-5" aria-hidden="true" />}
            onClick={onClose}
          />
        </div>
        <hr className="border-border" />
        <EventDetails key={event.id} event={event} headingId={headingId} />
      </Card>
    </aside>
  )
}
