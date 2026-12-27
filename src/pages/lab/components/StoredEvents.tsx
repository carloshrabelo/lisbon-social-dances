import { CaretRightIcon } from '@phosphor-icons/react'
import { useQuery } from '@tanstack/react-query'
import type { ReactNode } from 'react'
import { loadEvents } from '../../../api/loadEvents'
import type { DanceEvent } from '../../../domain/event'
import type { EventRef } from '../../../domain/eventLists'
import { formatDayHeading, formatTimeRange } from '../../../features/events/format'
import { Loading } from '../../../features/review/ReviewParts'
import { addDays, lisbonDate, todayIso } from '../../../lib/dates'
import { EventDrawer } from '../people/EventDrawer'
import { track } from '../../../analytics/track'

/** Período dos eventos com dia: o mesmo dos scripts diários (30 dias atrás a 90 à frente). */
const DAYS_BEFORE = 30
const DAYS_AFTER = 90

/**
 * Todos os eventos de uma pessoa ou local, com a contagem, numa lista que abre e fecha (fechada no começo):
 * os gravados pelos scripts (arquivo dela, [id, nome]) mais os do período carregado que ainda não estão lá
 * (`pick`). Do mais novo para o mais antigo; os do período têm dia e local. Clicar abre os detalhes num
 * segundo drawer (os antigos, buscados pelo id).
 */
export function StoredEvents({
  storedKey,
  loadStored,
  pick,
  note,
  opened,
  onOpen,
  onCloseEvent,
}: {
  /** Chave da query do arquivo gravado (muda por pessoa ou local). */
  storedKey: readonly string[]
  loadStored: () => Promise<EventRef[]>
  /** Os eventos do período que são desta pessoa ou local. */
  pick: (events: readonly DanceEvent[]) => DanceEvent[]
  note: ReactNode
  opened?: string
  onOpen: (id: string) => void
  onCloseEvent: () => void
}) {
  const today = todayIso()
  const [from, to] = [addDays(today, -DAYS_BEFORE), addDays(today, DAYS_AFTER)]
  const query = useQuery({
    queryKey: ['test-events', from, to],
    queryFn: ({ signal }) => loadEvents(from, to, signal),
    staleTime: Infinity,
  })
  const storedQuery = useQuery({ queryKey: storedKey, queryFn: loadStored, staleTime: Infinity })
  // Sem useMemo: pick é uma função nova a cada render, e a conta é pequena.
  const loaded = new Map((query.data ?? []).map((event) => [event.id, event]))
  const found = query.data ? pick(query.data) : []
  const stored = storedQuery.data ?? []
  const titles = new Map(stored)
  const events = [...new Set([...stored.map(([id]) => id), ...found.map((event) => event.id)])]
    .map((id) => ({ id, title: loaded.get(id)?.title ?? titles.get(id) ?? '', event: loaded.get(id) }))
    .reverse()
  const pending = query.isPending || storedQuery.isPending
  return (
    <section className="space-y-1.5">
      <details className="group">
        <summary
          {...track('lab.stored-events')}
          className="flex min-h-11 cursor-pointer list-none items-center gap-2 text-xs font-bold tracking-wide text-muted-foreground uppercase [&::-webkit-details-marker]:hidden"
        >
          <CaretRightIcon
            weight="bold"
            className="size-3.5 transition group-open:rotate-90 motion-reduce:transition-none"
            aria-hidden="true"
          />
          Eventos
          {!pending && (
            <span className="rounded-full bg-primary/15 px-2 py-0.5 text-primary-ink tabular-nums normal-case">{events.length}</span>
          )}
        </summary>
        <p className="mb-2 text-xs text-muted-foreground">
          {note} Com dia, os de {DAYS_BEFORE} dias atrás a {DAYS_AFTER} à frente.
        </p>
        {pending && <Loading />}
        {query.isError && <p className="text-sm text-muted-foreground">Erro ao carregar os eventos recentes: {query.error.message}</p>}
        {events.length === 0 && !pending ? (
          <p className="text-sm text-muted-foreground">Nenhum evento.</p>
        ) : (
          <ul className="divide-y divide-border">
            {events.map(({ id, title, event }) => (
              <li key={id}>
                <button
                  {...track('lab.stored-event')}
                  type="button"
                  onClick={() => onOpen(id)}
                  aria-haspopup="dialog"
                  className="flex w-full cursor-pointer flex-col py-2 text-left hover:bg-muted"
                >
                  {event && (
                    <span className="text-xs text-muted-foreground tabular-nums">
                      {formatDayHeading(lisbonDate(event.start), 'pt-BR')} · {formatTimeRange(event, 'pt-BR')}
                    </span>
                  )}
                  <span className="font-medium text-primary-ink">{title}</span>
                  {event?.venue && <span className="text-xs text-muted-foreground">{event.venue.name}</span>}
                </button>
              </li>
            ))}
          </ul>
        )}
      </details>
      {opened && <EventDrawer key={opened} id={opened} loaded={query.data?.find((event) => event.id === opened)} onClose={onCloseEvent} />}
    </section>
  )
}
