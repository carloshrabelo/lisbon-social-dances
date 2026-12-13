import { CaretRightIcon, CheckIcon, SortAscendingIcon } from '@phosphor-icons/react'
import { type MouseEvent, useEffect, useMemo, useRef, useState } from 'react'
import { useDrawerParams } from '../components/useDrawerParams'
import { SourceFilter } from '../components/SourceFilter'
import { useCalendarPreference } from '../components/useCalendarPreference'
import { matchesSources } from '../../../domain/eventLists'
import { Card } from '../../../components/ui/Card'
import { Chip } from '../../../components/ui/Chip'
import { Highlight } from '../../../components/ui/Highlight'
import promoters from '../../../content/promoters.json'
import {
  isNamedKey,
  type PromoterDirectory,
  type PromoterEntry,
  rankedRoles,
  rolesOf,
  similarHandles,
} from '../../../domain/promoterDirectory'
import type { Role } from '../../../domain/promoters'
import { createSearch, hasMatch } from '../../../lib/search'
import { BackToLab } from '../components/BackToLab'
import { ToggleGroup } from '../components/ToggleGroup'
import { PersonDrawer, SocialIcons, SocialLinks } from './PersonDrawer'
import { buttonClassName } from '../../../components/ui/buttonStyles'
import { charDiff, type DiffPart } from '../../../lib/text'
import { isGenre } from '../../../domain/genres'
import { Avatar } from './personParts'
import { ROLE_GROUP_ORDER, ROLE_GROUP_TITLE } from './roleLabels'
import { RoleTag } from './roles'

const DIRECTORY = Object.entries(promoters as unknown as PromoterDirectory)
const BY_HANDLE = new Map(DIRECTORY)
const DUPLICATES = similarHandles(DIRECTORY.map(([handle]) => handle))
const ALL_SOURCES = DIRECTORY.map(([, entry]) => entry.sources)

type Sort = 'lastSeen' | 'events' | 'name'
const displayName = (handle: string, entry: PromoterEntry) => (isNamedKey(handle) ? (entry.name ?? '') : handle)

/**
 * Mesma busca do @ na descrição (src/lib/search, ver suggestPeople): pelo @ (sem o "name:" de quem só tem nome),
 * nome, grafias antigas (aliases), estilos e locais; palavras em qualquer ordem, no meio e com erro de digitação.
 */
const searchDirectory = createSearch(DIRECTORY, {
  fields: {
    handle: ([handle]) => (isNamedKey(handle) ? undefined : handle),
    name: ([, entry]) => entry.name,
    aliases: ([, entry]) => entry.aliases,
    genres: ([, entry]) => entry.genres,
    venues: ([, entry]) => entry.venues,
  },
  boost: { handle: 3, name: 3, aliases: 2 },
  primary: ([handle, entry]) => (isNamedKey(handle) ? (entry.name ?? '') : handle),
})

type NetworkKind = 'with' | 'without'

/** Tem alguma rede: um @ (o Instagram) ou outra rede gravada. Quem é citado só pelo nome costuma não ter. */
const hasNetwork = (handle: string, entry: PromoterEntry) => !isNamedKey(handle) || Object.values(entry.socials).some(Boolean)

/**
 * Pessoas (/lab/people): todo mundo de src/content/promoters.json (atualizado todo dia pela Action
 * "Update data"), separado por papel, com foto (campo `photo`, à mão) ou as iniciais. Busca igual à do @ do
 * editor, filtro por link (Com Link / Sem Link), ordem (recentes ou A–Z) e os possíveis duplicados. Clicar numa pessoa
 * abre os detalhes num drawer (redes, grafias, locais, estilos, último evento); a pessoa aberta fica na URL
 * (?p=…), então voltar fecha o drawer.
 */
export default function People() {
  const [search, setSearch] = useState('')
  const [network, setNetwork] = useState<readonly NetworkKind[]>(['with', 'without'])
  const [sources, setSources] = useCalendarPreference()
  const [sort, setSort] = useState<Sort>('lastSeen')
  const { opened, open, close, openedEvent, openEvent, closeEvent } = useDrawerParams('p')
  const openedEntry = opened ? BY_HANDLE.get(opened) : undefined
  const term = search.trim()

  // Busca igual à do @ no editor; com texto, a ordem é a da busca (a mais parecida primeiro).
  const found = useMemo(() => (term ? searchDirectory(term) : DIRECTORY), [term])
  const rank = new Map(found.map(([handle], index) => [handle, index]))
  const visible = found.filter(
    ([handle, entry]) => network.includes(hasNetwork(handle, entry) ? 'with' : 'without') && matchesSources(entry.sources, sources),
  )
  const withoutNetwork = DIRECTORY.filter(([handle, entry]) => !hasNetwork(handle, entry)).length
  const groups = ROLE_GROUP_ORDER.map((role) => ({
    role,
    people: visible
      .filter(([, entry]) => rolesOf(entry).includes(role))
      .sort(([a, x], [b, y]) =>
        term
          ? (rank.get(a) ?? 0) - (rank.get(b) ?? 0)
          : sort === 'name'
            ? displayName(a, x).localeCompare(displayName(b, y), 'pt')
            : sort === 'events'
              ? (y.eventCount ?? 0) - (x.eventCount ?? 0) || a.localeCompare(b)
              : y.lastSeen.localeCompare(x.lastSeen) || a.localeCompare(b),
      ),
  })).filter(({ people }) => people.length > 0)
  // Atalho dos grupos: rola suave até o grupo, descontando o header e a barra presa, e o título pisca.
  const toolbar = useRef<HTMLDivElement>(null)
  const [flash, setFlash] = useState<{ role: Role; at: number }>()
  const jumpTo = (event: MouseEvent, role: Role) => {
    const target = document.getElementById(`grupo-${role}`)
    if (!target) return
    event.preventDefault()
    // Onde a barra termina depois de presa (no topo da página ela ainda está mais abaixo): o "top" dela + a altura.
    const bar = toolbar.current
    const covered = bar ? parseFloat(getComputedStyle(bar).top) + bar.offsetHeight + 12 : 0
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    window.scrollTo({ top: window.scrollY + target.getBoundingClientRect().top - covered, behavior: reduce ? 'auto' : 'smooth' })
    history.replaceState(null, '', `#grupo-${role}`)
    setFlash({ role, at: event.timeStamp })
  }
  const withPhoto = DIRECTORY.filter(([, entry]) => entry.photo).length

  return (
    <section className="mx-auto max-w-6xl space-y-4">
      <BackToLab />
      <Card className="space-y-3">
        <h2 className="text-lg font-semibold">Pessoas</h2>
        <p className="text-sm text-fg-muted">
          Quem é citado nos eventos: <code className="rounded bg-surface-muted px-1">src/content/promoters.json</code>, atualizado todo dia
          pela Action <em>Update data</em> (ou <code className="rounded bg-surface-muted px-1">pnpm promoters:update</code>). À mão:{' '}
          <code className="rounded bg-surface-muted px-1">name</code>, <code className="rounded bg-surface-muted px-1">djName</code> (nome
          de DJ, se for outro), <code className="rounded bg-surface-muted px-1">role</code>,{' '}
          <code className="rounded bg-surface-muted px-1">otherRoles</code>, redes,{' '}
          <code className="rounded bg-surface-muted px-1">notLinks</code> (links que não são da pessoa),{' '}
          <code className="rounded bg-surface-muted px-1">aliases</code> e <code className="rounded bg-surface-muted px-1">photo</code>{' '}
          (caminho em <code className="rounded bg-surface-muted px-1">public/</code> ou URL); o script não apaga nem sobrescreve.{' '}
          {DIRECTORY.length} pessoas, {withPhoto} com foto. Clique numa pessoa para ver os detalhes.
        </p>
      </Card>

      {/* Busca, filtro e atalhos ficam presos abaixo do header ao rolar. */}
      <div
        ref={toolbar}
        className="sticky top-[calc(3.5rem+env(safe-area-inset-top))] z-[5] -mx-4 space-y-3 border-b-2 border-border bg-bg px-4 py-3 md:-mx-6 md:px-6"
      >
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Buscar @, nome, estilo ou local"
          aria-label="Buscar @, nome, estilo ou local"
          className="h-11 w-full rounded-lg border border-border bg-surface px-3 text-sm"
        />
        <div className="flex items-center gap-3">
          <ToggleGroup
            label="Redes"
            look="buttons"
            hideLabel
            alternate
            className="min-w-0 flex-1 flex-nowrap! sm:flex-none [&_button]:px-2 [&_button]:whitespace-nowrap sm:[&_button]:px-3"
            options={[
              { value: 'with', label: `Com Link (${DIRECTORY.length - withoutNetwork})` },
              { value: 'without', label: `Sem Link (${withoutNetwork})` },
            ]}
            selected={network}
            onChange={setNetwork}
          />
          <SortMenu value={sort} onChange={setSort} disabled={!!term} />
        </div>
        <nav aria-label="Grupos" className="flex flex-wrap gap-x-4 gap-y-1 text-sm">
          {groups.map(({ role, people }) => (
            <a
              key={role}
              href={`#grupo-${role}`}
              onClick={(event) => jumpTo(event, role)}
              className="font-medium text-brand hover:underline"
            >
              {ROLE_GROUP_TITLE[role]} ({people.length})
            </a>
          ))}
        </nav>
      </div>

      {DUPLICATES.length > 0 && <Duplicates onOpen={open} />}

      {groups.map(({ role, people }) => (
        <section key={role} id={`grupo-${role}`} aria-labelledby={`grupo-${role}-title`} className="scroll-mt-20 space-y-2">
          <h3
            key={flash?.role === role ? flash.at : undefined}
            id={`grupo-${role}-title`}
            className={`-mx-2 rounded-lg px-2 text-lg font-semibold ${flash?.role === role ? 'motion-safe:animate-[anchor-flash_1.2s_ease-out]' : ''}`}
          >
            {ROLE_GROUP_TITLE[role]} <span className="text-sm font-normal text-fg-muted">({people.length})</span>
          </h3>
          <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {people.map(([handle, entry]) => (
              <li key={handle} className="min-w-0">
                <PersonCard handle={handle} entry={entry} query={term} onOpen={() => open(handle)} />
              </li>
            ))}
          </ul>
        </section>
      ))}
      {groups.length === 0 && <p className="text-sm text-fg-muted">Ninguém com esses filtros.</p>}

      <SourceFilter all={ALL_SOURCES} selected={sources} onChange={setSources} />

      {opened && openedEntry && (
        <PersonDrawer
          key={opened}
          handle={opened}
          entry={openedEntry}
          onClose={close}
          openedEvent={openedEvent}
          onOpenEvent={openEvent}
          onCloseEvent={closeEvent}
        />
      )}
    </section>
  )
}

/**
 * Perfis quase iguais (erro de digitação no calendário), antes da lista: cada par lado a lado, com as
 * letras diferentes em destaque e as redes de cada um, para comparar. Fecha e abre (aberto no começo).
 */
function Duplicates({ onOpen }: { onOpen: (handle: string) => void }) {
  return (
    <details open className="group rounded-2xl border-2 border-b-4 border-amber-400/70 bg-amber-400/10 p-4">
      <summary className="flex cursor-pointer list-none items-center gap-2 text-lg font-semibold [&::-webkit-details-marker]:hidden">
        <CaretRightIcon weight="bold" className="size-4 transition group-open:rotate-90 motion-reduce:transition-none" aria-hidden="true" />
        Possíveis duplicados <span className="text-sm font-normal text-fg-muted">({DUPLICATES.length})</span>
      </summary>
      <p className="mt-2 text-sm text-fg-muted">
        Grafias quase iguais, provavelmente erro de digitação no calendário. Se forem o mesmo perfil, acrescente a errada em{' '}
        <code className="rounded bg-surface-muted px-1">aliases</code> do perfil certo: no próximo{' '}
        <code className="rounded bg-surface-muted px-1">pnpm promoters:update</code> as duas viram uma.
      </p>
      <ul className="mt-3 space-y-3">
        {DUPLICATES.map(([a, b]) => {
          const [left, right] = charDiff(a, b)
          return (
            <li key={`${a}|${b}`}>
              {/* Um card por par: os dois perfis lado a lado (um embaixo do outro no celular). */}
              <Card className="grid gap-4 sm:grid-cols-2 sm:gap-0 sm:divide-x-2 sm:divide-border">
                <DuplicateSide handle={a} parts={left} onOpen={onOpen} className="sm:pr-4" />
                <DuplicateSide
                  handle={b}
                  parts={right}
                  onOpen={onOpen}
                  className="border-t-2 border-border pt-4 sm:border-t-0 sm:pt-0 sm:pl-4"
                />
              </Card>
            </li>
          )
        })}
      </ul>
    </details>
  )
}

/** Um lado do par: o @ com as letras diferentes marcadas, nome, papel, local, último evento e redes. */
function DuplicateSide({
  handle,
  parts,
  onOpen,
  className = '',
}: {
  handle: string
  parts: DiffPart[]
  onOpen: (handle: string) => void
  className?: string
}) {
  const entry = BY_HANDLE.get(handle)
  if (!entry) return null
  return (
    <div className={`flex min-w-0 flex-col gap-2 ${className}`}>
      <div className="flex items-start gap-3">
        <Avatar handle={handle} entry={entry} />
        <div className="min-w-0 flex-1 space-y-0.5">
          <p className="font-mono text-base font-semibold break-all">
            @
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
          {entry.name && <p className="truncate text-sm">{entry.name}</p>}
          <div className="flex flex-wrap items-center gap-1 text-xs text-fg-muted">
            {rankedRoles(entry).map((role) => (
              <RoleTag key={role} role={role} />
            ))}
            {entry.venues[0] && <span className="truncate">{entry.venues[0]}</span>}
            {entry.lastSeen && <span className="tabular-nums">· {entry.lastSeen.split('-').reverse().join('/')}</span>}
          </div>
        </div>
      </div>
      <SocialLinks entry={entry} />
      <button type="button" onClick={() => onOpen(handle)} className={buttonClassName('ghost', 'mt-auto h-9 w-full text-xs')}>
        Ver detalhes
      </button>
    </div>
  )
}

/** Cartão de uma pessoa: um botão que abre os detalhes no drawer. */
function PersonCard({ handle, entry, query, onOpen }: { handle: string; entry: PromoterEntry; query: string; onOpen: () => void }) {
  const named = isNamedKey(handle)
  const genres = entry.genres.filter(isGenre).slice(0, 3)
  return (
    <button
      type="button"
      onClick={onOpen}
      aria-haspopup="dialog"
      className="block h-full w-full cursor-pointer rounded-2xl text-left transition hover:-translate-y-0.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand motion-reduce:hover:translate-y-0"
    >
      <Card className="flex h-full items-start gap-3 hover:border-brand">
        <Avatar handle={handle} entry={entry} />
        <div className="min-w-0 flex-1 space-y-1">
          <div className="flex items-center gap-2">
            <p className={`min-w-0 truncate font-semibold ${named ? '' : 'text-brand'}`}>
              {named ? (
                <Highlight text={entry.name ?? ''} query={query} />
              ) : (
                <>
                  @<Highlight text={handle} query={query} />
                </>
              )}
            </p>
            {/* Quantos eventos a pessoa tem (eventCount, do promoters:update). */}
            <span
              title={`${entry.eventCount ?? 0} ${entry.eventCount === 1 ? 'evento' : 'eventos'}`}
              className="ml-auto shrink-0 rounded-full bg-brand/15 px-2 py-0.5 text-xs font-semibold text-brand tabular-nums"
            >
              {entry.eventCount ?? 0}
              <span className="sr-only"> {entry.eventCount === 1 ? 'evento' : 'eventos'}</span>
            </span>
          </div>
          {entry.name && !named && (
            <p className="truncate text-sm">
              <Highlight text={entry.name} query={query} />
            </p>
          )}
          {/* Papéis, do mais importante (professor) para o menos. */}
          <div className="flex flex-wrap gap-1">
            {rankedRoles(entry).map((role) => (
              <RoleTag key={role} role={role} />
            ))}
          </div>
          {entry.venues[0] && (
            <p className="truncate text-xs text-fg-muted">
              <Highlight text={entry.venues.slice(0, 2).join(' · ')} query={query} />
            </p>
          )}
          {genres.length > 0 && (
            <div className="flex flex-wrap gap-1 pt-1">
              {genres.map((genre) => (
                // Estilo que combina com a busca: contorno âmbar no chip.
                <span
                  key={genre}
                  className={hasMatch(genre, query) ? 'rounded-xl ring-2 ring-amber-400 ring-offset-1 ring-offset-surface' : ''}
                >
                  <Chip genre={genre} />
                </span>
              ))}
            </div>
          )}
          <SocialIcons entry={entry} />
        </div>
      </Card>
    </button>
  )
}

const SORT_LABEL: Record<Sort, string> = { lastSeen: 'Recentes', events: 'Mais eventos', name: 'A–Z' }

/**
 * Botão de ordenar (Recentes ou A–Z), na altura do grupo de redes: abre um menu com as duas opções.
 * Com busca, desligado: a ordem é a da busca.
 */
function SortMenu({ value, onChange, disabled }: { value: Sort; onChange: (value: Sort) => void; disabled: boolean }) {
  const [open, setOpen] = useState(false)
  const box = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!open) return
    const outside = (event: PointerEvent) => {
      if (!box.current?.contains(event.target as Node)) setOpen(false)
    }
    const escape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false)
    }
    document.addEventListener('pointerdown', outside)
    document.addEventListener('keydown', escape)
    return () => {
      document.removeEventListener('pointerdown', outside)
      document.removeEventListener('keydown', escape)
    }
  }, [open])
  const label = disabled ? 'Ordem da busca' : `Ordenar: ${SORT_LABEL[value]}`
  return (
    <div ref={box} className="relative rounded-2xl border-2 border-b-4 border-border bg-surface p-1">
      <button
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={label}
        title={label}
        disabled={disabled}
        onClick={() => setOpen((current) => !current)}
        className="inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-xl px-3 text-sm font-bold text-fg-muted transition hover:bg-surface-muted hover:text-fg focus-visible:outline-2 focus-visible:outline-brand disabled:cursor-default disabled:opacity-50 disabled:hover:bg-transparent"
      >
        <SortAscendingIcon weight="bold" className="size-5" aria-hidden="true" />
        <span className="max-sm:sr-only">{disabled ? 'Busca' : SORT_LABEL[value]}</span>
      </button>
      {open && (
        <div
          role="menu"
          aria-label="Ordenar"
          className="absolute top-full right-0 z-20 mt-2 min-w-40 rounded-xl border-2 border-border bg-surface p-1 shadow-md"
        >
          {(Object.keys(SORT_LABEL) as Sort[]).map((option) => (
            <button
              key={option}
              type="button"
              role="menuitemradio"
              aria-checked={option === value}
              onClick={() => {
                onChange(option)
                setOpen(false)
              }}
              className={`flex h-10 w-full cursor-pointer items-center gap-2 rounded-lg px-3 text-left text-sm font-bold ${
                option === value ? 'bg-brand/15 text-brand' : 'text-fg-muted hover:bg-surface-muted hover:text-fg'
              }`}
            >
              <CheckIcon weight="bold" className={`size-4 ${option === value ? '' : 'invisible'}`} aria-hidden="true" />
              {SORT_LABEL[option]}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
