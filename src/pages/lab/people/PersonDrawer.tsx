import { Chip } from '../../../puniui/components/ui/chip'
import {
  eventsOf,
  isNamedKey,
  type PromoterEntry,
  type PromoterFileData,
  promoterFile,
  rankedRoles,
  SOCIAL_KINDS,
} from '../../../domain/promoterDirectory'
import { isGenre } from '../../../domain/genres'
import { Avatar } from './personParts'
import { RoleTag } from './roles'
import { SOCIAL } from './socials'

import { DrawerSection, SideDrawer } from '../components/SideDrawer'
import { StoredEvents } from '../components/StoredEvents'
import { SourcesSection } from '../components/SourceFilter'
import { genreChipProps } from '../../../components/ui/genreColors'
import { track } from '../../../analytics/track'

/** Grafia antiga: "@perfil", ou o nome citado sem @ ("name:ornelas" → "ornelas (sem @)"). */
const aliasLabel = (alias: string) => (isNamedKey(alias) ? `${alias.slice(5)} (sem @)` : `@${alias}`)

/**
 * Detalhes de uma pessoa do diretório (src/content/promoters.json) num drawer que entra pela direita:
 * papéis, redes, grafias antigas, locais, estilos e o último evento. Esc, o X ou o fundo fecham.
 */
export function PersonDrawer({
  handle,
  entry,
  onClose,
  openedEvent,
  onOpenEvent,
  onCloseEvent,
}: {
  handle: string
  entry: PromoterEntry
  onClose: () => void
  /** Id do evento aberto no segundo drawer (na URL, ?e=). */
  openedEvent?: string
  onOpenEvent: (id: string) => void
  onCloseEvent: () => void
}) {
  const named = isNamedKey(handle)
  const socials = SOCIAL_KINDS.filter((kind) => entry.socials[kind])

  return (
    <SideDrawer
      onClose={onClose}
      aside={<Avatar handle={handle} entry={entry} size="lg" />}
      heading={(id) => (
        <>
          <h2 id={id} tabIndex={-1} className="text-xl leading-tight font-bold break-words outline-none">
            {named ? entry.name : (entry.name ?? `@${handle}`)}
          </h2>
          <p className="text-sm text-muted-foreground">{named ? 'Citado só pelo nome, sem @' : entry.name ? `@${handle}` : ''}</p>
          {entry.djName && <p className="text-sm text-muted-foreground">Como DJ: {entry.djName}</p>}
          <div className="flex flex-wrap gap-1">
            {rankedRoles(entry).map((role) => (
              <RoleTag key={role} role={role} />
            ))}
          </div>
        </>
      )}
    >
      <SourcesSection sources={entry.sources} />

      <DrawerSection title="Redes">
        {socials.length > 0 ? (
          <SocialLinks entry={entry} />
        ) : (
          <p className="text-sm text-muted-foreground">
            Nenhuma rede. Para ligar a um perfil, ponha <code className="rounded bg-muted px-1">"{handle}"</code> em{' '}
            <code className="rounded bg-muted px-1">aliases</code> do perfil no promoters.json.
          </p>
        )}
      </DrawerSection>

      {entry.notLinks && entry.notLinks.length > 0 && (
        <DrawerSection title="Links que não são dela">
          <p className="text-sm">{entry.notLinks.join(', ')}</p>
        </DrawerSection>
      )}

      {entry.aliases && entry.aliases.length > 0 && (
        <DrawerSection title="Também aparece como">
          <p className="text-sm">{entry.aliases.map(aliasLabel).join(', ')}</p>
        </DrawerSection>
      )}

      <DrawerSection title="Estilos">
        {entry.genres.length > 0 ? (
          <div className="flex flex-wrap gap-1">
            {entry.genres.map((genre) =>
              isGenre(genre) ? <Chip key={genre} {...genreChipProps(genre)} /> : <span key={genre}>{genre}</span>,
            )}
          </div>
        ) : (
          <p className="text-sm text-muted-foreground">—</p>
        )}
      </DrawerSection>

      <DrawerSection title="Locais">
        {entry.venues.length > 0 ? (
          <ul className="list-disc space-y-0.5 pl-5 text-sm">
            {entry.venues.map((venue) => (
              <li key={venue}>{venue}</li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-muted-foreground">—</p>
        )}
      </DrawerSection>

      <DrawerSection title="Último evento">
        <p className="text-sm tabular-nums">{entry.lastSeen ? entry.lastSeen.split('-').reverse().join('/') : '—'}</p>
      </DrawerSection>

      <PersonEvents handle={handle} entry={entry} opened={openedEvent} onOpen={onOpenEvent} onCloseEvent={onCloseEvent} />
    </SideDrawer>
  )
}

// Eventos de cada pessoa, um arquivo por pessoa (scripts/promoters-update.ts): carregado só quando o drawer abre.
const PERSON_FILES = import.meta.glob<PromoterFileData>('../../../content/promoters/*.json', { import: 'default' })

/** Os eventos gravados da pessoa ([] se ela ainda não tem arquivo). */
async function loadStoredEvents(key: string): Promise<[string, string][]> {
  const load = PERSON_FILES[`../../../content/promoters/${promoterFile(key)}`]
  return load ? (await load()).events : []
}

/** Eventos da pessoa: os gravados no arquivo dela e os do período em que ela aparece (eventsOf). */
function PersonEvents({
  handle,
  entry,
  opened,
  onOpen,
  onCloseEvent,
}: {
  handle: string
  entry: PromoterEntry
  opened?: string
  onOpen: (id: string) => void
  onCloseEvent: () => void
}) {
  return (
    <StoredEvents
      storedKey={['promoter-events', handle]}
      loadStored={() => loadStoredEvents(handle)}
      pick={(events) => eventsOf(handle, entry, events)}
      note={
        <>
          Todos os já vistos pelo <code className="rounded bg-muted px-1">promoters:update</code>.
        </>
      }
      opened={opened}
      onOpen={onOpen}
      onCloseEvent={onCloseEvent}
    />
  )
}

/** Redes da pessoa, com ícone e o endereço (no drawer e na comparação de duplicados). */
export function SocialLinks({ entry }: { entry: PromoterEntry }) {
  return (
    <ul className="space-y-1">
      {SOCIAL_KINDS.filter((kind) => entry.socials[kind]).map((kind) => (
        <li key={kind}>
          <a
            {...track('people.social', kind)}
            href={entry.socials[kind]}
            target="_blank"
            rel="noreferrer"
            className="flex min-h-11 items-center gap-2 rounded-lg px-2 font-medium text-primary-ink hover:bg-muted"
          >
            {SOCIAL[kind].icon}
            <span>{SOCIAL[kind].label}</span>
            <span className="min-w-0 truncate text-xs font-normal text-muted-foreground">
              {entry.socials[kind]?.replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, '')}
            </span>
          </a>
        </li>
      ))}
    </ul>
  )
}

/**
 * Todas as redes em ícones, no card: as que a pessoa tem em roxo, as não identificadas em cinza claro. Só
 * indicação (o card inteiro abre o drawer, onde estão os links).
 */
export function SocialIcons({ entry }: { entry: PromoterEntry }) {
  const found = SOCIAL_KINDS.filter((kind) => entry.socials[kind]).map((kind) => SOCIAL[kind].label)
  return (
    <div
      role="img"
      aria-label={found.length > 0 ? `Redes: ${found.join(', ')}` : 'Nenhuma rede'}
      className="flex gap-1.5 pt-1 [&_svg]:size-4"
    >
      {SOCIAL_KINDS.map((kind) => (
        <span
          key={kind}
          title={entry.socials[kind] ? SOCIAL[kind].label : `${SOCIAL[kind].label}: não identificado`}
          className={entry.socials[kind] ? 'text-primary-ink' : 'text-muted-foreground opacity-30'}
        >
          {SOCIAL[kind].icon}
        </span>
      ))}
    </div>
  )
}
