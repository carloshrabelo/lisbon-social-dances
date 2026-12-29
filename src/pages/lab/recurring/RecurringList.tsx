import { LinkSimpleIcon } from '@phosphor-icons/react'
import { Link } from 'react-router'
import { track } from '../../../analytics/track'
import { SEARCH_DAYS } from '../../../api/nextOccurrence'
import { CALENDARS } from '../../../domain/calendarSources'
import { formatDayHeading, formatTimeRange } from '../../../features/events/format'
import { eventPath } from '../../../features/events/useSelectedEvent'
import { addDays, agendaToday, lisbonDate } from '../../../lib/dates'
import { Card } from '../../../puniui/components/ui/card'
import type { RecurringRow } from './recurringRows'

/** Lista de uma aba dos eventos recorrentes; `rows` undefined enquanto carrega. */
export function RecurringList({
  title,
  description,
  rows,
  onOpen,
}: {
  title: string
  description: string
  rows?: RecurringRow[]
  onOpen: (id: string) => void
}) {
  if (!rows) return null
  return (
    <Card as="section" className="space-y-3">
      <div>
        <h2 className="text-lg font-semibold">
          {title} ({rows.length})
        </h2>
        <p className="text-sm text-muted-foreground">{description}</p>
      </div>
      {rows.length === 0 ? (
        <p className="text-sm">Nenhum no período.</p>
      ) : (
        <ul className="divide-y divide-border">
          {rows.map((row) => (
            <Row key={row.key} row={row} onOpen={onOpen} />
          ))}
        </ul>
      )}
    </Card>
  )
}

/** A linha inteira abre os detalhes da próxima edição; o link fixo, por cima dela, abre a página do evento. */
function Row({ row: { next, count, loose, weekdays }, onOpen }: { row: RecurringRow; onOpen: (id: string) => void }) {
  const day = lisbonDate(next.start)
  // O link fixo só acha edições de hoje até SEARCH_DAYS à frente.
  const today = agendaToday()
  const fixed = next.series && day >= today && day <= addDays(today, SEARCH_DAYS) ? eventPath(next.series) : undefined
  return (
    <li className="relative -mx-4 grid gap-x-4 gap-y-1 px-4 py-3 text-sm hover:bg-muted sm:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
      <div className="min-w-0">
        <button
          {...track('lab.event-select', next.slug)}
          type="button"
          aria-haspopup="dialog"
          onClick={() => onOpen(next.id)}
          className="cursor-pointer text-left text-base font-medium break-words outline-none after:absolute after:inset-0 focus-visible:after:outline-2 focus-visible:after:-outline-offset-2 focus-visible:after:outline-primary"
        >
          {next.title}
        </button>
        {fixed && (
          <p>
            <Link
              {...track('lab.event-page', next.series)}
              to={fixed}
              className="relative z-1 inline-flex max-w-full items-center gap-1 text-primary-ink hover:underline"
            >
              <LinkSimpleIcon className="size-4 shrink-0" aria-hidden="true" />
              <span className="min-w-0 break-all">{fixed}</span>
            </Link>
          </p>
        )}
        {next.series && !fixed && <p className="text-muted-foreground">Sem edição nos próximos {SEARCH_DAYS} dias.</p>}
      </div>
      <div className="text-muted-foreground">
        <p className="text-foreground">
          {weekdays.join(', ')} · {count} {count === 1 ? 'edição' : 'edições'}
          {next.series && loose > 0 && ` (${loose} fora da repetição)`}
        </p>
        <p>
          Próxima: {formatDayHeading(day, 'pt-BR')}, {formatTimeRange(next, 'pt-BR')}
        </p>
        <p>{CALENDARS[next.source].label}</p>
      </div>
    </li>
  )
}
