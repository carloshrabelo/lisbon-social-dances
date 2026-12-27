import {
  CodeIcon,
  CodeSimpleIcon,
  ListBulletsIcon,
  MapPinIcon,
  ListNumbersIcon,
  QuotesIcon,
  SmileyIcon,
  TagIcon,
  UserIcon,
  TextBIcon,
  TextItalicIcon,
  TextStrikethroughIcon,
  type Icon,
} from '@phosphor-icons/react'
import { type ReactNode, useCallback, useRef, useState } from 'react'
import { useDismiss } from '../components/useDismiss'
import { type Person, suggestPeople } from './mentions'
import { type PersonPrefix, prefixForRole } from './personPrefix'
import { PeopleList, PrefixPicker } from './PeopleList'
import { StyleChoices } from './StyleChoices'
import { KNOWN_VENUES, searchVenues } from './venueSearch'
import { matchingGroups } from './styleTags'
import type { InlineFormat, LineFormat } from './whatsappFormat'
import { track } from '../../../analytics/track'

type Props = {
  onInline: (format: InlineFormat) => void
  onLines: (format: LineFormat) => void
  onEmoji: (emoji: string) => void
  /** Estilo escolhido: vira chip no cursor da descrição. */
  onStyle: (tag: string) => void
  /** Pessoa escolhida: o @ dela no cursor, com o prefixo do papel ("DJ @x"). */
  onPerson: (person: Person, prefix: PersonPrefix) => void
  /** Local escolhido: a linha do 📍. */
  onVenue: (venue: string) => void
}

const INLINE: { format: InlineFormat; Icon: Icon; label: string }[] = [
  { format: 'bold', Icon: TextBIcon, label: 'Negrito: *texto* (Ctrl+B)' },
  { format: 'italic', Icon: TextItalicIcon, label: 'Itálico: _texto_ (Ctrl+I)' },
  { format: 'strike', Icon: TextStrikethroughIcon, label: 'Riscado: ~texto~' },
  { format: 'mono', Icon: CodeIcon, label: 'Monoespaçado: ```texto```' },
  { format: 'code', Icon: CodeSimpleIcon, label: 'Código: `texto`' },
]

const LINES: { format: LineFormat; Icon: Icon; label: string }[] = [
  { format: 'bullet', Icon: ListBulletsIcon, label: 'Lista: - item' },
  { format: 'numbered', Icon: ListNumbersIcon, label: 'Lista numerada: 1. item' },
  { format: 'quote', Icon: QuotesIcon, label: 'Citação: > texto' },
]

/** Emojis comuns nas descrições de eventos, por grupo, com o nome no tooltip. */
const EMOJIS: { group: string; items: [emoji: string, name: string][] }[] = [
  {
    group: 'Informações',
    items: [
      ['📍', 'Local'],
      ['📅', 'Data'],
      ['🗓️', 'Calendário'],
      ['⏰', 'Horário'],
      ['🕘', 'Hora'],
      ['🎟️', 'Entrada'],
      ['💶', 'Preço'],
      ['💳', 'Pagamento'],
      ['📞', 'Telefone'],
      ['📲', 'Contato'],
      ['ℹ️', 'Informação'],
      ['⚠️', 'Atenção'],
      ['👉', 'Apontar'],
      ['✅', 'Confirmado'],
      ['❌', 'Cancelado'],
      ['🔗', 'Link'],
    ],
  },
  {
    group: 'Dança e música',
    items: [
      ['💃', 'Dançarina'],
      ['🕺', 'Dançarino'],
      ['👯', 'Dançar juntos'],
      ['🎶', 'Música'],
      ['🎵', 'Nota'],
      ['🎧', 'DJ'],
      ['🎤', 'Microfone'],
      ['🥁', 'Percussão'],
      ['🎷', 'Saxofone'],
      ['🎸', 'Violão'],
      ['🪗', 'Sanfona'],
      ['🎺', 'Trompete'],
      ['👟', 'Sapato'],
      ['👠', 'Salto'],
      ['🏫', 'Aula'],
      ['👨‍🏫', 'Professor'],
    ],
  },
  {
    group: 'Clima',
    items: [
      ['🔥', 'Fogo'],
      ['✨', 'Brilho'],
      ['🎉', 'Festa'],
      ['🥳', 'Comemoração'],
      ['❤️', 'Coração'],
      ['😍', 'Amei'],
      ['🙌', 'Mãos'],
      ['👏', 'Palmas'],
      ['⭐', 'Estrela'],
      ['🌙', 'Noite'],
      ['☀️', 'Sol'],
      ['🌴', 'Tropical'],
      ['🍷', 'Vinho'],
      ['🍹', 'Drink'],
      ['🍺', 'Cerveja'],
      ['🍽️', 'Jantar'],
    ],
  },
  {
    group: 'Bandeiras',
    items: [
      ['🇵🇹', 'Portugal'],
      ['🇧🇷', 'Brasil'],
      ['🇨🇺', 'Cuba'],
      ['🇩🇴', 'República Dominicana'],
      ['🇦🇷', 'Argentina'],
      ['🇨🇻', 'Cabo Verde'],
      ['🇦🇴', 'Angola'],
      ['🇪🇸', 'Espanha'],
      ['🇺🇸', 'Estados Unidos'],
      ['🇬🇧', 'Reino Unido'],
      ['🇫🇷', 'França'],
      ['🇨🇴', 'Colômbia'],
    ],
  },
]

const TOOL =
  'inline-flex h-9 min-w-9 shrink-0 cursor-pointer items-center justify-center rounded-lg text-muted-foreground transition hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-primary'

/** Não tira o foco (nem a seleção) da descrição ao clicar num botão. */
const keepSelection = (event: { preventDefault: () => void }) => event.preventDefault()

/**
 * Barra de formatação, presa no alto da caixa da descrição, no padrão do WhatsApp (de onde vem a maioria dos
 * eventos): negrito, itálico, riscado, monoespaçado, código, listas e citação, cada botão com a sintaxe no tooltip;
 * os estilos, as pessoas e os locais que temos (viram chip no cursor) e os emojis mais usados.
 */
export function FormatToolbar({ onInline, onLines, onEmoji, onStyle, onPerson, onVenue }: Props) {
  return (
    <div
      role="toolbar"
      aria-label="Formatação (WhatsApp)"
      className="relative flex flex-wrap items-center gap-0.5 rounded-t-lg border-b border-border bg-muted/50 px-1 py-0.5"
    >
      {INLINE.map(({ format, Icon, label }) => (
        <button
          key={format}
          {...track('new.format', format)}
          type="button"
          title={label}
          aria-label={label}
          onMouseDown={keepSelection}
          onClick={() => onInline(format)}
          className={TOOL}
        >
          <Icon weight="bold" className="size-5" aria-hidden="true" />
        </button>
      ))}
      <Divider />
      {LINES.map(({ format, Icon, label }) => (
        <button
          key={format}
          {...track('new.format', format)}
          type="button"
          title={label}
          aria-label={label}
          onMouseDown={keepSelection}
          onClick={() => onLines(format)}
          className={TOOL}
        >
          <Icon weight="bold" className="size-5" aria-hidden="true" />
        </button>
      ))}
      <Divider />
      <Popover label="Estilos" icon={<TagIcon weight="bold" className="size-5" aria-hidden="true" />} showLabel>
        {(close) => <StylesPanel onPick={(tag) => (onStyle(tag), close())} />}
      </Popover>
      <Popover label="Pessoas" icon={<UserIcon weight="bold" className="size-5" aria-hidden="true" />} showLabel>
        {(close) => <PeoplePanel onPick={(person, prefix) => (onPerson(person, prefix), close())} />}
      </Popover>
      <Popover label="Local" icon={<MapPinIcon weight="bold" className="size-5" aria-hidden="true" />} showLabel>
        {(close) => <VenuePanel onPick={(venue) => (onVenue(venue), close())} />}
      </Popover>
      <Popover label="Emojis" icon={<SmileyIcon weight="bold" className="size-5" aria-hidden="true" />}>
        {() => (
          <div className="max-h-72 overflow-y-auto">
            {EMOJIS.map(({ group, items }) => (
              <section key={group} aria-label={group} className="pb-1">
                <h3 className="px-1 pb-1 text-xs font-semibold tracking-wide text-muted-foreground uppercase">{group}</h3>
                <div className="grid grid-cols-8 gap-0.5">
                  {items.map(([emoji, name]) => (
                    <button
                      key={emoji}
                      {...track('new.emoji')}
                      type="button"
                      title={name}
                      aria-label={name}
                      onMouseDown={keepSelection}
                      onClick={() => onEmoji(emoji)}
                      className="flex size-8 cursor-pointer items-center justify-center rounded-lg text-xl hover:bg-muted focus-visible:outline-2 focus-visible:outline-primary"
                    >
                      {emoji}
                    </button>
                  ))}
                </div>
              </section>
            ))}
          </div>
        )}
      </Popover>
    </div>
  )
}

const Divider = () => <span aria-hidden="true" className="mx-1 h-5 w-px bg-border" />

/** Botão da barra que abre um painel logo abaixo; fecha ao tocar fora ou com Esc. */
function Popover({
  label,
  icon,
  showLabel,
  children,
}: {
  label: string
  icon: ReactNode
  showLabel?: boolean
  children: (close: () => void) => ReactNode
}) {
  const [open, setOpen] = useState(false)
  const box = useRef<HTMLDivElement>(null)
  const close = useCallback(() => setOpen(false), [])
  useDismiss(open, box, close)
  return (
    // Sem "relative": o painel abre logo abaixo da barra inteira (a barra é a referência), na largura dela.
    <div ref={box}>
      <button
        {...track('new.panel', label)}
        type="button"
        title={label}
        aria-label={label}
        aria-haspopup="dialog"
        aria-expanded={open}
        onMouseDown={keepSelection}
        onClick={() => setOpen((current) => !current)}
        className={`${TOOL} gap-1 px-2 ${open ? 'bg-muted text-primary-ink' : ''}`}
      >
        {icon}
        {showLabel && <span className="text-sm font-semibold max-sm:sr-only">{label}</span>}
      </button>
      {open && (
        <div
          role="dialog"
          aria-label={label}
          className="absolute inset-x-0 top-full z-40 rounded-b-lg border-y border-border bg-card p-2 shadow-md"
        >
          {children(close)}
        </div>
      )}
    </div>
  )
}

/** Busca e lista dos estilos que temos (as mesmas do chip de estilo). */
function StylesPanel({ onPick }: { onPick: (tag: string) => void }) {
  const [query, setQuery] = useState('')
  const groups = matchingGroups(query)
  return (
    <div className="space-y-2">
      <input
        // oxlint-disable-next-line jsx-a11y/no-autofocus -- o painel abre pelo botão: o foco vai para a busca
        autoFocus
        value={query}
        onChange={(event) => setQuery(event.target.value)}
        onKeyDown={(event) => {
          if (event.key !== 'Enter') return
          event.preventDefault()
          const first = groups[0]?.tags[0]
          if (first) onPick(first)
        }}
        placeholder="Filtrar estilos"
        aria-label="Filtrar estilos"
        className="h-9 w-full rounded-lg border border-border bg-card px-2 text-sm"
      />
      <StyleChoices groups={groups} onPick={onPick} />
    </div>
  )
}

/** Campo de busca dos painéis: ↑/↓ andam na lista, Enter escolhe (a primeira, se nenhuma foi marcada). */
function SearchField({
  label,
  value,
  onChange,
  count,
  active,
  onActive,
  onEnter,
}: {
  label: string
  value: string
  onChange: (value: string) => void
  count: number
  active: number
  onActive: (index: number) => void
  onEnter: () => void
}) {
  return (
    <input
      // oxlint-disable-next-line jsx-a11y/no-autofocus -- o painel abre pelo botão: o foco vai para a busca
      autoFocus
      value={value}
      onChange={(event) => onChange(event.target.value)}
      onKeyDown={(event) => {
        if (event.key === 'ArrowDown' && count) onActive((active + 1) % count)
        else if (event.key === 'ArrowUp' && count) onActive((active - 1 + count) % count)
        else if (event.key === 'Enter') onEnter()
        else return
        event.preventDefault()
      }}
      placeholder={label}
      aria-label={label}
      className="h-9 w-full rounded-lg border border-border bg-card px-2 text-sm"
    />
  )
}

/**
 * Busca das pessoas do diretório (a mesma lista do @) e o prefixo que liga a pessoa ao papel: segue o papel da
 * pessoa marcada (DJ, Professor, Mais info:) até ser escolhido à mão.
 */
function PeoplePanel({ onPick }: { onPick: (person: Person, prefix: PersonPrefix) => void }) {
  const [query, setQuery] = useState('')
  const [active, setActive] = useState(0)
  const [chosen, setChosen] = useState<PersonPrefix | null>(null)
  const people = suggestPeople(query.trim().replace(/^@/, ''))
  const prefix = chosen ?? prefixForRole(people[active]?.role)
  const pick = (person: Person) => onPick(person, chosen ?? prefixForRole(person.role))
  return (
    <div className="space-y-2">
      <SearchField
        label="Buscar @, nome ou estilo"
        value={query}
        onChange={(value) => (setQuery(value), setActive(0))}
        count={people.length}
        active={active}
        onActive={setActive}
        onEnter={() => people[active] && pick(people[active])}
      />
      <PrefixPicker value={prefix} onChange={setChosen} />
      {people.length > 0 ? (
        <PeopleList id="toolbar-people" people={people} active={active} onPick={pick} className="-mx-2" />
      ) : (
        <p className="text-xs text-muted-foreground">Ninguém com esse nome. Digite o @ direto na descrição.</p>
      )}
    </div>
  )
}

/** Busca dos locais conhecidos (venues.json), como no campo Local. */
function VenuePanel({ onPick }: { onPick: (venue: string) => void }) {
  const [query, setQuery] = useState('')
  const [active, setActive] = useState(0)
  const venues = query.trim() ? searchVenues(query) : KNOWN_VENUES
  return (
    <div className="space-y-2">
      <SearchField
        label="Buscar local"
        value={query}
        onChange={(value) => (setQuery(value), setActive(0))}
        count={venues.length}
        active={active}
        onActive={setActive}
        onEnter={() => onPick(venues[active] ?? query.trim())}
      />
      <ul role="listbox" aria-label="Locais conhecidos" className="-mx-2 max-h-64 overflow-y-auto">
        {venues.map((venue, index) => (
          <li
            key={venue}
            {...track('new.venue-option')}
            role="option"
            aria-selected={index === active}
            ref={index === active ? (item) => item?.scrollIntoView({ block: 'nearest' }) : undefined}
            onMouseDown={(event) => {
              event.preventDefault()
              onPick(venue)
            }}
            className="flex cursor-pointer items-center gap-2 px-3 py-1.5 text-sm aria-selected:bg-primary/15"
          >
            <MapPinIcon className="size-4 shrink-0 text-primary-ink" aria-hidden="true" />
            <span className="truncate">{venue}</span>
          </li>
        ))}
        {venues.length === 0 && query.trim() && (
          <li className="px-3 py-1.5 text-xs text-muted-foreground">Nenhum local conhecido. Enter usa “{query.trim()}” como local novo.</li>
        )}
      </ul>
    </div>
  )
}
