import {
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
import {
  CHIP_ATTR,
  chipifyDescription,
  decorateChips,
  dropPoint,
  formatDescription,
  caretOffset,
  placeCaret,
  charBeforeCaret,
  prefixBefore,
  setPrefixBefore,
  unlabelChip,
  appendLine,
  insertChip,
  isChip,
  lineStart,
  moveChip,
  removeChips,
  renderDescription,
  replaceChip,
  serializeDescription,
  unlinkVenue,
} from './descriptionDom'
import { mentionQuery, type Person, personByName, personText, suggestPeople } from './mentions'
import { type PersonPrefix, splitNamed } from './personPrefix'
import { MapPinIcon, XIcon } from '@phosphor-icons/react'
import { PeopleList, PrefixPicker } from './PeopleList'
import { useMediaQuery } from '../../../puniui/hooks/use-media-query'
import { MD_QUERY } from '../../../lib/breakpoints'
import { buttonVariants, IconButton } from '../../../puniui/components/ui/button'
import { KNOWN_VENUES, searchVenues } from './venueSearch'
import { FormatToolbar } from './FormatToolbar'
import { StyleChoices } from './StyleChoices'
import { type InlineFormat, type LineFormat, MARKER, toggleInline, toggleLines } from './whatsappFormat'
import { PriceForm } from './PriceTag'
import { matchingGroups } from './styleTags'
import { cn } from '../../../puniui/lib/utils'
import { track } from '../../../analytics/track'

/** O que o formulário pode pedir ao editor: tirar um estilo, o preço que não cabe no título, trocar o texto. */
export type DescriptionEditorHandle = {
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
type Editing = {
  index: number
  kind: string
  value: string
  /** Chip de @perfil: o prefixo do papel escrito logo antes dele ("DJ @x"). */
  prefix?: PersonPrefix
  left: number
  top?: number
  bottom?: number
}

/** Largura e altura (aproximada) do balão de edição de cada tipo, para caber na janela. */
const EDITOR_SIZE: Record<string, { width: number; height: number }> = {
  price: { width: 448, height: 560 },
  profile: { width: 320, height: 330 },
  person: { width: 320, height: 330 },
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

  /** Seleção dentro da descrição; sem ela, volta o foco ao último ponto do cursor (ou ao fim do texto). */
  const editorSelection = (): { selection: Selection; range: Range } | null => {
    const root = rootRef.current
    const selection = document.getSelection()
    if (!root || !selection) return null
    if (selection.rangeCount && root.contains(selection.anchorNode)) return { selection, range: selection.getRangeAt(0) }
    root.focus({ preventScroll: true })
    if (lastOffset.current !== null) placeCaret(root, lastOffset.current)
    else {
      const end = document.createRange()
      end.selectNodeContents(root)
      end.collapse(false)
      selection.removeAllRanges()
      selection.addRange(end)
    }
    return { selection, range: selection.getRangeAt(0) }
  }

  /** Troca o trecho pelo texto (inserção do navegador: o Ctrl+Z desfaz e o onInput refaz os chips). */
  const replaceWith = (selection: Selection, range: Range, text: string) => {
    selection.removeAllRanges()
    selection.addRange(range)
    // O input que o insertText dispara é da barra, não digitação: vira um passo próprio no Desfazer.
    fromToolbar.current = true
    document.execCommand('insertText', false, text)
    fromToolbar.current = false
  }

  /**
   * Pessoa no cursor com o prefixo do papel ("DJ Ray (@raydjmusic)", ver personText), com espaço antes se estiver colado numa palavra. "Mais info:"
   * só vale no começo da linha: abre uma linha nova se o cursor não estiver no começo de uma.
   */
  const insertPerson = (person: Person, prefix: PersonPrefix) => {
    const root = rootRef.current
    const current = editorSelection()
    if (!root || !current) return
    const before = charBeforeCaret(root)
    const lead = prefix.lineStart ? (before && before !== '\n' ? '\n' : '') : before && !/\s/.test(before) ? ' ' : ''
    replaceWith(current.selection, current.range, `${lead}${prefix.text}${personText(person, prefix.role === 'dj')} `)
  }

  /** Local na linha do 📍 (o que o app lê como local): numa linha nova se o cursor não estiver no começo de uma. */
  const insertVenue = (venue: string) => {
    const root = rootRef.current
    const current = editorSelection()
    if (!root || !current) return
    const before = charBeforeCaret(root)
    replaceWith(current.selection, current.range, `${before && before !== '\n' ? '\n' : ''}📍 ${venue}`)
  }

  /** Negrito, itálico…: marca a seleção; sem seleção, põe as duas marcas e o cursor entre elas. */
  const formatInline = (format: InlineFormat) => {
    const current = editorSelection()
    if (!current) return
    const { selection, range } = current
    if (range.collapsed) {
      const marker = MARKER[format]
      replaceWith(selection, range, marker + marker)
      for (let i = 0; i < marker.length; i++) selection.modify('move', 'backward', 'character')
      return
    }
    const text = serializeDescription(range.cloneContents())
    const next = toggleInline(text, format)
    if (next !== text) replaceWith(selection, range, next)
  }

  /** Lista e citação: do começo da linha do cursor (ou da seleção) até o fim da seleção. */
  const formatLines = (format: LineFormat) => {
    const root = rootRef.current
    const current = editorSelection()
    if (!root || !current) return
    const { selection, range } = current
    const start = lineStart(root, range.startContainer, range.startOffset)
    const lines = document.createRange()
    lines.setStart(start.node, start.offset)
    lines.setEnd(range.endContainer, range.endOffset)
    replaceWith(selection, lines, toggleLines(serializeDescription(lines.cloneContents()), format))
  }

  /** Estilo da barra: chip no cursor (ou onde ele estava antes de abrir a lista, ou no fim). */
  const insertStyle = (tag: string) => {
    const root = rootRef.current
    const current = editorSelection()
    if (!root || !current) return
    current.range.collapse(false)
    insertChip(root, tag, current.range)
    lastCaret.current = null
    emit()
  }

  const insertEmoji = (emoji: string) => {
    const current = editorSelection()
    if (current) replaceWith(current.selection, current.range, emoji)
  }

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    // Desfazer (Cmd/Ctrl+Z) e refazer (Cmd/Ctrl+Shift+Z ou Ctrl+Y) pelo histórico do editor.
    const mod = event.ctrlKey || event.metaKey
    const key = event.key.toLowerCase()
    if (mod && !event.altKey && (key === 'z' || (key === 'y' && event.ctrlKey))) {
      event.preventDefault()
      travel(key === 'y' || event.shiftKey ? 1 : -1)
      return
    }
    // Atalhos de negrito e itálico, como no WhatsApp Web.
    if ((event.ctrlKey || event.metaKey) && !event.altKey && !event.shiftKey && /^[bi]$/i.test(event.key)) {
      event.preventDefault()
      formatInline(event.key.toLowerCase() === 'b' ? 'bold' : 'italic')
      return
    }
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
    if (!rootRef.current) return
    renderDescription(rootRef.current, initial.current)
    formatDescription(rootRef.current)
  }, [])

  useEffect(() => {
    if (rootRef.current) decorateChips(rootRef.current, { titleHasTag, hasLocation })
  }, [titleHasTag, hasLocation])

  // Último ponto do cursor na descrição: o estilo escolhido no campo "Estilos" entra ali (senão, no fim).
  const lastCaret = useRef<Range | null>(null)
  // O mesmo ponto em caracteres do texto: continua certo quando os chips dividem os nós (ao sair do campo).
  const lastOffset = useRef<number | null>(null)
  useEffect(() => {
    const onSelection = () => {
      const selection = document.getSelection()
      if (selection?.rangeCount && rootRef.current?.contains(selection.anchorNode)) {
        lastCaret.current = selection.getRangeAt(0).cloneRange()
        lastOffset.current = caretOffset(rootRef.current)
      }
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
  /** Grava o balão: o texto novo do chip e, num @perfil, o prefixo do papel antes dele (se veio). */
  const saveEdit = (value: string, prefix?: PersonPrefix) => {
    const root = rootRef.current
    const chip = root?.querySelectorAll<HTMLElement>(`[${CHIP_ATTR}]`)[editing?.index ?? -1]
    if (!root || !chip) return setEditing(null)
    setEditing(null)
    const index = editing?.index ?? -1
    keepPlace(root, () => {
      // @perfil: grava "Nome (@perfil)" (personText); o rótulo antigo sai antes, para não ficar "Ray (Ray (@x))".
      if (prefix && editing?.kind === 'profile') {
        if (value.includes('(')) unlabelChip(chip)
        setPrefixBefore(chip, prefix)
      }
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
    formatDescription(root)
    const text = serializeDescription(root)
    setEmpty(!text)
    onChange(text)
    record(root, text)
    return text
  }

  /**
   * Histórico próprio do Desfazer/Refazer: os chips e a formatação mexem no DOM por script, e o Ctrl+Z do navegador
   * se perde. Cada mudança do texto vira um passo (com o cursor); digitação seguida (menos de 1s entre as teclas)
   * fica num passo só. Desfazer volta o texto e o cursor; uma mudança nova descarta o que dava para refazer.
   */
  const history = useRef<{ steps: { text: string; caret: number }[]; index: number; at: number; typing: boolean }>({
    steps: [{ text: initialValue, caret: initialValue.length }],
    index: 0,
    at: 0,
    typing: false,
  })
  const typing = useRef(false)
  const fromToolbar = useRef(false)
  const restoring = useRef(false)

  const record = (root: HTMLElement, text: string) => {
    const state = history.current
    if (restoring.current || state.steps[state.index].text === text) return
    const step = { text, caret: caretOffset(root) ?? text.length }
    const now = Date.now()
    state.steps = state.steps.slice(0, state.index + 1)
    // Só junta com o passo anterior se ele também foi digitação (um negrito no meio separa).
    if (typing.current && state.typing && state.index > 0 && now - state.at < 1000) state.steps[state.index] = step
    else {
      state.steps.push(step)
      state.index += 1
    }
    state.at = now
    state.typing = typing.current
    typing.current = false
  }

  const travel = (direction: -1 | 1) => {
    const root = rootRef.current
    const state = history.current
    const step = state.steps[state.index + direction]
    if (!root || !step) return
    state.index += direction
    state.at = 0
    state.typing = false
    restoring.current = true
    renderDescription(root, step.text)
    emit()
    root.focus({ preventScroll: true })
    placeCaret(root, step.caret)
    restoring.current = false
  }

  // Desfazer pelo menu Editar (ou pelo gesto do celular): mesmo histórico.
  useEffect(() => {
    const root = rootRef.current
    if (!root) return
    const onBeforeInput = (event: InputEvent) => {
      if (event.inputType !== 'historyUndo' && event.inputType !== 'historyRedo') return
      event.preventDefault()
      travel(event.inputType === 'historyUndo' ? -1 : 1)
    }
    root.addEventListener('beforeinput', onBeforeInput)
    return () => root.removeEventListener('beforeinput', onBeforeInput)
  })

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
        ...(kind === 'profile' ? { prefix: prefixBefore(current.chip) } : {}),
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
      {/* Uma caixa só: a barra presa no alto e o texto embaixo; o contorno de foco vale para as duas. */}
      <div className="rounded-lg border border-border bg-card focus-within:outline-2 focus-within:outline-primary">
        <FormatToolbar
          onInline={formatInline}
          onLines={formatLines}
          onEmoji={insertEmoji}
          onStyle={insertStyle}
          onPerson={insertPerson}
          onVenue={insertVenue}
        />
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
              // Digitação seguida vira um passo só no Desfazer.
              typing.current = input.inputType === 'insertText' && !fromToolbar.current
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
            className="min-h-36 w-full overflow-y-auto rounded-b-lg px-3 py-2 leading-7 break-words whitespace-pre-wrap outline-none md:max-h-96"
          />
          {empty && (
            <span aria-hidden="true" className="pointer-events-none absolute top-2 left-3 text-muted-foreground/70">
              Aula de Salsa às 21h, depois festa com Bachata e Kizomba…
            </span>
          )}
        </div>
      </div>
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
          className="fixed z-50 w-96 max-w-[calc(100vw-16px)] rounded-xl border-2 border-border bg-card shadow-md"
          style={{ left: mention.left, top: mention.top }}
        />
      )}
      {dropCaret && (
        <span
          aria-hidden="true"
          className="pointer-events-none fixed z-40 w-0.5 rounded bg-primary"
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
  onSave: (value: string, prefix?: PersonPrefix) => void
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
    <button
      {...track('new.chip-remove')}
      type="button"
      onClick={onRemove}
      className={cn(buttonVariants({ variant: 'ghost' }), 'h-9 px-3 text-xs')}
    >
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
          ? 'fixed inset-0 z-50 flex flex-col gap-3 overflow-y-auto bg-card px-4 pt-[calc(0.5rem+env(safe-area-inset-top))] pb-[calc(1rem+env(safe-area-inset-bottom))]'
          : `fixed z-50 flex flex-col gap-2 rounded-xl border-2 border-border bg-card p-3 shadow-md ${editing.kind === 'price' ? 'overflow-hidden' : 'overflow-y-auto'}`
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
        <div className="sticky top-0 z-10 -mx-4 flex items-center gap-2 border-b-2 border-border bg-card px-4 py-1">
          <h2 className="flex-1 text-lg font-bold">Editar {kind}</h2>
          <IconButton
            {...track('new.chip-close')}
            label="Fechar"
            icon={<XIcon className="size-5" aria-hidden="true" />}
            onClick={onClose}
          />
        </div>
      )}
      {editing.kind === 'profile' || editing.kind === 'person' ? (
        <PersonEditor
          initial={editing.value}
          named={editing.kind === 'person'}
          initialPrefix={editing.prefix}
          onSave={onSave}
          removeButton={removeButton}
        />
      ) : editing.kind === 'style' ? (
        <StyleEditor current={editing.value} onSave={onSave} removeButton={removeButton} />
      ) : editing.kind === 'venue' ? (
        <VenueEditor
          initial={editing.value}
          onSave={onSave}
          removeButton={
            <>
              <button
                {...track('new.venue-unlink')}
                type="button"
                onClick={onUnlink}
                title="Não é o local: tira o 📍 da linha e o texto fica como está"
                className={cn(buttonVariants({ variant: 'ghost' }), 'h-9 px-3 text-xs')}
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
      <label className="flex flex-col gap-1 text-xs font-semibold text-muted-foreground">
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
          className="h-9 rounded-lg border border-border bg-card px-2 text-sm font-normal text-foreground"
        />
      </label>
      <StyleChoices groups={groups} current={current} onPick={onSave} />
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
      <label className="flex flex-col gap-1 text-xs font-semibold text-muted-foreground">
        Trocar local
        <span className="relative">
          <MapPinIcon
            className={`pointer-events-none absolute top-2 left-2 size-5 ${known ? 'text-primary-ink' : 'text-muted-foreground'}`}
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
            className="h-9 w-full rounded-lg border border-border bg-card pr-2 pl-9 text-sm font-normal text-foreground"
          />
        </span>
      </label>
      <p className="text-xs text-muted-foreground">
        {known ? 'Local conhecido: aparece no mapa.' : 'Local novo: sem coordenadas até entrar em src/content/venues.json.'}
      </p>
      {options.length > 0 && (
        <ul id={listId} role="listbox" aria-label="Locais conhecidos" className="-mx-3 max-h-48 overflow-y-auto py-1">
          {options.map((venue, index) => (
            <li
              key={venue}
              {...track('new.venue-option')}
              id={`${listId}-${index}`}
              role="option"
              aria-selected={index === active}
              onMouseDown={(event) => {
                event.preventDefault()
                onSave(venue)
              }}
              className="flex cursor-pointer items-center gap-2 px-3 py-1.5 text-sm aria-selected:bg-primary/15"
            >
              <MapPinIcon className="size-4 shrink-0 text-primary-ink" aria-hidden="true" />
              <span className="truncate">{venue}</span>
            </li>
          ))}
        </ul>
      )}
      <div className="flex justify-end gap-2">
        {removeButton}
        <button
          {...track('new.chip-save')}
          type="button"
          onClick={() => onSave(typed)}
          className={cn(buttonVariants(), 'h-9 px-3 text-xs')}
        >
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
      <label className="flex flex-col gap-1 text-xs font-semibold text-muted-foreground">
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
          className="h-9 rounded-lg border border-border bg-card px-2 text-sm font-normal text-foreground"
        />
      </label>
      <div className="flex justify-end gap-2">
        {removeButton}
        <button
          {...track('new.chip-save')}
          type="button"
          onClick={() => onSave(value)}
          className={cn(buttonVariants(), 'h-9 px-3 text-xs')}
        >
          Salvar
        </button>
      </div>
    </>
  )
}

/**
 * Pessoa do chip: a lista do @ com todo mundo e a mais provável marcada (a do @, ou a mais parecida com o nome citado);
 * digitando, filtra (↑/↓, Enter ou clique escolhe). `named`: chip de quem foi citado pelo nome ("DJ Tanya"), que vira o
 * @ escolhido mantendo o "DJ " da frente. Enter sem ninguém na lista grava o que foi digitado.
 */
function PersonEditor({
  initial,
  named = false,
  initialPrefix,
  onSave,
  removeButton,
}: {
  initial: string
  named?: boolean
  /** Chip de @perfil: o prefixo escrito antes dele. */
  initialPrefix?: PersonPrefix
  onSave: (value: string, prefix?: PersonPrefix) => void
  removeButton: ReactNode
}) {
  const [value, setValue] = useState(initial)
  // "DJ Tanya" → busca "Tanya" (o que vem depois do prefixo); "@perfil" → "perfil".
  const searchText = (text: string) => (named ? splitNamed(text.trim()).name : text.trim().replace(/^@/, '')).toLowerCase()
  // Enquanto o texto é o do chip, a lista mostra todo mundo (com a pessoa provável marcada); digitando, filtra.
  const changed = value !== initial
  const query = changed ? searchText(value) : ''
  const people = suggestPeople(query)
  // Marcada: a pessoa do @ ou a que tem o nome citado ("DJ Di Love" → @diogopto pelos aliases). Nome fora do
  // diretório: ninguém marcado (Enter grava o texto; ↓ começa a escolher).
  const [active, setActive] = useState(() => {
    const handle = named ? personByName(splitNamed(initial).name)?.handle : searchText(initial)
    return people.findIndex((person) => person.handle.toLowerCase() === handle?.toLowerCase())
  })
  const current = active >= 0 ? Math.min(active, people.length - 1) : -1
  // Citado pelo nome: o prefixo do papel fica no chip ("DJ Tanya" → "DJ @tetiana__kuzmenko") e dá para trocar; o que
  // vem antes dele no chip ("Ray " em "Ray DJ Music") fica.
  const parts = splitNamed(initial)
  const prefix = named ? parts.prefix : (initialPrefix ?? parts.prefix)
  const listId = useId()
  /**
   * Grava a pessoa com o prefixo, como "Nome (@perfil)": no chip pelo nome, o prefixo é parte do texto; no @perfil,
   * fica antes do chip.
   */
  const save = (person: Person | undefined, chosen: PersonPrefix) => {
    // O nome escrito no chip fica (a não ser que outra pessoa tenha sido buscada): "DJ Ray" → "DJ Ray (@raydjmusic)".
    const written = named && !changed ? parts.name : undefined
    if (named) onSave(`${parts.lead}${chosen.text}${person ? personText(person, chosen.role === 'dj', written) : parts.name}`)
    else onSave(person ? personText(person, chosen.role === 'dj') : initial, chosen)
  }
  const pick = (person: Person) => save(person, prefix)
  // Trocar o prefixo grava na hora e fecha o balão. A pessoa só muda se outra foi escolhida na busca; senão fica a do
  // chip (o nome citado continua nome; o @ ganha o nome, "Nome (@perfil)").
  const choosePrefix = (chosen: PersonPrefix) =>
    save(
      changed && current >= 0
        ? people[current]
        : named
          ? undefined
          : people.find((person) => `@${person.handle}`.toLowerCase() === initial.toLowerCase()),
      chosen,
    )
  return (
    <>
      <label className="flex flex-col gap-1 text-xs font-semibold text-muted-foreground">
        Editar pessoa
        <input
          // oxlint-disable-next-line jsx-a11y/no-autofocus -- o balão abre pelo clique no chip: o foco vai para o campo
          autoFocus
          role="combobox"
          aria-expanded={people.length > 0}
          aria-controls={listId}
          aria-autocomplete="list"
          aria-activedescendant={current >= 0 ? `${listId}-${current}` : undefined}
          value={value}
          onChange={(event) => {
            setValue(event.target.value)
            setActive(0)
          }}
          onFocus={(event) => event.target.select()}
          onKeyDown={(event) => {
            const count = people.length
            if (event.key === 'ArrowDown' && count) setActive((current + 1) % count)
            else if (event.key === 'ArrowUp' && count) setActive((current <= 0 ? count : current) - 1)
            else if (event.key === 'Enter') {
              const chosen = current >= 0 ? people[current] : undefined
              if (chosen) pick(chosen)
              else if (named ? value.trim() : query) onSave(named ? value.trim() : `@${query}`)
            } else return
            event.preventDefault()
          }}
          placeholder={named ? 'Nome ou @perfil' : '@perfil'}
          className="h-9 rounded-lg border border-border bg-card px-2 text-sm font-normal text-foreground"
        />
      </label>
      <PrefixPicker value={prefix} onChange={choosePrefix} inline />
      {people.length > 0 ? (
        <PeopleList id={listId} people={people} active={current} onPick={pick} className="-mx-3" />
      ) : (
        <p className="text-xs text-muted-foreground">Ninguém com esse nome nos eventos: Enter usa o que foi digitado.</p>
      )}
      <div className="flex justify-end">{removeButton}</div>
    </>
  )
}
