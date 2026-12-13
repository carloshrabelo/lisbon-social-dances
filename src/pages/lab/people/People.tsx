import { type MouseEvent, useMemo, useRef, useState } from 'react'
import { useSearchParams } from 'react-router'
import { Card } from '../../../components/ui/Card'
import { Chip } from '../../../components/ui/Chip'
import { Highlight } from '../../../components/ui/Highlight'
import { Segmented } from '../../../components/ui/Segmented'
import promoters from '../../../content/promoters.json'
import { isNamedKey, type PromoterDirectory, type PromoterEntry, rolesOf, similarHandles } from '../../../domain/promoterDirectory'
import type { Role } from '../../../domain/promoters'
import { createSearch, hasMatch } from '../../../lib/search'
import { BackToLab } from '../components/BackToLab'
import { ToggleGroup } from '../components/ToggleGroup'
import { PersonDrawer } from './PersonDrawer'
import { isGenre } from '../../../domain/genres'
import { Avatar } from './personParts'
import { ROLE_GROUP_ORDER, ROLE_GROUP_TITLE } from './roleLabels'
import { RoleTag } from './roles'

const DIRECTORY = Object.entries(promoters as unknown as PromoterDirectory)
const BY_HANDLE = new Map(DIRECTORY)
const GENRE_OPTIONS = [...new Set(DIRECTORY.flatMap(([, entry]) => entry.genres))].sort((a, b) => a.localeCompare(b, 'pt'))
const DUPLICATES = similarHandles(DIRECTORY.map(([handle]) => handle))

type Sort = 'lastSeen' | 'name'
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
 * Envolvidos (/lab/people): todo mundo de src/content/promoters.json (atualizado todo dia pela Action
 * "Update data"), separado por papel, com foto (campo `photo`, à mão) ou as iniciais. Busca igual à do @ do
 * editor, filtros por rede e estilo, ordem (recentes ou A–Z) e os possíveis duplicados. Clicar numa pessoa
 * abre os detalhes num drawer (redes, grafias, locais, estilos, último evento); a pessoa aberta fica na URL
 * (?p=…), então voltar fecha o drawer.
 */
export default function People() {
  const [search, setSearch] = useState('')
  const [network, setNetwork] = useState<readonly NetworkKind[]>(['with', 'without'])
  const [genre, setGenre] = useState('')
  const [sort, setSort] = useState<Sort>('lastSeen')
  const [params, setParams] = useSearchParams()
  const opened = params.get('p')
  const openedEntry = opened ? BY_HANDLE.get(opened) : undefined
  const open = (handle: string) =>
    setParams((current) => {
      const next = new URLSearchParams(current)
      next.set('p', handle)
      return next
    })
  const close = () => {
    // Abriu pela lista: voltar no histórico (o "voltar" do navegador faz o mesmo). Link direto: tira o ?p=.
    if (window.history.state?.idx > 0) window.history.back()
    else
      setParams(
        (current) => {
          const next = new URLSearchParams(current)
          next.delete('p')
          return next
        },
        { replace: true },
      )
  }
  const term = search.trim()

  // Busca igual à do @ no editor; com texto, a ordem é a da busca (a mais parecida primeiro).
  const found = useMemo(() => (term ? searchDirectory(term) : DIRECTORY), [term])
  const rank = new Map(found.map(([handle], index) => [handle, index]))
  const visible = found.filter(
    ([handle, entry]) => network.includes(hasNetwork(handle, entry) ? 'with' : 'without') && (!genre || entry.genres.includes(genre)),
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
        <h2 className="text-lg font-semibold">Envolvidos</h2>
        <p className="text-sm text-fg-muted">
          Quem é citado nos eventos: <code className="rounded bg-surface-muted px-1">src/content/promoters.json</code>, atualizado todo dia
          pela Action <em>Update data</em> (ou <code className="rounded bg-surface-muted px-1">pnpm promoters:update</code>). À mão:{' '}
          <code className="rounded bg-surface-muted px-1">name</code>, <code className="rounded bg-surface-muted px-1">role</code>,{' '}
          <code className="rounded bg-surface-muted px-1">otherRoles</code>, redes,{' '}
          <code className="rounded bg-surface-muted px-1">aliases</code> e <code className="rounded bg-surface-muted px-1">photo</code>{' '}
          (caminho em <code className="rounded bg-surface-muted px-1">public/</code> ou URL); o script não apaga nem sobrescreve.{' '}
          {DIRECTORY.length} pessoas, {withPhoto} com foto. Clique numa pessoa para ver os detalhes.
        </p>
        {DUPLICATES.length > 0 && <Duplicates onOpen={open} />}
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
        <div className="flex flex-wrap items-center gap-3">
          <ToggleGroup
            label="Redes"
            look="buttons"
            className="[&_button]:whitespace-nowrap"
            options={[
              { value: 'with', label: `Com rede (${DIRECTORY.length - withoutNetwork})` },
              { value: 'without', label: `Só o nome (${withoutNetwork})` },
            ]}
            selected={network}
            onChange={setNetwork}
          />
          <select
            value={genre}
            onChange={(e) => setGenre(e.target.value)}
            aria-label="Estilo"
            className="h-11 rounded-lg border border-border bg-surface px-3 text-sm"
          >
            <option value="">Todos os estilos</option>
            {GENRE_OPTIONS.map((value) => (
              <option key={value} value={value}>
                {value}
              </option>
            ))}
          </select>
          {/* Com busca, a ordem é a da busca. */}
          {!term && (
            <Segmented
              label="Ordenar por"
              className="[&_button]:whitespace-nowrap"
              options={[
                { value: 'lastSeen', label: 'Recentes' },
                { value: 'name', label: 'A–Z' },
              ]}
              value={sort}
              onChange={setSort}
            />
          )}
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

      {opened && openedEntry && <PersonDrawer key={opened} handle={opened} entry={openedEntry} onClose={close} />}
    </section>
  )
}

/** Perfis quase iguais (erro de digitação no calendário): cada lado abre os detalhes. */
function Duplicates({ onOpen }: { onOpen: (handle: string) => void }) {
  return (
    <details className="rounded-xl border-2 border-border p-3 text-sm">
      <summary className="cursor-pointer font-semibold">Possíveis duplicados ({DUPLICATES.length})</summary>
      <p className="mt-2 text-fg-muted">
        Se forem o mesmo perfil, acrescente a grafia errada em <code className="rounded bg-surface-muted px-1">aliases</code> do perfil
        certo: no próximo <code className="rounded bg-surface-muted px-1">pnpm promoters:update</code> as duas entradas viram uma.
      </p>
      <ul className="mt-2 space-y-1">
        {DUPLICATES.map(([a, b]) => (
          <li key={`${a}|${b}`} className="flex flex-wrap items-center gap-x-2">
            {[a, b].map((handle, index) => (
              <span key={handle} className="inline-flex items-center gap-1">
                {index > 0 && <span className="mr-1 text-fg-muted">×</span>}
                <button type="button" onClick={() => onOpen(handle)} className="cursor-pointer font-medium text-brand hover:underline">
                  @{handle}
                </button>
                <RoleTag role={BY_HANDLE.get(handle)?.role ?? 'other'} />
                <span className="text-xs text-fg-muted">{BY_HANDLE.get(handle)?.venues[0] ?? ''}</span>
              </span>
            ))}
          </li>
        ))}
      </ul>
    </details>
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
          <p className={`truncate font-semibold ${named ? '' : 'text-brand'}`}>
            {named ? (
              <Highlight text={entry.name ?? ''} query={query} />
            ) : (
              <>
                @<Highlight text={handle} query={query} />
              </>
            )}
          </p>
          {entry.name && !named && (
            <p className="truncate text-sm">
              <Highlight text={entry.name} query={query} />
            </p>
          )}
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
        </div>
      </Card>
    </button>
  )
}
