import { type MouseEvent, useMemo, useRef, useState } from 'react'
import { Card } from '../../../components/ui/Card'
import { Highlight } from '../../../components/ui/Highlight'
import { Segmented } from '../../../components/ui/Segmented'
import { Chip } from '../../../components/ui/Chip'
import { genreColorClasses } from '../../../components/ui/genreColors'
import promoters from '../../../content/promoters.json'
import { type Genre, GENRES } from '../../../domain/genres'
import { isNamedKey, type PromoterDirectory, type PromoterEntry, rolesOf } from '../../../domain/promoterDirectory'
import type { Role } from '../../../domain/promoters'
import { createSearch, hasMatch } from '../../../lib/search'
import { BackToLab } from '../components/BackToLab'
import { ROLE_GROUP_ORDER, ROLE_GROUP_TITLE } from './roleLabels'

const DIRECTORY = Object.entries(promoters as unknown as PromoterDirectory)

const isGenre = (value: string): value is Genre => (GENRES as readonly string[]).includes(value)

/** "promoters/x.webp" (em public/) ou URL completa. */
const photoUrl = (photo: string) => (/^https?:\/\//.test(photo) ? photo : `${import.meta.env.BASE_URL}${photo}`)

/** Duas letras do nome, ou do @ ("dale.eventss" → "DE"). */
function initials(handle: string, name?: string): string {
  const words = (name ?? handle).split(/[\s._-]+/).filter((word) => /\p{L}/u.test(word))
  return (
    words
      .slice(0, 2)
      .map((word) => word.match(/\p{L}/u)?.[0] ?? '')
      .join('') || handle.slice(0, 2)
  ).toUpperCase()
}

/** Tem alguma rede: um @ (o Instagram) ou outra rede gravada. Quem é citado só pelo nome costuma não ter. */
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

type NetworkFilter = 'all' | 'with' | 'without'

const hasNetwork = (handle: string, entry: PromoterEntry) => !isNamedKey(handle) || Object.values(entry.socials).some(Boolean)

/**
 * Pessoas (/lab/people): todo mundo de
 * src/content/promoters.json separado por papel (promotores, professores, DJs, locais, outros), com a
 * foto (campo `photo`, à mão) ou as iniciais, e o @ com link para o Instagram. Filtro por rede: todos, com
 * rede (@ ou outra) ou só o nome (citados sem @, sem rede).
 */
export default function People() {
  const [search, setSearch] = useState('')
  const [network, setNetwork] = useState<NetworkFilter>('all')
  const term = search.trim()

  // Busca igual à do @ no editor; com texto, a ordem é a da busca (a mais parecida primeiro).
  const found = useMemo(() => (term ? searchDirectory(term) : DIRECTORY), [term])
  const rank = new Map(found.map(([handle], index) => [handle, index]))
  const visible = found.filter(([handle, entry]) => network === 'all' || (network === 'with') === hasNetwork(handle, entry))
  const withoutNetwork = DIRECTORY.filter(([handle, entry]) => !hasNetwork(handle, entry)).length
  const groups = ROLE_GROUP_ORDER.map((role) => ({
    role,
    people: visible
      .filter(([, entry]) => rolesOf(entry).includes(role))
      .sort(([a, x], [b, y]) =>
        term ? (rank.get(a) ?? 0) - (rank.get(b) ?? 0) : y.lastSeen.localeCompare(x.lastSeen) || a.localeCompare(b),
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
          Perfis citados nos eventos (src/content/promoters.json), separados por papel, dos mais recentes para os mais antigos.{' '}
          {DIRECTORY.length} perfis, {withPhoto} com foto. Foto: campo <code className="rounded bg-surface-muted px-1">photo</code> do
          perfil, com um caminho em <code className="rounded bg-surface-muted px-1">public/</code> (ex.: promoters/perfil.webp) ou uma URL.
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
        <Segmented
          label="Redes"
          className="[&_button]:whitespace-nowrap"
          options={[
            { value: 'all', label: `Todos (${DIRECTORY.length})` },
            { value: 'with', label: `Com rede (${DIRECTORY.length - withoutNetwork})` },
            { value: 'without', label: `Só o nome (${withoutNetwork})` },
          ]}
          value={network}
          onChange={setNetwork}
        />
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
                <PersonCard handle={handle} entry={entry} query={term} />
              </li>
            ))}
          </ul>
        </section>
      ))}
    </section>
  )
}

function PersonCard({ handle, entry, query }: { handle: string; entry: PromoterEntry; query: string }) {
  const named = isNamedKey(handle)
  const instagram = entry.socials.instagram ?? `https://www.instagram.com/${handle}/`
  const genres = entry.genres.filter(isGenre).slice(0, 3)
  return (
    <Card className="flex h-full items-start gap-3">
      <Avatar handle={handle} entry={entry} />
      <div className="min-w-0 flex-1 space-y-1">
        {named ? (
          // Citado só pelo nome, sem perfil.
          <p className="truncate font-semibold">
            <Highlight text={entry.name ?? ''} query={query} />
          </p>
        ) : (
          <a href={instagram} target="_blank" rel="noreferrer" className="block truncate font-semibold text-brand hover:underline">
            @<Highlight text={handle} query={query} />
          </a>
        )}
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
  )
}

/** Foto do perfil; sem foto (ou se não carregar), as iniciais na cor do estilo principal. */
function Avatar({ handle, entry }: { handle: string; entry: PromoterEntry }) {
  const [failed, setFailed] = useState(false)
  const genre = entry.genres.find(isGenre)
  if (entry.photo && !failed) {
    return (
      <img
        src={photoUrl(entry.photo)}
        alt=""
        width={56}
        height={56}
        loading="lazy"
        onError={() => setFailed(true)}
        className="size-14 shrink-0 rounded-full border border-border object-cover"
      />
    )
  }
  return (
    <span
      aria-hidden="true"
      className={`inline-flex size-14 shrink-0 items-center justify-center rounded-full text-base font-semibold ${
        genre ? genreColorClasses(genre) : 'bg-surface-muted text-fg-muted'
      }`}
    >
      {initials(handle, entry.name)}
    </span>
  )
}
