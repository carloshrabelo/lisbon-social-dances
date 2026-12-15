import { useMemo, useState } from 'react'
import { Card } from '../../../components/ui/Card'
import { type ClassCertainty, classHint, type ClassHint } from '../../../domain/classes'
import type { DanceEvent } from '../../../domain/event'
import { formatDayHeading, formatTimeRange } from '../../../features/events/format'
import { RangeFields } from '../../../features/range/RangeFields'
import { useEventsInRange } from '../../../features/range/useEventsInRange'
import { Loading, TableSkeleton } from '../../../features/review/ReviewParts'
import { lisbonDate } from '../../../lib/dates'
import { EventDetailsAside, InfoLine } from '../components/EventDetailsAside'
import { useReviewSources } from './reviewSources'

type Row = { event: DanceEvent; summary: string; hint: ClassHint }

const CERTAINTY: Record<ClassCertainty, { label: string; className: string }> = {
  yes: { label: 'Tem aula', className: 'bg-brand/10 text-brand' },
  maybe: { label: 'Talvez', className: 'bg-amber-400/20 text-amber-700 dark:text-amber-300' },
}

/**
 * Aba "Aulas" da revisão (/review/classes): eventos do período com aula ou workshop na descrição (src/domain/classes.ts).
 * "Tem aula" vira a tag "Aula antes" no card (flag classes); "Talvez" só cita aula ou workshop, sem horário, e pede
 * uma olhada: corrigir a descrição no calendário ou o detector.
 */
export default function Classes() {
  const { query, ...range } = useEventsInRange()
  const sources = useReviewSources()
  const events = useMemo(() => (query.data ?? []).filter((event) => sources.includes(event.source)), [query.data, sources])
  const [show, setShow] = useState<'all' | ClassCertainty>('all')

  const rows = useMemo<Row[]>(
    () =>
      events.flatMap((event) => {
        const hint = classHint(event)
        return hint ? [{ event, summary: [event.rawTag, event.title].filter(Boolean).join(' • '), hint }] : []
      }),
    [events],
  )
  const sure = rows.filter((row) => row.hint.certainty === 'yes').length
  const visible = show === 'all' ? rows : rows.filter((row) => row.hint.certainty === show)
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const selected = rows.find((row) => row.event.id === selectedId)

  return (
    <div className="flex items-start gap-6">
      <section className="min-w-0 flex-1 space-y-4">
        <Card className="space-y-3">
          <h2 className="text-lg font-semibold">Eventos com aula ou workshop</h2>
          <RangeFields {...range} />
          <p className="text-sm text-fg-muted" aria-live="polite">
            {query.isLoading ? (
              <Loading />
            ) : query.isPending ? (
              'Escolha um período válido.'
            ) : query.isError ? (
              `Erro: ${query.error.message}`
            ) : (
              `${events.length} eventos · ${sure} com aula · ${rows.length - sure} talvez`
            )}
          </p>
          <fieldset className="flex flex-wrap gap-4 text-sm">
            <legend className="sr-only">Mostrar</legend>
            {(
              [
                ['all', 'Todos'],
                ['yes', 'Tem aula'],
                ['maybe', 'Talvez'],
              ] as const
            ).map(([value, label]) => (
              <label key={value} className="flex items-center gap-2">
                <input type="radio" name="classes-show" checked={show === value} onChange={() => setShow(value)} className="size-4" />
                {label}
              </label>
            ))}
          </fieldset>
        </Card>

        {query.isLoading && <TableSkeleton columns={['Quando', 'Título no calendário', 'Aula na descrição']} />}
        {visible.length > 0 && (
          <Card className="overflow-x-auto p-0">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-border text-fg-muted">
                <tr>
                  <th scope="col" className="px-4 py-2 font-medium">
                    Quando
                  </th>
                  <th scope="col" className="px-4 py-2 font-medium">
                    Título no calendário
                  </th>
                  <th scope="col" className="px-4 py-2 font-medium">
                    Aula na descrição
                  </th>
                </tr>
              </thead>
              <tbody>
                {visible.map(({ event, summary, hint }) => {
                  const isSelected = event.id === selectedId
                  const certainty = CERTAINTY[hint.certainty]
                  return (
                    <tr
                      key={event.id}
                      className={`relative border-b border-border align-top last:border-0 ${isSelected ? 'bg-brand/10' : 'hover:bg-surface-muted'}`}
                    >
                      <td className="px-4 py-2 whitespace-nowrap tabular-nums">
                        {formatDayHeading(lisbonDate(event.start), 'pt-BR')}
                        <span className="block text-fg-muted">{formatTimeRange(event, 'pt-BR')}</span>
                      </td>
                      <td className="px-4 py-2 break-words">
                        {/* A linha inteira abre os detalhes (o botão se estica sobre ela). */}
                        <button
                          type="button"
                          aria-pressed={isSelected}
                          onClick={() => setSelectedId(isSelected ? null : event.id)}
                          className="cursor-pointer text-left font-medium outline-none after:absolute after:inset-0 focus-visible:after:outline-2 focus-visible:after:-outline-offset-2 focus-visible:after:outline-brand"
                        >
                          {summary}
                        </button>
                      </td>
                      <td className="px-4 py-2 break-words text-fg-muted">
                        <span className={`mr-2 inline-block rounded-md px-1.5 py-0.5 text-xs font-bold ${certainty.className}`}>
                          {certainty.label}
                        </span>
                        {hint.snippet}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </Card>
        )}
      </section>
      <EventDetailsAside
        event={selected?.event}
        summary={selected?.summary ?? ''}
        extra={selected && <InfoLine label={CERTAINTY[selected.hint.certainty].label}>{selected.hint.snippet}</InfoLine>}
        onClose={() => setSelectedId(null)}
      />
    </div>
  )
}
