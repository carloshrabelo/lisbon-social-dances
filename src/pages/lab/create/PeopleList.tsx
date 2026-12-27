import { FacebookLogoIcon, InstagramLogoIcon } from '@phosphor-icons/react'
import type { CSSProperties } from 'react'
import { ROLE_GROUP_ORDER, ROLE_GROUP_TITLE, ROLE_LABEL } from '../people/roleLabels'
import { PERSON_PREFIXES, type PersonPrefix } from './personPrefix'
import type { Person } from './mentions'
import { track } from '../../../analytics/track'

/** Rola só a lista (não a página) para o item ficar à vista, abaixo do título fixo do grupo. */
function keepInView(item: HTMLElement | null) {
  const list = item?.closest<HTMLElement>('[role="listbox"]')
  if (!item || !list) return
  const header = item.parentElement?.querySelector<HTMLElement>('[data-group-title]')?.offsetHeight ?? 0
  const top = item.getBoundingClientRect().top - list.getBoundingClientRect().top + list.scrollTop
  if (top - header < list.scrollTop) list.scrollTop = top - header
  else if (top + item.offsetHeight > list.scrollTop + list.clientHeight) list.scrollTop = top + item.offsetHeight - list.clientHeight
}

/**
 * Lista de pessoas por grupo (promotores, professores, DJs…), com o título do grupo fixo no alto ao rolar.
 * `people` já vem agrupado (suggestPeople): os índices de ↑/↓ seguem a ordem da tela.
 */
export function PeopleList({
  id,
  people,
  active,
  onPick,
  className = '',
  style,
}: {
  id: string
  people: readonly Person[]
  active: number
  onPick: (person: Person) => void
  className?: string
  style?: CSSProperties
}) {
  const groups = ROLE_GROUP_ORDER.flatMap((role) => {
    const members = people.flatMap((person, index) => (person.role === role ? [{ person, index }] : []))
    return members.length ? [{ role, members }] : []
  })
  return (
    // Todas as pessoas que combinam, rolando; o item ativo (↑/↓) fica sempre à vista.
    <div
      id={id}
      role="listbox"
      aria-label="Pessoas"
      className={`max-h-64 overflow-y-auto overscroll-contain pb-1 ${className}`}
      style={style}
    >
      {groups.map(({ role, members }) => (
        <div key={role} role="group" aria-labelledby={`${id}-${role}`}>
          <div
            id={`${id}-${role}`}
            data-group-title=""
            className="sticky top-0 bg-card px-3 pt-2 pb-1 text-[0.7rem] font-semibold tracking-wide text-muted-foreground uppercase"
          >
            {ROLE_GROUP_TITLE[role]}
          </div>
          {members.map(({ person, index }) => (
            <div
              key={person.handle}
              {...track('new.person-option')}
              id={`${id}-${index}`}
              ref={index === active ? keepInView : undefined}
              role="option"
              aria-selected={index === active}
              // mousedown: escolhe antes de o campo perder o foco (e o cursor).
              onMouseDown={(event) => {
                event.preventDefault()
                onPick(person)
              }}
              className="flex cursor-pointer items-baseline gap-2 px-3 py-1.5 text-sm aria-selected:bg-primary/15"
            >
              <span className="flex min-w-0 items-center gap-1 self-center font-semibold text-primary-ink">
                {person.social === 'instagram' ? (
                  <InstagramLogoIcon weight="bold" className="size-4 shrink-0" aria-label="Instagram" />
                ) : person.social === 'facebook' ? (
                  <FacebookLogoIcon weight="bold" className="size-4 shrink-0" aria-label="Facebook" />
                ) : null}
                <span className="truncate">@{person.handle}</span>
              </span>
              {person.name && <span className="truncate">{person.name}</span>}
              {person.genres.length > 0 && (
                <span className="ml-auto shrink-0 text-xs text-muted-foreground">{person.genres.slice(0, 2).join(' · ')}</span>
              )}
            </div>
          ))}
        </div>
      ))}
    </div>
  )
}

/**
 * Prefixos que ajudam o app a ligar a pessoa ao papel certo (DJ, Professor, Aula com, Mais info:), em botões; o
 * escolhido vai antes do @ ou do nome.
 */
export function PrefixPicker({
  value,
  onChange,
  inline = false,
}: {
  value: PersonPrefix
  onChange: (prefix: PersonPrefix) => void
  /** No meio da linha (o chip sendo trocado): sem os que só valem no começo dela ("Mais info:"). */
  inline?: boolean
}) {
  return (
    <div role="radiogroup" aria-label="Prefixo" className="flex flex-wrap items-center gap-1 text-xs">
      <span className="mr-0.5 font-semibold text-muted-foreground">Prefixo:</span>
      {PERSON_PREFIXES.filter((prefix) => !inline || !prefix.lineStart).map((prefix) => (
        <button
          key={prefix.id}
          {...track('new.person-prefix', prefix.id)}
          type="button"
          role="radio"
          aria-checked={prefix.id === value.id}
          title={
            prefix.role ? `"${prefix.text.trim()} @perfil": o app lê como ${ROLE_LABEL[prefix.role].toLowerCase()}` : 'Só o @ ou o nome'
          }
          onMouseDown={(event) => event.preventDefault()}
          onClick={() => onChange(prefix)}
          className={`cursor-pointer rounded-lg border px-2 py-1 font-semibold ${
            prefix.id === value.id
              ? 'border-primary bg-primary/15 text-primary-ink'
              : 'border-border text-muted-foreground hover:text-foreground'
          }`}
        >
          {prefix.label}
        </button>
      ))}
    </div>
  )
}
