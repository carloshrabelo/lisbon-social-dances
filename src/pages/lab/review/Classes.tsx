import { useMemo, useState } from 'react'
import { Card } from '../../../puniui/components/ui/card'
import { type ClassCertainty, classHint, type ClassHint } from '../../../domain/classes'
import type { DanceEvent } from '../../../domain/event'
import { formatDayHeading, formatTimeRange } from '../../../features/events/format'
import { DateRangeField } from '../../../features/range/DateRangeField'
import { useEventsInRange } from '../../../features/range/useEventsInRange'
import { Loading, TableSkeleton } from '../../../features/review/ReviewParts'
import { lisbonDate } from '../../../lib/dates'
import { EventDetailsAside, InfoLine } from '../components/EventDetailsAside'
import { ToggleGroup } from '../../../puniui/components/ui/toggle-group'
import { useReviewSources } from './reviewSources'
import { track } from '../../../analytics/track'
import { TrackArea } from '../../../components/TrackArea'
import { byLabel } from '../../../lib/trackLabels'

type Row = { event: DanceEvent; summary: string; hint: ClassHint }

const CLASS_OPTIONS = [
  { value: 'yes', label: 'Tem aula' },
  { value: 'maybe', label: 'Talvez' },
] satisfies { value: ClassCertainty; label: string }[]

const CERTAINTY: Record<ClassCertainty, { label: string; className: string }> = {
  yes: { label: 'Tem aula', className: 'bg-primary/10 text-primary-ink' },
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
  // Como na aba Local: vários ao mesmo tempo; os dois marcados = Todos.
  const [kinds, setKinds] = useState<ClassCertainty[]>(['yes', 'maybe'])

  const rows = useMemo<Row[]>(
    () =>
      events.flatMap((event) => {
        const hint = classHint(event)
        return hint ? [{ event, summary: [event.rawTag, event.title].filter(Boolean).join(' • '), hint }] : []
      }),
    [events],
  )
  const sure = rows.filter((row) => row.hint.certainty === 'yes').length
  const visible = rows.filter((row) => kinds.includes(row.hint.certainty))
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const selected = rows.find((row) => row.event.id === selectedId)

  return (
    <div className="flex items-start gap-6">
      <section className="min-w-0 flex-1 space-y-4">
        <Card className="space-y-3">
          <h2 className="text-lg font-semibold">Eventos com aula ou workshop</h2>
          <DateRangeField {...range} />
          <p className="text-sm text-muted-foreground" aria-live="polite">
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
          <TrackArea id="lab.filter" selector="button" value={byLabel(CLASS_OPTIONS, { Todos: 'all' })}>
            <ToggleGroup
              label="Mostrar"
              hideLabel
              className="w-max max-w-full"
              options={CLASS_OPTIONS}
              selected={kinds}
              onChange={setKinds}
              allLabel="Todos"
              // Duas opções: desligar a única ligada liga a outra (alternam, como um toggle).
              animated
            />
          </TrackArea>
        </Card>

        {query.isLoading && <TableSkeleton columns={['Quando', 'Título no calendário', 'Aula na descrição']} />}
        {visible.length > 0 && (
          <Card className="overflow-x-auto p-0">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-border text-muted-foreground">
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
                      className={`relative border-b border-border align-top last:border-0 ${isSelected ? 'bg-primary/10' : 'hover:bg-muted'}`}
                    >
                      <td className="px-4 py-2 whitespace-nowrap tabular-nums">
                        {formatDayHeading(lisbonDate(event.start), 'pt-BR')}
                        <span className="block text-muted-foreground">{formatTimeRange(event, 'pt-BR')}</span>
                      </td>
                      <td className="px-4 py-2 break-words">
                        {/* A linha inteira abre os detalhes (o botão se estica sobre ela). */}
                        <button
                          {...track('lab.event-select', event.slug)}
                          type="button"
                          aria-pressed={isSelected}
                          onClick={() => setSelectedId(isSelected ? null : event.id)}
                          className="cursor-pointer text-left font-medium outline-none after:absolute after:inset-0 focus-visible:after:outline-2 focus-visible:after:-outline-offset-2 focus-visible:after:outline-primary"
                        >
                          {summary}
                        </button>
                      </td>
                      <td className="px-4 py-2 break-words text-muted-foreground">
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
