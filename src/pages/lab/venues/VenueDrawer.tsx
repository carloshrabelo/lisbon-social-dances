import { MapPinIcon } from '@phosphor-icons/react'
import type { Place } from './venueData'
import { mapsLink, missingInfo } from './venueData'
import { DrawerSection, SideDrawer } from '../components/SideDrawer'
import { StoredEvents } from '../components/StoredEvents'
import { SourcesSection } from '../components/SourceFilter'
import { track } from '../../../analytics/track'

const code = 'rounded bg-muted px-1'

/** Detalhes de um local (src/content/venues.json): mapa, grafias do calendário e eventos. */
export function VenueDrawer({
  place,
  onClose,
  openedEvent,
  onOpenEvent,
  onCloseEvent,
}: {
  place: Place
  onClose: () => void
  openedEvent?: string
  onOpenEvent: (id: string) => void
  onCloseEvent: () => void
}) {
  const { key, entry, spellings } = place
  const missing = missingInfo(place)
  return (
    <SideDrawer
      onClose={onClose}
      aside={
        <span className="grid size-14 shrink-0 place-items-center rounded-full bg-primary/15 text-primary-ink">
          <MapPinIcon className="size-7" weight="fill" aria-hidden="true" />
        </span>
      }
      heading={(id) => (
        <>
          <h2 id={id} tabIndex={-1} className="text-xl leading-tight font-bold break-words outline-none">
            {entry.name}
          </h2>
          <p className="text-sm break-words text-muted-foreground">{key}</p>
          {missing.length > 0 && <p className="text-xs font-medium text-amber-700 dark:text-amber-300">Falta: {missing.join(', ')}</p>}
        </>
      )}
    >
      <SourcesSection sources={place.sources} />

      <DrawerSection title="Mapa">
        <a
          {...track('venues.map-link')}
          href={mapsLink(entry)}
          target="_blank"
          rel="noreferrer"
          className="text-sm font-medium text-primary-ink tabular-nums hover:underline"
        >
          {entry.lat.toFixed(5)}, {entry.lng.toFixed(5)}
        </a>
      </DrawerSection>

      <DrawerSection title={spellings.length > 1 ? `Grafias no calendário (${spellings.length})` : 'No calendário'}>
        <ul className="list-disc space-y-0.5 pl-5 text-sm break-words">
          {spellings.map((spelling) => (
            <li key={spelling}>
              {spelling}
              {spelling === key && spellings.length > 1 && <span className="text-muted-foreground"> (principal)</span>}
            </li>
          ))}
        </ul>
        {spellings.length > 1 && (
          <p className="text-xs text-muted-foreground">
            As outras têm <code className={code}>sameAs</code> apontando para a principal: o app usa o nome e o pino dela.
          </p>
        )}
      </DrawerSection>

      <StoredEvents
        storedKey={['venue-events', key]}
        loadStored={() => Promise.resolve(place.events)}
        pick={(events) => events.filter((event) => event.venue && spellings.includes(event.venue.location))}
        note={
          <>
            Todos os já vistos pelo <code className={code}>venues:check</code>, de todas as grafias.
          </>
        }
        opened={openedEvent}
        onOpen={onOpenEvent}
        onCloseEvent={onCloseEvent}
      />
    </SideDrawer>
  )
}
