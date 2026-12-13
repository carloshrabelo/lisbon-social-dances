import {
  CaretRightIcon,
  FacebookLogoIcon,
  GlobeIcon,
  InstagramLogoIcon,
  LinkSimpleIcon,
  TiktokLogoIcon,
  WhatsappLogoIcon,
  XIcon,
  YoutubeLogoIcon,
} from '@phosphor-icons/react'
import { useQuery } from '@tanstack/react-query'
import { type ReactNode, useEffect, useId, useMemo, useRef } from 'react'
import { loadEvents } from '../../../api/loadEvents'
import { Loading } from '../../../features/review/ReviewParts'
import { formatDayHeading, formatTimeRange } from '../../../features/events/format'
import { addDays, lisbonDate, todayIso } from '../../../lib/dates'
import { IconButton } from '../../../components/ui/Button'
import { Chip } from '../../../components/ui/Chip'
import { useModalTransition } from '../../../components/ui/useModalTransition'
import {
  eventsOf,
  isNamedKey,
  type PromoterEntry,
  type PromoterFileData,
  promoterFile,
  rolesOf,
  SOCIAL_KINDS,
  type SocialKind,
} from '../../../domain/promoterDirectory'
import { isGenre } from '../../../domain/genres'
import { Avatar } from './personParts'
import { EventDrawer } from './EventDrawer'
import { RoleTag } from './roles'

const SOCIAL: Record<SocialKind, { label: string; icon: ReactNode }> = {
  instagram: { label: 'Instagram', icon: <InstagramLogoIcon className="size-5" aria-hidden="true" /> },
  facebook: { label: 'Facebook', icon: <FacebookLogoIcon className="size-5" aria-hidden="true" /> },
  tiktok: { label: 'TikTok', icon: <TiktokLogoIcon className="size-5" aria-hidden="true" /> },
  youtube: { label: 'YouTube', icon: <YoutubeLogoIcon className="size-5" aria-hidden="true" /> },
  linktree: { label: 'Linktree', icon: <LinkSimpleIcon className="size-5" aria-hidden="true" /> },
  whatsapp: { label: 'WhatsApp', icon: <WhatsappLogoIcon className="size-5" aria-hidden="true" /> },
  website: { label: 'Site', icon: <GlobeIcon className="size-5" aria-hidden="true" /> },
}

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
  const headingId = useId()
  const dialogRef = useRef<HTMLDialogElement>(null)
  const { visible, requestClose } = useModalTransition(dialogRef, onClose)
  const named = isNamedKey(handle)
  const socials = SOCIAL_KINDS.filter((kind) => entry.socials[kind])

  useEffect(() => {
    document.getElementById(headingId)?.focus({ preventScroll: true })
  }, [headingId])

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={headingId}
      onCancel={(event) => {
        event.preventDefault()
        // Esc no drawer do evento (por cima) é dele.
        if (event.target === event.currentTarget) requestClose()
      }}
      // Clique no próprio <dialog> (fora do painel) = clique no fundo escurecido.
      onClick={(event) => {
        if (event.target === event.currentTarget) requestClose()
      }}
      className={`fixed inset-y-0 right-0 left-auto m-0 h-dvh max-h-none w-full max-w-md bg-transparent p-0 text-fg transition-transform duration-300 ease-out backdrop:bg-black/40 backdrop:transition-opacity backdrop:duration-300 ${
        visible ? 'translate-x-0 backdrop:opacity-100' : 'translate-x-full backdrop:opacity-0'
      }`}
    >
      <div className="flex h-full flex-col overflow-y-auto border-l-2 border-border bg-surface pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)] shadow-xl">
        <header className="sticky top-0 z-10 flex items-start gap-3 border-b-2 border-border bg-surface p-4">
          <Avatar handle={handle} entry={entry} size="lg" />
          <div className="min-w-0 flex-1 space-y-1 pt-1">
            <h2 id={headingId} tabIndex={-1} className="text-xl leading-tight font-bold break-words outline-none">
              {named ? entry.name : (entry.name ?? `@${handle}`)}
            </h2>
            <p className="text-sm text-fg-muted">{named ? 'Citado só pelo nome, sem @' : entry.name ? `@${handle}` : ''}</p>
            <div className="flex flex-wrap gap-1">
              {rolesOf(entry).map((role) => (
                <RoleTag key={role} role={role} />
              ))}
            </div>
          </div>
          <IconButton label="Fechar" icon={<XIcon className="size-5" aria-hidden="true" />} onClick={requestClose} />
        </header>

        <div className="space-y-5 p-4">
          <Section title="Redes">
            {socials.length > 0 ? (
              <SocialLinks entry={entry} />
            ) : (
              <p className="text-sm text-fg-muted">
                Nenhuma rede. Para ligar a um perfil, ponha <code className="rounded bg-surface-muted px-1">"{handle}"</code> em{' '}
                <code className="rounded bg-surface-muted px-1">aliases</code> do perfil no promoters.json.
              </p>
            )}
          </Section>

          {entry.aliases && entry.aliases.length > 0 && (
            <Section title="Também aparece como">
              <p className="text-sm">{entry.aliases.map(aliasLabel).join(', ')}</p>
            </Section>
          )}

          <Section title="Estilos">
            {entry.genres.length > 0 ? (
              <div className="flex flex-wrap gap-1">
                {entry.genres.map((genre) => (isGenre(genre) ? <Chip key={genre} genre={genre} /> : <span key={genre}>{genre}</span>))}
              </div>
            ) : (
              <p className="text-sm text-fg-muted">—</p>
            )}
          </Section>

          <Section title="Locais">
            {entry.venues.length > 0 ? (
              <ul className="list-disc space-y-0.5 pl-5 text-sm">
                {entry.venues.map((venue) => (
                  <li key={venue}>{venue}</li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-fg-muted">—</p>
            )}
          </Section>

          <Section title="Último evento">
            <p className="text-sm tabular-nums">{entry.lastSeen ? entry.lastSeen.split('-').reverse().join('/') : '—'}</p>
          </Section>

          <PersonEvents handle={handle} entry={entry} opened={openedEvent} onOpen={onOpenEvent} onCloseEvent={onCloseEvent} />
        </div>
      </div>
    </dialog>
  )
}

// Eventos de cada pessoa, um arquivo por pessoa (scripts/promoters-update.ts): carregado só quando o drawer abre.
const PERSON_FILES = import.meta.glob<PromoterFileData>('../../../content/promoters/*.json', { import: 'default' })

/** Os eventos gravados da pessoa ([] se ela ainda não tem arquivo). */
async function loadStoredEvents(key: string): Promise<[string, string][]> {
  const load = PERSON_FILES[`../../../content/promoters/${promoterFile(key)}`]
  return load ? (await load()).events : []
}

/** Período dos eventos no drawer: o mesmo do `promoters:update` (30 dias atrás a 90 à frente). */
const DAYS_BEFORE = 30
const DAYS_AFTER = 90

/**
 * Todos os eventos da pessoa, com a contagem, numa lista que abre e fecha (fechada no começo): os gravados
 * no promoters.json (`events`, [id, nome], todos os que o script já viu) mais os do período carregado que
 * ainda não estão lá (eventsOf). Do mais novo para o mais antigo. Os do período (30 dias atrás a 90 à frente)
 * têm dia e local. Clicar abre os detalhes num segundo drawer (os antigos, buscados pelo id). Mesma busca das outras páginas do Lab.
 */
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
  const today = todayIso()
  const [from, to] = [addDays(today, -DAYS_BEFORE), addDays(today, DAYS_AFTER)]
  const query = useQuery({
    queryKey: ['test-events', from, to],
    queryFn: ({ signal }) => loadEvents(from, to, signal),
    staleTime: Infinity,
  })
  const storedQuery = useQuery({ queryKey: ['promoter-events', handle], queryFn: () => loadStoredEvents(handle), staleTime: Infinity })
  const events = useMemo(() => {
    const loaded = new Map((query.data ?? []).map((event) => [event.id, event]))
    const found = query.data ? eventsOf(handle, entry, query.data) : []
    const stored = storedQuery.data ?? []
    const ids = [...new Set([...stored.map(([id]) => id), ...found.map((event) => event.id)])]
    const titles = new Map(stored)
    return ids.map((id) => ({ id, title: loaded.get(id)?.title ?? titles.get(id) ?? '', event: loaded.get(id) })).reverse()
  }, [query.data, storedQuery.data, handle, entry])
  return (
    <section className="space-y-1.5">
      <details className="group">
        <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 text-xs font-bold tracking-wide text-fg-muted uppercase [&::-webkit-details-marker]:hidden">
          <CaretRightIcon
            weight="bold"
            className="size-3.5 transition group-open:rotate-90 motion-reduce:transition-none"
            aria-hidden="true"
          />
          Eventos
          {query.isSuccess && storedQuery.isSuccess && (
            <span className="rounded-full bg-brand/15 px-2 py-0.5 text-brand tabular-nums normal-case">{events.length}</span>
          )}
        </summary>
        <p className="mb-2 text-xs text-fg-muted">
          Todos os já vistos pelo <code className="rounded bg-surface-muted px-1">promoters:update</code>. Com dia, os de {DAYS_BEFORE} dias
          atrás a {DAYS_AFTER} à frente.
        </p>
        {(query.isPending || storedQuery.isPending) && <Loading />}
        {query.isError && <p className="text-sm text-fg-muted">Erro ao carregar os eventos recentes: {query.error.message}</p>}
        {events.length === 0 && !query.isPending && !storedQuery.isPending ? (
          <p className="text-sm text-fg-muted">Nenhum evento.</p>
        ) : (
          <ul className="divide-y divide-border">
            {events.map(({ id, title, event }) => (
              <li key={id}>
                {/* Abre os detalhes no segundo drawer (os antigos são buscados pelo id). */}
                <button
                  type="button"
                  onClick={() => onOpen(id)}
                  aria-haspopup="dialog"
                  className="flex w-full cursor-pointer flex-col py-2 text-left hover:bg-surface-muted"
                >
                  {event && (
                    <span className="text-xs text-fg-muted tabular-nums">
                      {formatDayHeading(lisbonDate(event.start), 'pt-BR')} · {formatTimeRange(event, 'pt-BR')}
                    </span>
                  )}
                  <span className="font-medium text-brand">{title}</span>
                  {event?.venue && <span className="text-xs text-fg-muted">{event.venue.name}</span>}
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

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="space-y-1.5">
      <h3 className="text-xs font-bold tracking-wide text-fg-muted uppercase">{title}</h3>
      {children}
    </section>
  )
}

/** Redes da pessoa, com ícone e o endereço (no drawer e na comparação de duplicados). */
export function SocialLinks({ entry }: { entry: PromoterEntry }) {
  return (
    <ul className="space-y-1">
      {SOCIAL_KINDS.filter((kind) => entry.socials[kind]).map((kind) => (
        <li key={kind}>
          <a
            href={entry.socials[kind]}
            target="_blank"
            rel="noreferrer"
            className="flex min-h-11 items-center gap-2 rounded-lg px-2 font-medium text-brand hover:bg-surface-muted"
          >
            {SOCIAL[kind].icon}
            <span>{SOCIAL[kind].label}</span>
            <span className="min-w-0 truncate text-xs font-normal text-fg-muted">
              {entry.socials[kind]?.replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, '')}
            </span>
          </a>
        </li>
      ))}
    </ul>
  )
}
