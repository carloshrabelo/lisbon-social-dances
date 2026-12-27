import { useMemo, useState } from 'react'
import { Card } from '../../../puniui/components/ui/card'
import type { DanceEvent } from '../../../domain/event'
import { formatDayHeading, formatTimeRange } from '../../../features/events/format'
import { useGeocodedEvents } from '../../../features/location/useGeocodedEvents'
import { DateRangeField } from '../../../features/range/DateRangeField'
import { useEventsInRange } from '../../../features/range/useEventsInRange'
import { Loading, TableSkeleton } from '../../../features/review/ReviewParts'
import { useReviewSources } from './reviewSources'
import { lisbonDate } from '../../../lib/dates'
import { htmlToText } from '../../../lib/text'
import { EventDetailsAside, InfoLine } from '../components/EventDetailsAside'
import { ToggleGroup } from '../../../puniui/components/ui/toggle-group'
import { track } from '../../../analytics/track'
import { TrackArea } from '../../../components/TrackArea'
import { byLabel } from '../../../lib/trackLabels'

type Kind = 'missing' | 'description' | 'unknown'
type Row = { event: DanceEvent; kind: Kind; summary: string; hint?: string }

// Linha com o alfinete ("📍Lisboa Ginásio Clube"): a dica mais segura, procurada primeiro.
const PIN_IN_TEXT = /📍\s*[^\n]{1,60}/u
// Trecho da descrição que parece dizer onde é ("Local: …", "Morada …", "Rua …", "Av. …").
const PLACE_IN_TEXT =
  /[^.\n]{0,20}\b(?:local|morada|endere[çc]o|onde|location|address|venue|rua|r\.|av\.|avenida|largo|pra[çc]a|travessa|cal[çc]ada)\b[^\n]{0,60}/i

/** Onde a descrição diz que é: a linha do 📍, ou o trecho com "Local", "Morada", "Rua"…. */
function placeHint(text: string): string | undefined {
  return (text.match(PIN_IN_TEXT) ?? text.match(PLACE_IN_TEXT))?.[0].trim()
}

const KIND_LABEL: Record<Kind, string> = {
  missing: 'Sem local',
  description: 'Local da descrição',
  unknown: 'Sem coordenadas',
}

const KIND_OPTIONS = (Object.keys(KIND_LABEL) as Kind[]).map((value) => ({ value, label: KIND_LABEL[value] }))

const mapsSearch = (text: string) => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(text)}`
const osmPin = (lat: number, lng: number) => `https://www.openstreetmap.org/?mlat=${lat}&mlon=${lng}#map=17/${lat}/${lng}`

/**
 * Aba "Sem local" da revisão (/review/no-venue): eventos do período sem local no
 * calendário (o Google exige `location` no JSON-LD de `Event`, e o evento fica fora do mapa) e eventos
 * com um local que não está no src/content/venues.json (o pino depende da busca no navegador, que pode
 * errar ou não achar). Ajuda a decidir o que corrigir no calendário ou no venues.json.
 */
export default function NoVenue() {
  const { query, ...range } = useEventsInRange()
  // Só os calendários marcados na revisão (ReviewLayout).
  const sources = useReviewSources()
  const events = useMemo(() => (query.data ?? []).filter((event) => sources.includes(event.source)), [query.data, sources])
  // Tipos mostrados (vários ao mesmo tempo; "Todos" liga os três).
  const [kinds, setKinds] = useState<Kind[]>(['missing'])
  const single = kinds.length === 1 ? kinds[0] : undefined
  const [selectedId, setSelectedId] = useState<string | null>(null)

  const rows = useMemo<Row[]>(
    () =>
      events.flatMap((event): Row[] => {
        const kind: Kind | undefined = !event.venue
          ? 'missing'
          : event.venue.fromDescription
            ? 'description'
            : event.venue.lat === undefined
              ? 'unknown'
              : undefined
        if (!kind) return []
        const summary = [event.rawTag, event.title].filter(Boolean).join(' • ')
        const hint = kind === 'missing' ? placeHint(htmlToText(event.description ?? '')) : undefined
        return [{ event, kind, summary, ...(hint ? { hint } : {}) }]
      }),
    [events],
  )

  // Locais fora do venues.json (do calendário ou da descrição): o que a busca do navegador (Photon)
  // acha para cada um, como no app.
  const unknownEvents = useMemo(() => rows.filter((row) => row.kind === 'unknown').map((row) => row.event), [rows])
  const toGeocode = useMemo(
    () => rows.filter((row) => row.kind !== 'missing' && row.event.venue?.lat === undefined).map((row) => row.event),
    [rows],
  )
  const geocoded = useGeocodedEvents(toGeocode)
  const coordsById = useMemo(
    () => new Map(geocoded.events.map((event) => [event.id, event.venue?.lat !== undefined ? event.venue : undefined])),
    [geocoded.events],
  )

  const counts = {
    missing: rows.filter((row) => row.kind === 'missing').length,
    description: rows.filter((row) => row.kind === 'description').length,
    unknown: unknownEvents.length,
  }
  const unknownPlaces = new Set(unknownEvents.map((event) => event.venue?.location)).size
  const visible = rows.filter((row) => kinds.includes(row.kind))
  const selected = rows.find((row) => row.event.id === selectedId)

  function placeCell(row: Row) {
    if (row.kind === 'missing') return row.hint ? <span className="text-muted-foreground">{row.hint}</span> : '—'
    const saved = row.event.venue?.lat !== undefined ? row.event.venue : undefined
    const venue = saved ?? coordsById.get(row.event.id)
    const location = row.event.venue?.location ?? ''
    return (
      <>
        <span className="block">{location}</span>
        <span className="block text-xs text-muted-foreground">
          {venue?.lat !== undefined && venue.lng !== undefined ? (
            <a
              {...track('review.open-osm', row.event.slug)}
              href={osmPin(venue.lat, venue.lng)}
              target="_blank"
              rel="noreferrer"
              className="text-primary-ink hover:underline"
            >
              {saved ? 'No venues.json: ver o pino' : 'Busca automática: ver o pino'}
            </a>
          ) : geocoded.pending > 0 ? (
            'Buscando…'
          ) : (
            'Busca automática: não achou'
          )}
          {' · '}
          <a
            {...track('review.search-maps', row.event.slug)}
            href={mapsSearch(location)}
            target="_blank"
            rel="noreferrer"
            className="text-primary-ink hover:underline"
          >
            Google Maps
          </a>
        </span>
      </>
    )
  }

  return (
    <div className="flex items-start gap-6">
      <section className="min-w-0 flex-1 space-y-4">
        <Card className="space-y-3">
          <h2 className="text-lg font-semibold">Eventos sem local</h2>
          <p className="text-sm text-muted-foreground">
            <strong>Sem local:</strong> o calendário não tem o campo “local”. O evento fica fora do mapa e sem JSON-LD válido (o Google
            exige o local); a correção é no calendário. <strong>Local da descrição:</strong> o calendário não tem o campo “local”, e o app
            usa a linha do 📍 da descrição (ou o “Where:” do tango); confira se é mesmo o local e preencha o campo no calendário.{' '}
            <strong>Sem coordenadas:</strong> tem local, mas fora do venues.json, sem coordenadas salvas; o app busca no navegador e pode
            errar. A correção é em <code className="rounded bg-muted px-1">src/content/venues.json</code> (ou{' '}
            <code className="rounded bg-muted px-1">pnpm venues:check --fix</code>).
          </p>
          <DateRangeField {...range} />
          <p className="text-sm text-muted-foreground" aria-live="polite">
            {query.isLoading ? (
              <Loading />
            ) : query.isPending ? (
              'Escolha um período válido.'
            ) : query.isError ? (
              `Erro: ${query.error.message}`
            ) : (
              `${events.length} eventos · ${counts.missing} sem local · ${counts.description} com local da descrição · ${counts.unknown} sem coordenadas (${unknownPlaces} locais)`
            )}
          </p>
          {/* Vários ao mesmo tempo, no visual do Segmented (como o "Verificar" da aba Texto). */}
          <TrackArea id="lab.filter" selector="button" value={byLabel(KIND_OPTIONS, { Todos: 'all' })}>
            <ToggleGroup
              label="Mostrar"
              hideLabel
              className="w-max max-w-full"
              options={KIND_OPTIONS}
              selected={kinds}
              onChange={setKinds}
              allLabel="Todos"
            />
          </TrackArea>
        </Card>

        {query.isLoading ? (
          <TableSkeleton columns={['Quando', 'Título no calendário', 'Local']} />
        ) : visible.length > 0 ? (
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
                    {single === 'missing' ? 'Local na descrição' : single === 'description' ? 'Local usado (da descrição)' : 'Local'}
                  </th>
                </tr>
              </thead>
              <tbody>
                {visible.map((row) => {
                  const { event, kind, summary } = row
                  const isSelected = event.id === selectedId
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
                        {/* A linha inteira abre os detalhes (o botão se estica sobre ela); os links da
                            coluna de local ficam por cima (relative z-[1]). */}
                        <button
                          {...track('lab.event-select', event.slug)}
                          type="button"
                          aria-pressed={isSelected}
                          onClick={() => setSelectedId(isSelected ? null : event.id)}
                          className="cursor-pointer text-left font-medium outline-none after:absolute after:inset-0 focus-visible:after:outline-2 focus-visible:after:-outline-offset-2 focus-visible:after:outline-primary"
                        >
                          {summary}
                        </button>
                        {!single && <span className="block text-xs text-muted-foreground">{KIND_LABEL[kind]}</span>}
                      </td>
                      <td className="relative z-[1] px-4 py-2 break-words">{placeCell(row)}</td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </Card>
        ) : (
          !query.isPending && <Card className="text-center text-sm text-muted-foreground">Nenhum evento nesta lista no período. 🎉</Card>
        )}
      </section>
      <EventDetailsAside
        event={selected?.event}
        summary={selected?.summary ?? ''}
        extra={
          selected && (
            <>
              <InfoLine label="Situação">{KIND_LABEL[selected.kind]}</InfoLine>
              {selected.event.venue && (
                <InfoLine label={selected.event.venue.fromDescription ? 'Local da descrição' : 'Local no calendário'}>
                  {selected.event.venue.location}
                </InfoLine>
              )}
              {selected.hint && <InfoLine label="Local na descrição">{selected.hint}</InfoLine>}
            </>
          )
        }
        onClose={() => setSelectedId(null)}
      />
    </div>
  )
}
