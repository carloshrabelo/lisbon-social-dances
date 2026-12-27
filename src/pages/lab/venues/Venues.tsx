import { CaretRightIcon, MapPinIcon } from '@phosphor-icons/react'
import { useMemo, useState } from 'react'
import { Link } from 'react-router'
import { Card } from '../../../puniui/components/ui/card'
import { Highlight } from '../../../puniui/components/ui/highlight'
import { VENUE_DIRECTORY } from '../../../domain/venueDirectory'
import { createSearch } from '../../../lib/search'
import { charDiff, type DiffPart } from '../../../lib/text'
import { useDrawerParams } from '../components/useDrawerParams'
import { SourceFilter } from '../components/SourceFilter'
import { useCalendarPreference } from '../components/useCalendarPreference'
import { matchesSources } from '../../../domain/eventLists'
import { VenueDrawer } from './VenueDrawer'
import { DUPLICATES, eventCount, mapsLink, MISSING, missingInfo, type Place, PLACE_BY_KEY, PLACES } from './venueData'
import { buttonVariants } from '../../../puniui/components/ui/button'
import { cn } from '../../../puniui/lib/utils'
import { TextField } from '../../../puniui/components/ui/text-field'
import { TrackedSegmented } from '../../../components/TrackedSegmented'
import { track } from '../../../analytics/track'

const ALL_SOURCES = PLACES.map((place) => place.sources)
const code = 'rounded bg-muted px-1'

const searchPlaces = createSearch(PLACES, {
  fields: {
    name: (place) => place.entry.name,
    spellings: (place) => place.spellings,
  },
  boost: { name: 3 },
  primary: (place) => place.entry.name,
})

type Filter = 'complete' | 'missing'

/**
 * Locais (/lab/venues): src/content/venues.json (o venues:check acrescenta os novos todo dia), um card por
 * lugar com as grafias do calendário juntas (`sameAs`). Possíveis duplicados (mesmo nome ou pinos a menos de
 * 25 m) lado a lado, nome que é só o endereço e os detalhes num drawer
 * (?l=…), com os eventos.
 */
export default function Venues() {
  const [search, setSearch] = useState('')
  const [filter, setFilter] = useState<Filter>('complete')
  const [sources, setSources] = useCalendarPreference()
  const { opened, open, close, openedEvent, openEvent, closeEvent } = useDrawerParams('l')
  const openedPlace = opened ? PLACE_BY_KEY.get(opened) : undefined
  const term = search.trim()
  const found = useMemo(() => (term ? searchPlaces(term) : PLACES), [term])
  const visible = found.filter(
    (place) => (missingInfo(place).length > 0 ? 'missing' : 'complete') === filter && matchesSources(place.sources, sources),
  )
  const spellings = Object.keys(VENUE_DIRECTORY).length

  return (
    <section className="mx-auto max-w-6xl space-y-4">
      <Card className="space-y-1">
        <h2 className="text-lg font-semibold">Locais</h2>
        <p className="text-sm text-muted-foreground">
          Os locais conhecidos: <code className={code}>src/content/venues.json</code>, com nome e pino, um por texto de local do calendário
          (o <code className={code}>pnpm venues:check</code> acrescenta os novos todo dia). À mão: <code className={code}>name</code> e{' '}
          <code className={code}>sameAs</code> (outra grafia do mesmo lugar: a chave da principal). {PLACES.length} lugares, {spellings}{' '}
          grafias. Locais que ainda não estão no arquivo:{' '}
          <Link {...track('lab.tool', '/review/no-venue')} to="/review/no-venue" className="font-medium text-primary-ink hover:underline">
            revisão de locais
          </Link>
          .
        </p>
      </Card>

      <div
        className={`sticky top-[calc(3.5rem+env(safe-area-inset-top))] z-[5] -mx-4 space-y-3 border-b-2 border-border bg-background px-4 py-3 md:-mx-6 md:px-6`}
      >
        <TextField
          type="search"
          label="Buscar nome ou endereço"
          hideLabel
          fullWidth
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Buscar nome ou endereço"
        />
        <TrackedSegmented
          trackId="lab.filter"
          soft
          label="Informações"
          className="[&_[role=radio]]:px-2 sm:[&_[role=radio]]:px-3"
          options={[
            { value: 'complete', label: `Completos (${PLACES.length - MISSING.length})` },
            { value: 'missing', label: `Falta informação (${MISSING.length})` },
          ]}
          value={filter}
          onChange={setFilter}
        />
      </div>

      {DUPLICATES.length > 0 && <Duplicates onOpen={open} />}

      <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {visible.map((place) => (
          <li key={place.key} className="min-w-0">
            <PlaceCard place={place} query={term} onOpen={() => open(place.key)} />
          </li>
        ))}
      </ul>
      {visible.length === 0 && <p className="text-sm text-muted-foreground">Nenhum local.</p>}

      <SourceFilter all={ALL_SOURCES} selected={sources} onChange={setSources} />

      {openedPlace && (
        <VenueDrawer
          key={openedPlace.key}
          place={openedPlace}
          onClose={close}
          openedEvent={openedEvent}
          onOpenEvent={openEvent}
          onCloseEvent={closeEvent}
        />
      )}
    </section>
  )
}

function PlaceCard({ place, query, onOpen }: { place: Place; query: string; onOpen: () => void }) {
  const missing = missingInfo(place)
  return (
    <button
      {...track('venues.open')}
      type="button"
      onClick={onOpen}
      aria-haspopup="dialog"
      className="block h-full w-full cursor-pointer text-left"
    >
      <Card className="flex h-full items-start gap-3 hover:border-primary">
        <MapPinIcon className="mt-0.5 size-5 shrink-0 text-primary-ink" weight="fill" aria-hidden="true" />
        <div className="min-w-0 flex-1 space-y-0.5">
          <p className="font-semibold break-words">
            <Highlight text={place.entry.name} query={query} />
          </p>
          <p className="truncate text-xs text-muted-foreground">{place.key}</p>
          <p className="text-xs text-muted-foreground">
            {place.events.length} eventos{place.spellings.length > 1 ? ` · ${place.spellings.length} grafias` : ''}
          </p>
          {missing.length > 0 && <p className="text-xs font-medium text-amber-700 dark:text-amber-300">Falta: {missing.join(', ')}</p>}
        </div>
      </Card>
    </button>
  )
}

/** Possíveis duplicados: cada grupo num card, as entradas lado a lado, com as letras diferentes marcadas. */
function Duplicates({ onOpen }: { onOpen: (key: string) => void }) {
  return (
    <details open className="group rounded-2xl border-2 border-b-4 border-amber-400/70 bg-amber-400/10 p-4">
      <summary
        {...track('venues.group', 'duplicates')}
        className="flex cursor-pointer list-none items-center gap-2 text-lg font-semibold [&::-webkit-details-marker]:hidden"
      >
        <CaretRightIcon weight="bold" className="size-4 transition group-open:rotate-90 motion-reduce:transition-none" aria-hidden="true" />
        Possíveis duplicados <span className="text-sm font-normal text-muted-foreground">({DUPLICATES.length})</span>
      </summary>
      <p className="mt-2 text-sm text-muted-foreground">
        Mesmo nome ou pinos a menos de 25 m: o mesmo lugar escrito de outro jeito no calendário. Escolha a principal e, nas outras, ponha{' '}
        <code className={code}>"sameAs": "&lt;chave da principal&gt;"</code> no venues.json. O app passa a usar o nome e o pino dela, e aqui
        elas viram um lugar só. Lugares diferentes no mesmo prédio podem ficar como estão.
      </p>
      <ul className="mt-3 space-y-3">
        {DUPLICATES.map((group) => (
          <li key={group.join('|')}>
            <Card
              className={`grid gap-4 sm:gap-0 sm:divide-x-2 sm:divide-border ${group.length > 2 ? 'sm:grid-cols-3' : 'sm:grid-cols-2'}`}
            >
              {group.map((key, index) => {
                // Letras diferentes: cada uma comparada com a primeira (a primeira, com a segunda).
                const parts = index === 0 ? charDiff(key, group[1])[0] : charDiff(group[0], key)[1]
                return (
                  <DuplicateSide
                    key={key}
                    location={key}
                    parts={parts}
                    onOpen={onOpen}
                    className={index === 0 ? 'sm:pr-4' : 'border-t-2 border-border pt-4 sm:border-t-0 sm:px-4 sm:pt-0'}
                  />
                )
              })}
            </Card>
          </li>
        ))}
      </ul>
    </details>
  )
}

function DuplicateSide({
  location,
  parts,
  onOpen,
  className,
}: {
  location: string
  parts: DiffPart[]
  onOpen: (key: string) => void
  className: string
}) {
  const entry = VENUE_DIRECTORY[location]
  return (
    <div className={`flex min-w-0 flex-col gap-2 ${className}`}>
      <p className="font-semibold">{entry.name}</p>
      <p className="font-mono text-sm break-words">
        {parts.map((part, index) =>
          part.changed ? (
            <mark key={index} className="rounded-sm bg-amber-300/80 text-inherit underline decoration-2 dark:bg-amber-400/50">
              {part.text}
            </mark>
          ) : (
            <span key={index}>{part.text}</span>
          ),
        )}
      </p>
      <p className="text-xs text-muted-foreground">
        <a
          {...track('venues.map-link')}
          href={mapsLink(entry)}
          target="_blank"
          rel="noreferrer"
          className="text-primary-ink tabular-nums hover:underline"
        >
          {entry.lat.toFixed(5)}, {entry.lng.toFixed(5)}
        </a>{' '}
        · {eventCount(location)} eventos
      </p>
      <button
        {...track('venues.open')}
        type="button"
        onClick={() => onOpen(location)}
        className={cn(buttonVariants({ variant: 'ghost' }), 'mt-auto h-10 self-start px-3 text-sm')}
      >
        Ver detalhes
      </button>
    </div>
  )
}
