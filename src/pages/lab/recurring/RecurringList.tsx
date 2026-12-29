import { LinkSimpleIcon } from '@phosphor-icons/react'
import { Link } from 'react-router'
import { track } from '../../../analytics/track'
import { SEARCH_DAYS } from '../../../api/nextOccurrence'
import { CALENDARS } from '../../../domain/calendarSources'
import type { DanceEvent } from '../../../domain/event'
import { formatDayHeading, formatTimeRange } from '../../../features/events/format'
import { eventPath } from '../../../features/events/useSelectedEvent'
import { addDays, agendaToday, lisbonDate } from '../../../lib/dates'
import { Card } from '../../../puniui/components/ui/card'
import { Chip } from '../../../puniui/components/ui/chip'
import type { RecurringRow } from './recurringRows'

type AbsentRow = { name: string; event?: DanceEvent }

/** Lista dos eventos recorrentes; `showKind` põe em cada um a etiqueta de marcado ou inferido. */
export function RecurringList({
  rows,
  absent,
  showKind,
  onOpen,
}: {
  rows: RecurringRow[]
  /** Os marcados sem edição no período, no fim da lista, com a edição que o link fixo mostra. */
  absent: AbsentRow[]
  showKind: boolean
  onOpen: (id: string) => void
}) {
  return (
    <Card as="section" aria-label="Eventos recorrentes" className="py-1">
      {rows.length + absent.length === 0 ? (
        <p className="py-3 text-sm">Nenhum no período.</p>
      ) : (
        <ul className="divide-y divide-border">
          {rows.map((row) => (
            <Row key={row.key} row={row} showKind={showKind} onOpen={onOpen} />
          ))}
          {absent.map((row) => (
            <Absent key={row.name} row={row} showKind={showKind} onOpen={onOpen} />
          ))}
        </ul>
      )}
    </Card>
  )
}

function Kind({ marked }: { marked: boolean }) {
  return (
    <p className="py-1">
      <Chip colorClassName={marked ? 'bg-primary/10 text-primary-ink' : 'bg-muted text-muted-foreground'}>
        {marked ? 'Marcado como recorrente' : 'Inferido'}
      </Chip>
    </p>
  )
}

/** A linha inteira abre os detalhes da próxima edição; o link fixo, por cima dela, abre a página do evento. */
function Row({
  row: { next, marked, count, loose, weekdays },
  showKind,
  onOpen,
}: {
  row: RecurringRow
  showKind: boolean
  onOpen: (id: string) => void
}) {
  const day = lisbonDate(next.start)
  // O link fixo só acha edições de hoje até SEARCH_DAYS à frente.
  const today = agendaToday()
  const fixed = next.series && day >= today && day <= addDays(today, SEARCH_DAYS) ? eventPath(next.series) : undefined
  return (
    <li className={ROW}>
      <div className="min-w-0">
        <OpenButton event={next} onOpen={onOpen} />
        {showKind && <Kind marked={marked} />}
        {fixed && <FixedLink path={fixed} />}
        {!next.series && <p className="text-muted-foreground">Sem link fixo: falta incluir no recurring-events.json.</p>}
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

/** Marcado sem edição no período: a última que houve (ou a próxima, quando ela cai depois do período). */
function Absent({ row: { name, event }, showKind, onOpen }: { row: AbsentRow; showKind: boolean; onOpen: (id: string) => void }) {
  const day = event && lisbonDate(event.start)
  return (
    <li className={ROW}>
      <div className="min-w-0">
        {event ? <OpenButton event={event} onOpen={onOpen} /> : <h2 className="text-base font-medium">{name}</h2>}
        {showKind && <Kind marked />}
        {event?.series && <FixedLink path={eventPath(event.series)} />}
      </div>
      <div className="text-muted-foreground">
        <p className="text-foreground">Sem edição no período</p>
        {event && day && (
          <>
            <p>
              {day < agendaToday() ? 'Última' : 'Próxima'}: {formatDayHeading(day, 'pt-BR')}, {formatTimeRange(event, 'pt-BR')}
            </p>
            <p>{CALENDARS[event.source].label}</p>
          </>
        )}
      </div>
    </li>
  )
}

const ROW = 'relative -mx-4 grid gap-x-4 gap-y-1 px-4 py-3 text-sm hover:bg-muted sm:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]'

function OpenButton({ event, onOpen }: { event: DanceEvent; onOpen: (id: string) => void }) {
  return (
    <button
      {...track('lab.event-select', event.slug)}
      type="button"
      aria-haspopup="dialog"
      onClick={() => onOpen(event.id)}
      className="cursor-pointer text-left text-base font-medium break-words outline-none after:absolute after:inset-0 focus-visible:after:outline-2 focus-visible:after:-outline-offset-2 focus-visible:after:outline-primary"
    >
      {event.title}
    </button>
  )
}

function FixedLink({ path }: { path: string }) {
  return (
    <p>
      <Link
        {...track('lab.event-page', path)}
        to={path}
        className="relative z-1 inline-flex max-w-full items-center gap-1 text-primary-ink hover:underline"
      >
        <LinkSimpleIcon className="size-4 shrink-0" aria-hidden="true" />
        <span className="min-w-0 break-all">{path}</span>
      </Link>
    </p>
  )
}
