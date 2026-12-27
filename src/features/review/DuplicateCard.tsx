import { ArrowSquareOutIcon } from '@phosphor-icons/react'
import { Card } from '../../puniui/components/ui/card'
import { CALENDARS } from '../../domain/calendarSources'
import type { DanceEvent } from '../../domain/event'
import { when } from './review'
import { track } from '../../analytics/track'

/** Eventos com o mesmo nome no mesmo dia: horário, calendário e local de cada um, com o link do Google Agenda. */
export function DuplicateCard({ events }: { events: readonly DanceEvent[] }) {
  return (
    <Card className="space-y-2">
      <div className="flex flex-wrap items-center gap-2">
        <span className="rounded bg-muted px-1.5 text-xs text-muted-foreground">repetido</span>
        <h3 className="font-semibold">{events[0].title}</h3>
      </div>
      <p className="text-sm text-muted-foreground">Mesmo nome no mesmo dia. Confira no Google Agenda e apague o que estiver errado.</p>
      <ul className="space-y-1 text-sm">
        {events.map((event) => (
          <li key={event.id} className="flex flex-wrap items-center gap-x-2">
            <a
              {...track('review.duplicate-open', event.slug)}
              href={event.calendarUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 font-medium text-primary-ink tabular-nums hover:underline"
            >
              {when(event)}
              <ArrowSquareOutIcon className="size-3" aria-hidden="true" />
            </a>
            <span className="text-muted-foreground">
              {[CALENDARS[event.source].label, event.rawTag, event.venue?.name].filter(Boolean).join(' · ')}
            </span>
          </li>
        ))}
      </ul>
    </Card>
  )
}
