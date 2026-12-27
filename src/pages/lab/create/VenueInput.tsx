import { MapPinIcon } from '@phosphor-icons/react'
import { type KeyboardEvent, useId, useState } from 'react'
import { KNOWN_VENUES, searchVenues } from './venueSearch'
import { track } from '../../../analytics/track'

type Props = {
  /** Id do campo (para o <label>). */
  id: string
  value: string
  onChange: (value: string) => void
  describedBy?: string
}

/**
 * Campo Local com a mesma busca do chip de local da descrição: digitando, a lista mostra os locais conhecidos
 * (venues.json) mais parecidos, com palavras em qualquer ordem e erro de digitação; vazio, todos. ↑/↓ e Enter ou
 * clique escolhem, Esc fecha. Texto livre continua valendo (local novo).
 */
export function VenueInput({ id, value, onChange, describedBy }: Props) {
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(-1)
  const listId = useId()
  const typed = value.trim()
  const known = KNOWN_VENUES.includes(typed)
  // Já escolhido um local conhecido: a lista não insiste nele.
  const options = known ? [] : typed ? searchVenues(typed) : KNOWN_VENUES
  const listVisible = open && options.length > 0

  const pick = (venue: string) => {
    onChange(venue)
    setActive(-1)
    setOpen(false)
  }

  const onKey = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.nativeEvent.isComposing) return
    const count = options.length
    if ((event.key === 'ArrowDown' || event.key === 'ArrowUp') && count) {
      event.preventDefault()
      setOpen(true)
      const next = event.key === 'ArrowDown' ? (active + 1) % count : (active - 1 + count) % count
      setActive(next)
      document.getElementById(`${listId}-${next}`)?.scrollIntoView({ block: 'nearest' })
    } else if (event.key === 'Enter' && listVisible && active >= 0) {
      event.preventDefault()
      pick(options[active])
    } else if (event.key === 'Escape' && listVisible) {
      event.preventDefault()
      setOpen(false)
    }
  }

  return (
    <div className="relative">
      <MapPinIcon
        className={`pointer-events-none absolute top-3 left-3 size-5 ${known ? 'text-primary-ink' : 'text-muted-foreground'}`}
        aria-hidden="true"
      />
      <input
        id={id}
        role="combobox"
        aria-expanded={listVisible}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-activedescendant={listVisible && active >= 0 ? `${listId}-${active}` : undefined}
        aria-describedby={describedBy}
        autoComplete="off"
        value={value}
        onChange={(event) => {
          onChange(event.target.value)
          setActive(-1)
          setOpen(true)
        }}
        onKeyDown={onKey}
        onFocus={() => setOpen(true)}
        onBlur={() => setOpen(false)}
        className="h-11 w-full rounded-lg border border-border bg-card pr-3 pl-10"
      />
      {listVisible && (
        <ul
          id={listId}
          role="listbox"
          aria-label="Locais conhecidos"
          className="absolute top-full left-0 z-30 mt-1 max-h-72 w-full overflow-y-auto rounded-xl border-2 border-border bg-card p-1 shadow-md"
        >
          {options.map((venue, index) => (
            <li
              key={venue}
              {...track('new.venue-option')}
              id={`${listId}-${index}`}
              role="option"
              aria-selected={index === active}
              // mousedown sem tirar o foco do campo (senão a lista fecha antes do clique).
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => pick(venue)}
              onMouseEnter={() => setActive(index)}
              className="flex cursor-pointer items-center gap-2 rounded-lg px-2 py-1.5 text-sm aria-selected:bg-muted"
            >
              <MapPinIcon className="size-4 shrink-0 text-primary-ink" aria-hidden="true" />
              <span className="truncate">{venue}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
