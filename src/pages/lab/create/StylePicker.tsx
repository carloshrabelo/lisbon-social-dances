import { CheckIcon, LockSimpleIcon, type Icon, TextAlignLeftIcon, TextTIcon, XIcon } from '@phosphor-icons/react'
import { type KeyboardEvent, useId, useRef, useState } from 'react'
import { genreColorClasses, OTHER_COLOR_CLASSES } from '../../../components/ui/genreColors'
import type { DraftStyle, StyleSource } from './eventDraft'
import { includedIn, matchingGroups, sameTag, tagGenres } from './styleTags'

type Props = {
  /** Id do campo de texto (para o <label>). */
  id: string
  /** Todos os estilos do evento, com a origem (tag do título, nome, descrição). */
  styles: readonly DraftStyle[]
  /** Estilo escolhido: o formulário decide se vai para o título ou para a descrição. */
  onPick: (tag: string) => void
  /** Tirar um estilo (os do nome não saem daqui: estão no texto do nome). */
  onRemove: (style: DraftStyle) => void
  describedBy?: string
}

const SOURCE: Record<StyleSource, { Icon: Icon; label: string }> = {
  tag: { Icon: TextTIcon, label: 'na tag do título' },
  name: { Icon: LockSimpleIcon, label: 'no nome do evento (edite o nome para tirar)' },
  description: { Icon: TextAlignLeftIcon, label: 'na descrição' },
}

type Option = { tag: string; group: string; disabledReason?: string }

/**
 * Campo "Estilos", como o Autocomplete múltiplo do MUI: mostra sempre todos os estilos do evento (chips,
 * com a origem: tag do título, nome ou descrição) e busca com a lista separada por grupo (Latinas, Afro,
 * BR, American, Salão, Outros estilos, Combinações). Os grupos incluem os estilos: com Latinas, Salsa,
 * Salsa Cubana, Bachata e Merengue ficam bloqueados ("incluído em Latinas"), e os já escolhidos também.
 */
export function StylePicker({ id, styles, onPick, onRemove, describedBy }: Props) {
  const chosen = styles.map((style) => style.tag)
  const [text, setText] = useState('')
  const [open, setOpen] = useState(false)
  const [picked, setPicked] = useState(-1)
  const inputRef = useRef<HTMLInputElement>(null)
  const listId = useId()

  const groups = matchingGroups(text).map((group) => ({
    ...group,
    options: group.tags.map((tag): Option => {
      const inside = chosen.some((other) => sameTag(other, tag))
      const cover = inside ? undefined : includedIn(tag, chosen)
      return {
        tag,
        group: group.label,
        ...(inside ? { disabledReason: 'já escolhido' } : cover ? { disabledReason: `incluído em ${cover}` } : {}),
      }
    }),
  }))
  const options = groups.flatMap((group) => group.options)
  const enabled = options.flatMap((option, index) => (option.disabledReason ? [] : [index]))
  // Já vem marcada a primeira opção que pode ser escolhida (como o autoHighlight do MUI).
  const active = picked >= 0 ? picked : text.trim() ? (enabled[0] ?? -1) : -1
  const listVisible = open && options.length > 0

  const pick = (option: Option | undefined) => {
    if (!option || option.disabledReason) return
    onPick(option.tag)
    setText('')
    setPicked(-1)
  }

  const step = (direction: 1 | -1) => {
    if (enabled.length === 0) return
    const position = enabled.indexOf(active)
    const next = position < 0 ? (direction === 1 ? 0 : enabled.length - 1) : (position + direction + enabled.length) % enabled.length
    setPicked(enabled[next])
    document.getElementById(`${listId}-${enabled[next]}`)?.scrollIntoView({ block: 'nearest' })
  }

  const onKey = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.nativeEvent.isComposing) return
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault()
      setOpen(true)
      step(event.key === 'ArrowDown' ? 1 : -1)
    } else if (event.key === 'Enter') {
      event.preventDefault() // nunca envia o formulário daqui
      if (listVisible) pick(options[active])
    } else if (event.key === 'Backspace' && !text) {
      const last = styles.findLast((style) => style.source !== 'name')
      if (last) onRemove(last)
    } else if (event.key === 'Escape' && listVisible) {
      event.preventDefault()
      setOpen(false)
    }
  }

  return (
    <div className="relative">
      {/* Uma caixa só: os chips e o texto digitado no fim; clicar no vazio foca o texto. */}
      <div
        onClick={(event) => event.target === event.currentTarget && inputRef.current?.focus()}
        className="flex min-h-11 w-full cursor-text flex-wrap items-center gap-1.5 rounded-lg border border-border bg-surface px-2 py-1.5 focus-within:outline-2 focus-within:outline-brand"
      >
        {styles.length > 0 && (
          <ul aria-label="Estilos do evento" className="contents">
            {styles.map((style) => {
              const [genre] = tagGenres(style.tag)
              const cover = includedIn(style.tag, chosen)
              const { Icon, label } = SOURCE[style.source]
              const description = `${style.tag}: ${label}${cover ? `; incluído em ${cover}` : ''}`
              return (
                <li
                  key={style.tag}
                  title={description}
                  className={`inline-flex h-8 items-center gap-1 rounded-xl pr-0.5 pb-[3px] pl-2 text-xs font-bold whitespace-nowrap shadow-[inset_0_-3px_0_rgb(0_0_0/0.22)] ${
                    genre ? genreColorClasses(genre) : OTHER_COLOR_CLASSES
                  } ${cover ? 'opacity-50' : ''}`}
                >
                  <Icon className="size-3.5 shrink-0 opacity-75" aria-hidden="true" weight="bold" />
                  {style.tag}
                  <span className="sr-only">({description})</span>
                  {style.source === 'name' ? (
                    <span className="w-1.5" />
                  ) : (
                    <button
                      type="button"
                      tabIndex={-1}
                      aria-label={`Tirar ${style.tag}`}
                      onClick={() => onRemove(style)}
                      className="inline-flex size-6 cursor-pointer items-center justify-center rounded-lg hover:bg-black/15"
                    >
                      <XIcon className="size-3.5" aria-hidden="true" weight="bold" />
                    </button>
                  )}
                </li>
              )
            })}
          </ul>
        )}
        <input
          ref={inputRef}
          id={id}
          role="combobox"
          aria-expanded={listVisible}
          aria-controls={listId}
          aria-autocomplete="list"
          aria-activedescendant={listVisible && active >= 0 ? `${listId}-${active}` : undefined}
          aria-describedby={describedBy}
          autoComplete="off"
          value={text}
          placeholder={styles.length === 0 ? 'Salsa, Latinas, SBK…' : 'Adicionar…'}
          onChange={(event) => {
            setText(event.target.value)
            setPicked(-1)
            setOpen(true)
          }}
          onKeyDown={onKey}
          onFocus={() => setOpen(true)}
          onBlur={() => setOpen(false)}
          className="h-8 min-w-24 flex-1 bg-transparent px-1 outline-none"
        />
      </div>
      {open && text.trim() && options.length === 0 && (
        <p className="absolute top-full left-0 z-30 mt-1 w-full rounded-xl border-2 border-border bg-surface p-3 text-sm text-fg-muted shadow-md">
          Nenhum estilo com “{text.trim()}”.
        </p>
      )}
      {listVisible && (
        <div
          id={listId}
          role="listbox"
          aria-label="Estilos"
          className="absolute top-full left-0 z-30 mt-1 max-h-80 w-full overflow-y-auto rounded-xl border-2 border-border bg-surface p-1 shadow-md"
        >
          {groups.map((group) => (
            <div key={group.label} role="group" aria-labelledby={`${listId}-${group.label}`}>
              <div
                id={`${listId}-${group.label}`}
                role="presentation"
                className="sticky top-0 bg-surface px-2 pt-2 pb-1 text-xs font-semibold tracking-wide text-fg-muted uppercase"
              >
                {group.emoji && (
                  <span aria-hidden="true" className="mr-1">
                    {group.emoji}
                  </span>
                )}
                {group.label}
              </div>
              {group.options.map((option) => {
                const index = options.indexOf(option)
                const [genre] = tagGenres(option.tag)
                return (
                  <div
                    key={option.tag}
                    id={`${listId}-${index}`}
                    role="option"
                    aria-selected={index === active}
                    aria-disabled={!!option.disabledReason || undefined}
                    // mousedown sem tirar o foco do campo (senão a lista fecha antes do clique).
                    onMouseDown={(event) => event.preventDefault()}
                    onClick={() => pick(option)}
                    onMouseEnter={() => !option.disabledReason && setPicked(index)}
                    className={`flex items-center justify-between gap-2 rounded-lg px-2 py-1.5 text-sm ${
                      option.disabledReason ? 'cursor-not-allowed opacity-50' : 'cursor-pointer'
                    } ${index === active ? 'bg-surface-muted' : ''}`}
                  >
                    <span
                      className={`rounded-lg px-1.5 py-0.5 text-xs font-bold ${genre ? genreColorClasses(genre) : OTHER_COLOR_CLASSES}`}
                    >
                      {option.tag}
                    </span>
                    <span className="flex items-center gap-1 text-xs text-fg-muted">
                      {option.disabledReason ? (
                        <>
                          <CheckIcon className="size-3.5" aria-hidden="true" />
                          {option.disabledReason}
                        </>
                      ) : (
                        tagGenres(option.tag).length > 1 && tagGenres(option.tag).join(', ')
                      )}
                    </span>
                  </div>
                )
              })}
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
