import { type PointerEvent, type Ref, useEffect, useImperativeHandle, useLayoutEffect, useRef, useState } from 'react'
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
  serializeDescription,
} from './descriptionDom'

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

/** Distância (px) antes de o toque/clique num chip virar arrasto. */
const DRAG_THRESHOLD = 4

/**
 * Descrição como "div editável" (contenteditable="plaintext-only": colar traz só o texto): os estilos
 * citados viram chips enquanto se digita (os mesmos que o app lê na descrição) e os chips se movem
 * arrastando, com mouse ou dedo, para qualquer ponto do texto. Uma barra mostra onde o chip vai entrar
 * e o chip segue o ponteiro, flutuando. Pelo teclado, o chip se apaga com Backspace como uma letra e
 * se move recortando e colando a palavra (ela volta a ser chip).
 */
export function DescriptionEditor({ id, initialValue, onChange, describedBy, titleHasTag, hasLocation, onPaste, ref }: Props) {
  const rootRef = useRef<HTMLDivElement>(null)
  const drag = useRef<Drag | null>(null)
  const [floating, setFloating] = useState<Floating | null>(null)
  const [dropCaret, setDropCaret] = useState<DOMRect | null>(null)
  const [empty, setEmpty] = useState(!initialValue)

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
    }
    document.addEventListener('selectionchange', onSelection)
    return () => document.removeEventListener('selectionchange', onSelection)
  }, [])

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
        contentEditable="plaintext-only"
        suppressContentEditableWarning
        spellCheck
        onInput={(event) => {
          const input = event.nativeEvent as InputEvent
          // Texto colado está pronto: vira chip inteiro, mesmo a linha onde o cursor fica.
          if (!input.isComposing) chipify(input.inputType !== 'insertFromPaste')
          const text = emit()
          if (input.inputType === 'insertFromPaste' && text) onPaste?.(text)
        }}
        onCompositionEnd={() => {
          chipify(true)
          emit()
        }}
        onBlur={() => {
          chipify(false)
          emit()
        }}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={(event) => endDrag(event)}
        onPointerCancel={(event) => endDrag(event, true)}
        className="max-h-96 min-h-36 w-full overflow-y-auto rounded-lg border border-border bg-surface px-3 py-2 leading-7 break-words whitespace-pre-wrap focus:outline-2 focus:outline-brand"
      />
      {empty && (
        <span aria-hidden="true" className="pointer-events-none absolute top-2 left-3 text-fg-muted/70">
          Aula de Salsa às 21h, depois festa com Bachata e Kizomba…
        </span>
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
