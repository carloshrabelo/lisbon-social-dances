import { lazy, Suspense, useMemo } from 'react'
import type { FeedFilter } from '../filters/useEventFilter'
import { type IsoDate, lisbonDate } from '../../lib/dates'
import { formatDayHeading, formatTimeRange } from '../events/format'
import { useDayEvents } from '../events/useDayEvents'
import { useEventFocus } from '../events/eventFocusStore'
import { useEventBySlug } from '../events/useEventBySlug'
import { useGeocodedEvents } from '../location/useGeocodedEvents'
import { useI18n } from '../../i18n/useI18n'

// Leaflet só é baixado a partir de `md`, quando o mapa aparece.
const EventsMap = lazy(() => import('./EventsMap'))

type Props = {
  startDate: IsoDate
  /** Dia ativo do feed: o mapa mostra os eventos dele. */
  day: IsoDate
  /** Filtro da agenda (o mesmo da lista). */
  filter: FeedFilter
  /** Liga o filtro "fora de Lisboa" (botão do mapa). */
  onShowOutside: () => void
  onOpenEvent: (slug: string) => void
  /** Altura do painel (padrão: coluna inteira). */
  className?: string
}

/** Coluna do mapa (`md+`): pinos dos eventos do dia ativo, com o filtro de gêneros aplicado. */
export function MapPanel({ startDate, day, filter, onShowOutside, onOpenEvent, className = 'h-full' }: Props) {
  const { t, locale } = useI18n()
  const { events, isPending } = useDayEvents(startDate, day, filter.matches)
  const { events: hiddenOutside } = useDayEvents(startDate, day, filter.hiddenOutside)
  // O evento aberto aparece no mapa mesmo se for de outro dia ou estiver fora do filtro.
  const selectedSlug = useEventFocus((state) => state.selectedSlug)
  const selected = useEventBySlug(startDate, selectedSlug)
  const withSelected = useMemo(
    () => (selected && !events.some((event) => event.id === selected.id) ? [...events, selected] : events),
    [events, selected],
  )
  // Locais fora do venues.json: coordenadas buscadas na hora (Photon), guardadas no aparelho.
  const { events: mapEvents, pending: locating } = useGeocodedEvents(withSelected)
  const dayIds = useMemo(() => new Set(events.map((event) => event.id)), [events])
  const withoutCoords = mapEvents.filter((event) => dayIds.has(event.id) && event.venue?.lat === undefined).length
  const resolvedSelected = mapEvents.find((event) => event.id === selected?.id)

  return (
    // Moldura dos cards (borda de 2px, base de 4px), sem sombra.
    <section
      aria-label={t.map.label}
      className={`relative isolate min-h-0 overflow-hidden rounded-2xl border-2 border-b-4 border-border bg-neutral ${className}`}
    >
      {/* Resumo por cima do mapa (Leaflet usa z-index até 1000 dentro do próprio contexto).
          Com um evento aberto: nome, dia e horário dele; senão, o dia ativo e quantos eventos tem. */}
      <div className="absolute inset-x-2 top-2 z-[1000] rounded-xl border-2 border-border bg-card/95 px-4 py-2 text-sm backdrop-blur">
        {selected ? (
          <>
            <p className="truncate font-semibold" title={selected.title}>
              {selected.title}
            </p>
            <p className="text-muted-foreground tabular-nums" aria-live="polite">
              {formatDayHeading(lisbonDate(selected.start), locale)} · {formatTimeRange(selected, locale)}
              {resolvedSelected?.venue?.lat === undefined && ` · ${locating > 0 ? t.map.locating : t.map.noLocation}`}
            </p>
          </>
        ) : (
          <>
            <p className="font-semibold">{formatDayHeading(day, locale)}</p>
            <p className="text-muted-foreground" aria-live="polite">
              {isPending
                ? t.map.loading
                : events.length === 0
                  ? t.map.none
                  : `${t.map.count(events.length)}${
                      locating > 0 ? ` · ${t.map.locating}` : withoutCoords > 0 ? ` · ${t.map.withoutLocation(withoutCoords)}` : ''
                    }`}
            </p>
          </>
        )}
      </div>

      <Suspense fallback={<div aria-hidden="true" className="h-full w-full animate-pulse bg-neutral" />}>
        <EventsMap
          events={mapEvents}
          onOpenEvent={onOpenEvent}
          radiusKm={filter.extras.maxKm}
          outside={{
            shown: filter.extras.outside,
            // O evento aberto já está no mapa, mesmo fora do filtro.
            hidden: hiddenOutside.filter((event) => event.id !== selected?.id).length,
            show: onShowOutside,
          }}
        />
      </Suspense>
    </section>
  )
}
