import { useMemo } from 'react'
import { Outlet } from 'react-router'
import { DateRangeField } from '../../../features/range/DateRangeField'
import { useEventsInRange } from '../../../features/range/useEventsInRange'
import { Card } from '../../../puniui/components/ui/card'
import { useDrawerParams } from '../components/useDrawerParams'
import { EventDrawer } from '../people/EventDrawer'
import type { RecurringContext } from './recurringContext'
import { recurringRows } from './recurringRows'

/**
 * Eventos recorrentes (/lab/recurring): quais se repetem no período, em duas abas (registry.ts, no Header): os que têm
 * link fixo e os que só repetem o título. O período vale para as duas. Clicar num evento abre os detalhes da próxima
 * edição num drawer (`?e=<id>`). Sem i18n: é ferramenta interna.
 */
export default function RecurringLayout() {
  const { query, ...range } = useEventsInRange()
  const { openedEvent, openEvent, closeEvent } = useDrawerParams('e')
  const rows = useMemo(() => (query.data ? recurringRows(query.data) : undefined), [query.data])
  const context: RecurringContext = { rows, onOpen: openEvent }

  return (
    <div className="mx-auto max-w-5xl space-y-4">
      <Card className="space-y-3">
        <DateRangeField {...range} />
        <p className="text-sm text-muted-foreground">
          {query.isError
            ? `Erro: ${query.error.message}`
            : rows
              ? `${query.data?.length} eventos · ${rows.series.length} com link fixo · ${rows.manual.length} repetidos sem link fixo`
              : 'Carregando eventos…'}
        </p>
        {rows && rows.missing.length > 0 && (
          <p className="text-sm">
            <span className="font-semibold">Sem edição no período:</span> {rows.missing.join(', ')}. O link fixo volta quando a próxima data
            entrar no calendário.
          </p>
        )}
      </Card>
      <Outlet context={context} />
      {openedEvent && (
        <EventDrawer
          key={openedEvent}
          id={openedEvent}
          loaded={query.data?.find((event) => event.id === openedEvent)}
          onClose={closeEvent}
        />
      )}
    </div>
  )
}
