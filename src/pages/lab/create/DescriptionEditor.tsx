import {
  type CSSProperties,
  type KeyboardEvent,
  type PointerEvent,
  type ReactNode,
  type Ref,
  useEffect,
  useId,
  useImperativeHandle,
  useLayoutEffect,
  useRef,
  useState,
} from 'react'
import { buttonClassName } from '../../../components/ui/buttonStyles'
import { ROLE_GROUP_ORDER, ROLE_GROUP_TITLE } from '../people/roleLabels'
import {
  CHIP_ATTR,
  chipifyDescription,
  decorateChips,
  dropPoint,
  appendLine,
  insertChip,
  isChip,
  moveChip,
  removeChips,
  renderDescription,
  replaceChip,
  serializeDescription,
  unlinkVenue,
} from './descriptionDom'
import { mentionQuery, type Person, suggestPeople } from './mentions'
import { FacebookLogoIcon, InstagramLogoIcon, MapPinIcon, XIcon } from '@phosphor-icons/react'
import { MD_QUERY, useMediaQuery } from '../../../hooks/useMediaQuery'
import { IconButton } from '../../../components/ui/Button'
import venues from '../../../content/venues.json'
import { createSearch } from '../../../lib/search'
import { PriceForm } from './PriceTag'
import { matchingGroups, sameTag, tagGenres } from './styleTags'
import { genreColorClasses, OTHER_COLOR_CLASSES } from '../../../components/ui/genreColors'

/** O que o formulário pode pedir ao editor: estilos e preço que não cabem no título vêm para cá. */
export type DescriptionEditorHandle = {
  /** Chip do estilo onde o cursor estava (ou no fim). */
  insertTag: (tag: string) => void
  /** Tira todos os chips do estilo. */
  removeTag: (tag: string) => void
  /** Linha nova no fim (ex.: "Preço: …"). */
  appendLine: (line: string) => void
  /** Troca o texto todo (exemplos de descrição). */
  replaceText: (text: string) => void
}

type Props = {
  /** Id do campo e do rótulo (`${id}-label`). */
  id: string
  /** Texto inicial: o editor não é controlado (para recomeçar, troque a `key`). */
  initialValue: string
  onChange: (text: string) => void
  /** Depois de colar, com o texto todo (para preencher os outros campos). */
  onPaste?: (text: string) => void
  describedBy?: string
  /** O título tem tag: sem ela, os conjuntos e siglas na descrição ganham o aviso ⚠ (o app não os lê lá). */
  titleHasTag: boolean
  /** O campo Local está preenchido: o local da linha do 📍 fica apagado (o app usa o campo). */
  hasLocation: boolean
  ref?: Ref<DescriptionEditorHandle>
}

type Drag = { chip: HTMLElement; startX: number; startY: number; moving: boolean }
type Floating = { x: number; y: number; text: string; className: string }
/**
 * Chip clicado sendo editado: a posição dele entre os chips (o elemento muda: sair do campo refaz os
 * chips), o texto no campo e onde fica o balão (abaixo do chip, ou acima quando não
 * cabe embaixo: `bottom` é a distância até a borda de baixo da janela).
 */
type Editing = { index: number; kind: string; value: string; left: number; top?: number; bottom?: number }

/** Largura e altura (aproximada) do balão de edição de cada tipo, para caber na janela. */
const EDITOR_SIZE: Record<string, { width: number; height: number }> = {
  price: { width: 448, height: 560 },
  profile: { width: 320, height: 330 },
  style: { width: 360, height: 420 },
  venue: { width: 360, height: 360 },
  text: { width: 288, height: 130 },
}
/** Tamanho do balão; a largura nunca passa da janela (8px de cada lado). */
const editorSize = (kind: string) => {
  const size = EDITOR_SIZE[kind] ?? EDITOR_SIZE.text
  return { ...size, width: Math.min(size.width, window.innerWidth - 16) }
}

/** Onde fica o balão do chip: abaixo dele, ou acima se não cabe embaixo; sempre dentro da largura da janela. */
function placeEditor(chip: HTMLElement, kind: string): Pick<Editing, 'left' | 'top' | 'bottom'> {
  const rect = chip.getBoundingClientRect()
  const size = editorSize(kind)
  const below = rect.bottom + 6 + size.height <= window.innerHeight
  return {
    left: Math.max(8, Math.min(rect.left, window.innerWidth - size.width - 8)),
    ...(below ? { top: rect.bottom + 6 } : { bottom: window.innerHeight - rect.top + 6 }),
  }
}

/** Locais com coordenadas (src/content/venues.json): a lista do chip de local, como no campo Local. */
const KNOWN_VENUES = Object.keys(venues)

/** Busca dos locais (src/lib/search): palavras em qualquer ordem, começo de palavra e erro de digitação. */
const searchVenues = createSearch(KNOWN_VENUES, { fields: { venue: (venue) => venue }, primary: (venue) => venue })

/** Nome de cada tipo de chip no balão de edição. */
const KIND_NAME: Record<string, string> = { style: 'estilo', profile: 'pessoa', person: 'pessoa', price: 'preço', venue: 'local' }

/** Sugestões do @ sendo digitado: onde fica a lista (abaixo do cursor) e a opção ativa. */
type Mention = { query: string; people: Person[]; left: number; top: number; active: number }

/** Largura da lista do @ (w-96). */
const MENTION_WIDTH = 384

/**
 * A lista do @ conforme o texto logo antes do cursor: aberta (com as pessoas e a posição, abaixo do
 * cursor) ou fechada. `dismissed`: o texto de quando o Esc a fechou (só reabre quando o @ mudar).
 */
function nextMention(root: HTMLElement | null, dismissed: string | null, current: Mention | null): Mention | null {
  const selection = document.getSelection()
  const node = selection?.anchorNode
  if (!root || !selection?.rangeCount || !selection.isCollapsed || node?.nodeType !== Node.TEXT_NODE || !root.contains(node)) return null
  const before = node.textContent!.slice(0, selection.anchorOffset)
  const query = mentionQuery(before)
  const people = query === undefined || before === dismissed ? [] : suggestPeople(query)
  if (query === undefined || people.length === 0) return null
  const range = selection.getRangeAt(0)
  const caret = range.getClientRects()[0] ?? range.getBoundingClientRect()
  // A lista (w-96, ou a janela menos 16px) não passa da borda direita da janela.
  const width = Math.min(MENTION_WIDTH, window.innerWidth - 16)
  const left = Math.max(8, Math.min(caret.left, window.innerWidth - width - 8))
  return { query, people, left, top: caret.bottom + 4, active: current?.query === query ? current.active : 0 }
}

/** Distância (px) antes de o toque/clique num chip virar arrasto. */
const DRAG_THRESHOLD = 4

/**
 * Descrição como "div editável" (contenteditable="plaintext-only": colar traz só o texto): os estilos
 * citados viram chips enquanto se digita (os mesmos que o app lê na descrição) e os chips se movem
 * arrastando, com mouse ou dedo, para qualquer ponto do texto. Uma barra mostra onde o chip vai entrar
 * e o chip segue o ponteiro, flutuando. Pelo teclado, o chip se apaga com Backspace como uma letra e
 * se move recortando e colando a palavra (ela volta a ser chip). Ao digitar @, uma lista sugere as
 * pessoas que já apareceram nos eventos (↑/↓, Enter ou Tab para escolher, Esc para fechar). Clicar num
 * chip (sem arrastar) abre um balão para editar o texto dele ou removê-lo.
 */
export function DescriptionEditor({ id, initialValue, onChange, describedBy, titleHasTag, hasLocation, onPaste, ref }: Props) {
  const rootRef = useRef<HTMLDivElement>(null)
  const drag = useRef<Drag | null>(null)
  const [floating, setFloating] = useState<Floating | null>(null)
  const [dropCaret, setDropCaret] = useState<DOMRect | null>(null)
  const [empty, setEmpty] = useState(!initialValue)
  const [mention, setMention] = useState<Mention | null>(null)
  const [editing, setEditing] = useState<Editing | null>(null)
  // Texto antes do cursor quando o Esc fechou a lista: ela só volta quando o @ mudar.
  const dismissed = useRef<string | null>(null)

  const updateMention = () => setMention((current) => nextMention(rootRef.current, dismissed.current, current))

  /** Troca o @ digitado pelo @ escolhido (inserção do navegador: o Ctrl+Z desfaz e o @ vira chip). */
  const acceptMention = (person: Person) => {
    const selection = document.getSelection()
    const node = selection?.anchorNode
    if (!mention || !selection || node?.nodeType !== Node.TEXT_NODE) return
    const range = document.createRange()
    range.setStart(node, selection.anchorOffset - mention.query.length - 1)
    range.setEnd(node, selection.anchorOffset)
    selection.removeAllRanges()
    selection.addRange(range)
    document.execCommand('insertText', false, `@${person.handle} `)
    setMention(null)
  }

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (!mention) return
    const move = (step: number) =>
      setMention({ ...mention, active: (mention.active + step + mention.people.length) % mention.people.length })
    if (event.key === 'ArrowDown') move(1)
    else if (event.key === 'ArrowUp') move(-1)
    else if (event.key === 'Enter' || event.key === 'Tab') acceptMention(mention.people[mention.active])
    else if (event.key === 'Escape') {
      const selection = document.getSelection()
      dismissed.current = selection?.anchorNode?.textContent?.slice(0, selection.anchorOffset) ?? null
      setMention(null)
    } else return
    event.preventDefault()
  }

  // Só na montagem: depois disso o DOM é a fonte (re-renderizar o texto mexeria no cursor).
  const initial = useRef(initialValue)
  useLayoutEffect(() => {
    if (rootRef.current) renderDescription(rootRef.current, initial.current)
  }, [])

  useEffect(() => {
    if (rootRef.current) decorateChips(rootRef.current, { titleHasTag, hasLocation })
  }, [titleHasTag, hasLocation])

  // Último ponto do cursor na descrição: o estilo escolhido no campo "Estilos" entra ali (senão, no fim).
  const lastCaret = useRef<Range | null>(null)
  useEffect(() => {
    const onSelection = () => {
      const selection = document.getSelection()
      if (selection?.rangeCount && rootRef.current?.contains(selection.anchorNode)) lastCaret.current = selection.getRangeAt(0).cloneRange()
      setMention((current) => nextMention(rootRef.current, dismissed.current, current))
    }
    // Rolar a página ou o campo tira o cursor do lugar: a lista acompanha.
    const onScroll = () => setMention((current) => current && nextMention(rootRef.current, dismissed.current, current))
    document.addEventListener('selectionchange', onSelection)
    window.addEventListener('scroll', onScroll, true)
    return () => {
      document.removeEventListener('selectionchange', onSelection)
      window.removeEventListener('scroll', onScroll, true)
    }
  }, [])

  /**
   * Rolou a página ou a descrição: o balão acompanha o chip; fecha se o chip saiu da parte visível da
   * descrição (ou da janela).
   */
  const followChip = () => {
    const root = rootRef.current
    const chip = root?.querySelectorAll<HTMLElement>(`[${CHIP_ATTR}]`)[editing?.index ?? -1]
    if (!root || !chip || !editing) return setEditing(null)
    const rect = chip.getBoundingClientRect()
    const box = root.getBoundingClientRect()
    const visible = rect.bottom > Math.max(box.top, 0) && rect.top < Math.min(box.bottom, window.innerHeight)
    setEditing(visible ? { ...editing, ...placeEditor(chip, editing.kind) } : null)
  }

  /** Local reconhecido errado: tira o 📍 da linha e o trecho volta a ser só texto. */
  const unlinkEdit = () => {
    const root = rootRef.current
    const chip = root?.querySelectorAll<HTMLElement>(`[${CHIP_ATTR}]`)[editing?.index ?? -1]
    setEditing(null)
    if (!root || !chip) return
    keepPlace(root, () => unlinkVenue(root, chip))
    emit()
  }

  /**
   * Muda o texto no lugar do chip sem tirar a descrição do lugar: o cursor vai para o ponto que `change`
   * devolve (o fim do trecho) e o foco não rola o campo para o topo.
   */
  const keepPlace = (root: HTMLElement, change: () => Range) => {
    const scrollTop = root.scrollTop
    const caret = change()
    root.focus({ preventScroll: true })
    const selection = document.getSelection()
    selection?.removeAllRanges()
    selection?.addRange(caret)
    root.scrollTop = scrollTop
  }

  /** Grava o texto editado no lugar do chip (ou o tira, se vazio) e volta o cursor para o campo. */
  const saveEdit = (value: string) => {
    const root = rootRef.current
    const chip = root?.querySelectorAll<HTMLElement>(`[${CHIP_ATTR}]`)[editing?.index ?? -1]
    if (!root || !chip) return setEditing(null)
    setEditing(null)
    const index = editing?.index ?? -1
    keepPlace(root, () => {
      const end = replaceChip(root, chip, value.trim())
      chipify(false)
      // O texto gravado volta a ser chip: o cursor fica logo depois dele.
      const again = value.trim() && root.querySelectorAll(`[${CHIP_ATTR}]`)[index]
      if (again) {
        end.setStartAfter(again)
        end.collapse(true)
      }
      return end
    })
    emit()
  }

  const emit = () => {
    const root = rootRef.current
    if (!root) return
    decorateChips(root, { titleHasTag, hasLocation })
    const text = serializeDescription(root)
    setEmpty(!text)
    onChange(text)
    return text
  }

  const chipify = (keepTyping: boolean) => {
    const root = rootRef.current
    if (!root) return
    const selection = document.getSelection()
    const caret =
      keepTyping && selection?.rangeCount && selection.isCollapsed && root.contains(selection.anchorNode)
        ? { node: selection.anchorNode!, offset: selection.anchorOffset }
        : null
    const moved = chipifyDescription(root, caret)
    if (caret && moved && (moved.node !== caret.node || moved.offset !== caret.offset)) selection?.collapse(moved.node, moved.offset)
  }

  useImperativeHandle(ref, () => ({
    insertTag: (tag) => {
      const root = rootRef.current
      if (!root) return
      const range = lastCaret.current
      range?.collapse(false)
      insertChip(root, tag, range)
      lastCaret.current = null
      emit()
    },
    removeTag: (tag) => {
      if (!rootRef.current) return
      removeChips(rootRef.current, tag)
      emit()
    },
    replaceText: (text) => {
      if (!rootRef.current) return
      renderDescription(rootRef.current, text)
      lastCaret.current = null
      emit()
    },
    appendLine: (line) => {
      if (!rootRef.current) return
      appendLine(rootRef.current, line)
      chipify(false)
      emit()
    },
  }))

  const onPointerDown = (event: PointerEvent<HTMLDivElement>) => {
    const chip = (event.target as Element).closest(`[${CHIP_ATTR}]`)
    if (!isChip(chip) || event.button !== 0) return
    event.preventDefault() // sem cursor nem seleção dentro do chip
    event.currentTarget.setPointerCapture(event.pointerId)
    drag.current = { chip, startX: event.clientX, startY: event.clientY, moving: false }
  }

  const onPointerMove = (event: PointerEvent<HTMLDivElement>) => {
    const current = drag.current
    const root = rootRef.current
    if (!current || !root) return
    if (!current.moving) {
      if (Math.hypot(event.clientX - current.startX, event.clientY - current.startY) < DRAG_THRESHOLD) return
      current.moving = true
      current.chip.classList.add('opacity-30')
    }
    setFloating({ x: event.clientX, y: event.clientY, text: current.chip.dataset.text ?? '', className: current.chip.className })
    const range = dropPoint(root, event.clientX, event.clientY)
    const rect = range?.getClientRects()[0] ?? range?.getBoundingClientRect()
    setDropCaret(rect && rect.height > 0 ? rect : null)
  }

  const endDrag = (event: PointerEvent<HTMLDivElement>, cancelled = false) => {
    const current = drag.current
    const root = rootRef.current
    drag.current = null
    setFloating(null)
    setDropCaret(null)
    // Clique sem arrastar: abre o balão de edição do chip.
    if (current && root && !current.moving && !cancelled) {
      // Fecha agora o que sair do campo fecharia (o trecho em digitação vira chip), para a posição
      // do chip clicado não mudar quando o foco for para o balão.
      chipify(false)
      emit()
      const kind = current.chip.dataset.kind ?? ''
      setEditing({
        index: [...root.querySelectorAll(`[${CHIP_ATTR}]`)].indexOf(current.chip),
        kind,
        value: current.chip.dataset.text ?? '',
        ...placeEditor(current.chip, kind),
      })
      return
    }
    if (!current?.moving || !root) return
    current.chip.classList.remove('opacity-30')
    if (cancelled) return
    const range = dropPoint(root, event.clientX, event.clientY)
    if (!range) return
    moveChip(root, current.chip, range)
    // Cursor logo depois do chip, para continuar escrevendo dali.
    root.focus()
    document.getSelection()?.collapse(current.chip.parentNode, [...current.chip.parentNode!.childNodes].indexOf(current.chip) + 1)
    emit()
  }

  return (
    <div className="relative">
      <div
        ref={rootRef}
        id={id}
        role="textbox"
        aria-multiline="true"
        aria-labelledby={`${id}-label`}
        aria-describedby={describedBy}
        aria-autocomplete="list"
        aria-controls={mention ? `${id}-mentions` : undefined}
        aria-activedescendant={mention ? `${id}-mentions-${mention.active}` : undefined}
        onKeyDown={onKeyDown}
        contentEditable="plaintext-only"
        suppressContentEditableWarning
        spellCheck
        onInput={(event) => {
          const input = event.nativeEvent as InputEvent
          // Texto colado está pronto: vira chip inteiro, mesmo a linha onde o cursor fica.
          if (!input.isComposing) chipify(input.inputType !== 'insertFromPaste')
          const text = emit()
          if (input.inputType === 'insertFromPaste' && text) onPaste?.(text)
          updateMention()
        }}
        onCompositionEnd={() => {
          chipify(true)
          emit()
        }}
        onBlur={() => {
          chipify(false)
          emit()
          setMention(null)
        }}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={(event) => endDrag(event)}
        onPointerCancel={(event) => endDrag(event, true)}
        className="min-h-36 w-full overflow-y-auto rounded-lg md:max-h-96 border border-border bg-surface px-3 py-2 leading-7 break-words whitespace-pre-wrap focus:outline-2 focus:outline-brand"
      />
      {empty && (
        <span aria-hidden="true" className="pointer-events-none absolute top-2 left-3 text-fg-muted/70">
          Aula de Salsa às 21h, depois festa com Bachata e Kizomba…
        </span>
      )}
      {editing && (
        <ChipEditor
          editing={editing}
          withTag={titleHasTag}
          onSave={saveEdit}
          onRemove={() => saveEdit('')}
          onUnlink={unlinkEdit}
          onClose={() => setEditing(null)}
          onScrollOutside={followChip}
        />
      )}
      {mention && (
        <PeopleList
          id={`${id}-mentions`}
          people={mention.people}
          active={mention.active}
          onPick={acceptMention}
          className="fixed z-50 w-96 max-w-[calc(100vw-16px)] rounded-xl border-2 border-border bg-surface shadow-md"
          style={{ left: mention.left, top: mention.top }}
        />
      )}
      {dropCaret && (
        <span
          aria-hidden="true"
          className="pointer-events-none fixed z-40 w-0.5 rounded bg-brand"
          style={{ left: dropCaret.left - 1, top: dropCaret.top, height: dropCaret.height }}
        />
      )}
      {floating && (
        <span
          aria-hidden="true"
          className={`${floating.className} pointer-events-none fixed z-50 -translate-x-1/2 -translate-y-[130%] scale-110 shadow-lg`}
          style={{ left: floating.x, top: floating.y }}
        >
          {floating.text}
        </span>
      )}
    </div>
  )
}

/** Lista de pessoas (o @ ao digitar e o balão de editar pessoa): @, nome, papel e estilos. */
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
function PeopleList({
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
            className="sticky top-0 bg-surface px-3 pt-2 pb-1 text-[0.7rem] font-semibold tracking-wide text-fg-muted uppercase"
          >
            {ROLE_GROUP_TITLE[role]}
          </div>
          {members.map(({ person, index }) => (
            <div
              key={person.handle}
              id={`${id}-${index}`}
              ref={index === active ? keepInView : undefined}
              role="option"
              aria-selected={index === active}
              // mousedown: escolhe antes de o campo perder o foco (e o cursor).
              onMouseDown={(event) => {
                event.preventDefault()
                onPick(person)
              }}
              className="flex cursor-pointer items-baseline gap-2 px-3 py-1.5 text-sm aria-selected:bg-brand/15"
            >
              <span className="flex min-w-0 items-center gap-1 self-center font-semibold text-brand">
                {person.social === 'instagram' ? (
                  <InstagramLogoIcon weight="bold" className="size-4 shrink-0" aria-label="Instagram" />
                ) : person.social === 'facebook' ? (
                  <FacebookLogoIcon weight="bold" className="size-4 shrink-0" aria-label="Facebook" />
                ) : null}
                <span className="truncate">@{person.handle}</span>
              </span>
              {person.name && <span className="truncate">{person.name}</span>}
              {person.genres.length > 0 && (
                <span className="ml-auto shrink-0 text-xs text-fg-muted">{person.genres.slice(0, 2).join(' · ')}</span>
              )}
            </div>
          ))}
        </div>
      ))}
    </div>
  )
}

/**
 * Balão de edição do chip clicado, conforme o tipo: pessoa (campo que filtra a mesma lista do @), estilo
 * (os outros estilos, por grupo), preço (o mesmo editor do campo Preço) e local (os locais conhecidos, como no campo Local). Fecha com Esc
 * ou ao clicar fora; ao rolar a página, acompanha o chip.
 */
function ChipEditor({
  editing,
  withTag,
  onSave,
  onRemove,
  onUnlink,
  onClose,
  onScrollOutside,
}: {
  editing: Editing
  withTag: boolean
  onSave: (value: string) => void
  onRemove: () => void
  /** Desvincular o local (tira o 📍): o texto fica, sem ser lido como local. */
  onUnlink: () => void
  onClose: () => void
  /** Rolagem fora do balão (página, descrição): quem usa reposiciona. A de dentro (lista de formatos) não conta. */
  onScrollOutside: () => void
}) {
  const box = useRef<HTMLDivElement>(null)
  const kind = KIND_NAME[editing.kind] ?? 'trecho'
  // Celular: o balão vira uma tela cheia (modal), com título e fechar; não cabe ao lado do chip.
  const fullscreen = !useMediaQuery(MD_QUERY)

  useEffect(() => {
    const outside = (event: Event) => {
      if (!box.current?.contains(event.target as Node)) onClose()
    }
    const scroll = (event: Event) => {
      if (!box.current?.contains(event.target as Node)) onScrollOutside()
    }
    document.addEventListener('pointerdown', outside, true)
    window.addEventListener('scroll', scroll, true)
    return () => {
      document.removeEventListener('pointerdown', outside, true)
      window.removeEventListener('scroll', scroll, true)
    }
  }, [onClose, onScrollOutside])

  const removeButton = (
    <button type="button" onClick={onRemove} className={buttonClassName('ghost', 'h-9 px-3 text-xs')}>
      Remover
    </button>
  )

  return (
    // div, não form: o balão fica dentro do formulário do evento (form dentro de form não vale, e o
    // Enter iria para o de fora). Cada tipo trata o seu Enter.
    <div
      ref={box}
      role="dialog"
      aria-label={`Editar ${kind}`}
      onKeyDown={(event) => {
        if (event.key !== 'Escape') return
        event.preventDefault()
        event.stopPropagation()
        onClose()
      }}
      aria-modal={fullscreen || undefined}
      // O do preço não rola inteiro: só a lista de formatos (uma rolagem só). Os outros rolam por dentro.
      className={
        fullscreen
          ? 'fixed inset-0 z-50 flex flex-col gap-3 overflow-y-auto bg-surface px-4 pt-[calc(0.5rem+env(safe-area-inset-top))] pb-[calc(1rem+env(safe-area-inset-bottom))]'
          : `fixed z-50 flex flex-col gap-2 rounded-xl border-2 border-border bg-surface p-3 shadow-md ${editing.kind === 'price' ? 'overflow-hidden' : 'overflow-y-auto'}`
      }
      // Nunca maior que o espaço até a borda da janela.
      style={
        fullscreen
          ? undefined
          : {
              left: editing.left,
              top: editing.top,
              bottom: editing.bottom,
              width: editorSize(editing.kind).width,
              maxHeight: window.innerHeight - (editing.top ?? editing.bottom ?? 0) - 8,
            }
      }
    >
      {fullscreen && (
        <div className="sticky top-0 z-10 -mx-4 flex items-center gap-2 border-b-2 border-border bg-surface px-4 py-1">
          <h2 className="flex-1 text-lg font-bold">Editar {kind}</h2>
          <IconButton label="Fechar" icon={<XIcon className="size-5" aria-hidden="true" />} onClick={onClose} />
        </div>
      )}
      {editing.kind === 'profile' ? (
        <PersonEditor initial={editing.value} onSave={onSave} removeButton={removeButton} />
      ) : editing.kind === 'style' ? (
        <StyleEditor current={editing.value} onSave={onSave} removeButton={removeButton} />
      ) : editing.kind === 'venue' ? (
        <VenueEditor
          initial={editing.value}
          onSave={onSave}
          removeButton={
            <>
              <button
                type="button"
                onClick={onUnlink}
                title="Não é o local: tira o 📍 da linha e o texto fica como está"
                className={buttonClassName('ghost', 'h-9 px-3 text-xs')}
              >
                Desvincular
              </button>
              {removeButton}
            </>
          }
        />
      ) : editing.kind === 'price' ? (
        <>
          <PriceForm initial={editing.value} withTag={withTag} target="description" onPick={onSave} fill />
          <div className="flex justify-end">{removeButton}</div>
        </>
      ) : (
        <TextEditor kind={kind} initial={editing.value} onSave={onSave} removeButton={removeButton} />
      )}
    </div>
  )
}

/**
 * Estilo do chip: os outros estilos por grupo, como no campo Estilos (o campo filtra; Enter usa o
 * primeiro). Escolher troca o chip.
 */
function StyleEditor({ current, onSave, removeButton }: { current: string; onSave: (value: string) => void; removeButton: ReactNode }) {
  const [query, setQuery] = useState('')
  const groups = matchingGroups(query)
  return (
    <>
      <label className="flex flex-col gap-1 text-xs font-semibold text-fg-muted">
        Trocar estilo
        <input
          // oxlint-disable-next-line jsx-a11y/no-autofocus -- o balão abre pelo clique no chip: o foco vai para o campo
          autoFocus
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          onKeyDown={(event) => {
            if (event.key !== 'Enter') return
            event.preventDefault()
            const first = groups[0]?.tags[0]
            if (first) onSave(first)
          }}
          placeholder="Filtrar estilos"
          className="h-9 rounded-lg border border-border bg-surface px-2 text-sm font-normal text-fg"
        />
      </label>
      <div className="max-h-72 space-y-2 overflow-y-auto">
        {groups.map((group) => (
          <div key={group.label}>
            <p className="mb-1 text-xs font-semibold tracking-wide text-fg-muted uppercase">
              {group.emoji && <span aria-hidden="true">{group.emoji} </span>}
              {group.label}
            </p>
            <div className="flex flex-wrap gap-1.5">
              {group.tags.map((tag) => {
                const [genre] = tagGenres(tag)
                const selected = sameTag(tag, current)
                return (
                  <button
                    key={tag}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => onSave(tag)}
                    className={`cursor-pointer rounded-lg px-2 py-1 text-xs font-bold aria-pressed:ring-2 aria-pressed:ring-brand aria-pressed:ring-offset-1 ${
                      genre ? genreColorClasses(genre) : OTHER_COLOR_CLASSES
                    }`}
                  >
                    {tag}
                  </button>
                )
              })}
            </div>
          </div>
        ))}
        {groups.length === 0 && <p className="text-xs text-fg-muted">Nenhum estilo com esse nome.</p>}
      </div>
      <div className="flex justify-end">{removeButton}</div>
    </>
  )
}

/**
 * Local do chip: como o campo Local (ícone, aviso de local conhecido ou novo) e a lista dos locais
 * conhecidos, que o campo filtra com a busca do app (todos enquanto o texto não muda). ↑/↓ e Enter ou clique escolhem;
 * Enter sem escolha (ou Salvar) grava o texto digitado.
 */
function VenueEditor({ initial, onSave, removeButton }: { initial: string; onSave: (value: string) => void; removeButton: ReactNode }) {
  const [value, setValue] = useState(initial)
  const [active, setActive] = useState(-1)
  const listId = useId()
  const typed = value.trim()
  const known = KNOWN_VENUES.includes(typed)
  const options = value === initial ? KNOWN_VENUES : searchVenues(typed)
  return (
    <>
      <label className="flex flex-col gap-1 text-xs font-semibold text-fg-muted">
        Trocar local
        <span className="relative">
          <MapPinIcon
            className={`pointer-events-none absolute top-2 left-2 size-5 ${known ? 'text-brand' : 'text-fg-muted'}`}
            aria-hidden="true"
          />
          <input
            // oxlint-disable-next-line jsx-a11y/no-autofocus -- o balão abre pelo clique no chip: o foco vai para o campo
            autoFocus
            role="combobox"
            aria-expanded={options.length > 0}
            aria-controls={listId}
            aria-autocomplete="list"
            aria-activedescendant={active >= 0 && active < options.length ? `${listId}-${active}` : undefined}
            value={value}
            onChange={(event) => {
              setValue(event.target.value)
              setActive(-1)
            }}
            onFocus={(event) => event.target.select()}
            onKeyDown={(event) => {
              const count = options.length
              if (event.key === 'ArrowDown' && count) setActive((active + 1) % count)
              else if (event.key === 'ArrowUp' && count) setActive((active - 1 + count) % count)
              else if (event.key === 'Enter') onSave(options[active] ?? typed)
              else return
              event.preventDefault()
            }}
            className="h-9 w-full rounded-lg border border-border bg-surface pr-2 pl-9 text-sm font-normal text-fg"
          />
        </span>
      </label>
      <p className="text-xs text-fg-muted">
        {known ? 'Local conhecido: aparece no mapa.' : 'Local novo: sem coordenadas até entrar em src/content/venues.json.'}
      </p>
      {options.length > 0 && (
        <ul id={listId} role="listbox" aria-label="Locais conhecidos" className="-mx-3 max-h-48 overflow-y-auto py-1">
          {options.map((venue, index) => (
            <li
              key={venue}
              id={`${listId}-${index}`}
              role="option"
              aria-selected={index === active}
              onMouseDown={(event) => {
                event.preventDefault()
                onSave(venue)
              }}
              className="flex cursor-pointer items-center gap-2 px-3 py-1.5 text-sm aria-selected:bg-brand/15"
            >
              <MapPinIcon className="size-4 shrink-0 text-brand" aria-hidden="true" />
              <span className="truncate">{venue}</span>
            </li>
          ))}
        </ul>
      )}
      <div className="flex justify-end gap-2">
        {removeButton}
        <button type="button" onClick={() => onSave(typed)} className={buttonClassName('primary', 'h-9 px-3 text-xs')}>
          Salvar
        </button>
      </div>
    </>
  )
}

/** Texto do chip (o que não tem editor próprio): Enter ou Salvar grava. */
function TextEditor({
  kind,
  initial,
  onSave,
  removeButton,
}: {
  kind: string
  initial: string
  onSave: (value: string) => void
  removeButton: ReactNode
}) {
  const [value, setValue] = useState(initial)
  return (
    <>
      <label className="flex flex-col gap-1 text-xs font-semibold text-fg-muted">
        Editar {kind}
        <input
          // oxlint-disable-next-line jsx-a11y/no-autofocus -- o balão abre pelo clique no chip: o foco vai para o campo
          autoFocus
          value={value}
          onChange={(event) => setValue(event.target.value)}
          onFocus={(event) => event.target.select()}
          onKeyDown={(event) => {
            if (event.key !== 'Enter') return
            event.preventDefault()
            onSave(value)
          }}
          className="h-9 rounded-lg border border-border bg-surface px-2 text-sm font-normal text-fg"
        />
      </label>
      <div className="flex justify-end gap-2">
        {removeButton}
        <button type="button" onClick={() => onSave(value)} className={buttonClassName('primary', 'h-9 px-3 text-xs')}>
          Salvar
        </button>
      </div>
    </>
  )
}

/**
 * Pessoa do chip: o campo filtra a mesma lista do @ (↑/↓, Enter ou clique escolhe). Enter sem ninguém na
 * lista grava o @ digitado.
 */
function PersonEditor({ initial, onSave, removeButton }: { initial: string; onSave: (value: string) => void; removeButton: ReactNode }) {
  const [value, setValue] = useState(initial)
  const [active, setActive] = useState(0)
  const listId = useId()
  const query = value.trim().replace(/^@/, '').toLowerCase()
  const people = suggestPeople(query)
  const pick = (person: Person) => onSave(`@${person.handle}`)
  return (
    <>
      <label className="flex flex-col gap-1 text-xs font-semibold text-fg-muted">
        Editar pessoa
        <input
          // oxlint-disable-next-line jsx-a11y/no-autofocus -- o balão abre pelo clique no chip: o foco vai para o campo
          autoFocus
          role="combobox"
          aria-expanded={people.length > 0}
          aria-controls={listId}
          aria-autocomplete="list"
          aria-activedescendant={people.length > 0 ? `${listId}-${Math.min(active, people.length - 1)}` : undefined}
          value={value}
          onChange={(event) => {
            setValue(event.target.value)
            setActive(0)
          }}
          onFocus={(event) => event.target.select()}
          onKeyDown={(event) => {
            const count = people.length
            if (event.key === 'ArrowDown' && count) setActive((active + 1) % count)
            else if (event.key === 'ArrowUp' && count) setActive((active - 1 + count) % count)
            else if (event.key === 'Enter') {
              const chosen = people[Math.min(active, count - 1)]
              if (chosen) pick(chosen)
              else if (query) onSave(`@${query}`)
            } else return
            event.preventDefault()
          }}
          placeholder="@perfil"
          className="h-9 rounded-lg border border-border bg-surface px-2 text-sm font-normal text-fg"
        />
      </label>
      {people.length > 0 ? (
        <PeopleList id={listId} people={people} active={Math.min(active, people.length - 1)} onPick={pick} className="-mx-3" />
      ) : (
        <p className="text-xs text-fg-muted">Ninguém com esse @ nos eventos: Enter usa o que foi digitado.</p>
      )}
      <div className="flex justify-end">{removeButton}</div>
    </>
  )
}
