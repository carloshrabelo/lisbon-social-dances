import { useQuery } from '@tanstack/react-query'
import { useMemo, useState } from 'react'
import { findCurrentEdition } from '../../../api/nextOccurrence'
import { TrackedSegmented } from '../../../components/TrackedSegmented'
import { slugify } from '../../../domain/slug'
import { DateRangeField } from '../../../features/range/DateRangeField'
import { useEventsInRange } from '../../../features/range/useEventsInRange'
import { agendaToday } from '../../../lib/dates'
import { Card } from '../../../puniui/components/ui/card'
import { useDrawerParams } from '../components/useDrawerParams'
import { EventDrawer } from '../people/EventDrawer'
import { RecurringList } from './RecurringList'
import { recurringRows } from './recurringRows'

type Filter = 'all' | 'marked' | 'inferred'

const DESCRIPTIONS: Record<Filter, string> = {
  all: 'O link fixo muda às 05:00 do dia seguinte ao evento, se a próxima edição já estiver marcada; senão, continua na última.',
  marked: 'Os que estão em src/content/recurring-events.json.',
  inferred: 'Reconhecidos pelo calendário: têm repetição no Google Agenda ou o mesmo título em dois dias ou mais.',
}

/**
 * Eventos recorrentes (/lab/recurring): quais se repetem no período, com um filtro entre os marcados por nós
 * (recurring-events.json) e os inferidos do calendário. Clicar num evento abre os detalhes da próxima edição num
 * drawer (`?e=<id>`). Sem i18n: é ferramenta interna.
 */
export default function Recurring() {
  const { query, ...range } = useEventsInRange()
  const [filter, setFilter] = useState<Filter>('all')
  const { openedEvent, openEvent, closeEvent } = useDrawerParams('e')
  const { rows, missing } = useMemo(() => recurringRows(query.data ?? []), [query.data])
  // Os marcados sem edição no período: a que o link fixo deles mostra (a última, se não há próxima).
  const editions = useQuery({
    queryKey: ['current-editions', missing],
    queryFn: () => Promise.all(missing.map((name) => findCurrentEdition(slugify(name), agendaToday()).then((event) => event ?? null))),
    enabled: missing.length > 0 && !!query.data,
    staleTime: Infinity,
  })
  const absent = missing.map((name, index) => ({ name, event: editions.data?.[index] ?? undefined }))
  const marked = rows.filter((row) => row.marked)
  const inferred = rows.filter((row) => !row.marked)
  const count = (value: number) => (query.data ? ` (${value})` : '')

  return (
    <div className="mx-auto max-w-5xl space-y-4">
      <Card className="space-y-3">
        <DateRangeField {...range} />
        <p className="pt-1 text-sm text-muted-foreground">
          {query.isError ? `Erro: ${query.error.message}` : query.data ? `${query.data.length} eventos no período` : 'Carregando eventos…'}
        </p>
        <TrackedSegmented
          trackId="lab.filter"
          soft
          label="Tipo"
          className="[&_[role=radio]]:px-2 sm:[&_[role=radio]]:px-3"
          options={[
            { value: 'all', label: `Todos${count(rows.length + missing.length)}` },
            { value: 'marked', label: `Marcado${count(marked.length + missing.length)}` },
            { value: 'inferred', label: `Inferido${count(inferred.length)}` },
          ]}
          value={filter}
          onChange={setFilter}
        />
        <p className="text-sm text-muted-foreground">{DESCRIPTIONS[filter]}</p>
      </Card>
      {query.data && (
        <RecurringList
          rows={{ all: rows, marked, inferred }[filter]}
          absent={filter === 'inferred' ? [] : absent}
          showKind={filter === 'all'}
          onOpen={openEvent}
        />
      )}
      {openedEvent && (
        <EventDrawer
          key={openedEvent}
          id={openedEvent}
          loaded={[...(query.data ?? []), ...absent.flatMap(({ event }) => event ?? [])].find((event) => event.id === openedEvent)}
          onClose={closeEvent}
        />
      )}
    </div>
  )
}
