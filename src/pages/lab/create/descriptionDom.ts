import { genreColorClasses, OTHER_COLOR_CLASSES } from '../../../components/ui/genreColors'
import { isPending, readableInText, styleMatches } from './descriptionStyles'
import { sameTag, tagGenres } from './styleTags'

// A descrição como "div editável" (DescriptionEditor): texto com os estilos citados em chips. O DOM é
// a fonte durante a edição; o rascunho guarda só o texto (o chip vira a palavra como foi escrita).

/** Espaço de largura zero depois de um chip no fim de uma linha: sem ele o cursor não para depois do chip. */
const ANCHOR = '​'

export const CHIP_ATTR = 'data-style-chip'

// data-warn: o app não o lê na descrição (conjunto ou sigla sem tag no título), com ⚠.
const CHIP_CLASS =
  'data-[warn]:after:ml-1 data-[warn]:after:content-["⚠"] mx-px inline-flex cursor-grab touch-none items-center rounded-lg px-1.5 align-baseline text-[0.85em] leading-6 font-bold whitespace-nowrap select-none shadow-[inset_0_-2px_0_rgb(0_0_0/0.22)]'

/** Chip de um estilo: `text` como está no texto ("salsa"), `tag` a grafia da sugestão ("Salsa"). */
function createChip(text: string, tag: string): HTMLSpanElement {
  const chip = document.createElement('span')
  const [genre] = tagGenres(tag)
  chip.setAttribute(CHIP_ATTR, '')
  chip.dataset.text = text
  chip.dataset.tag = tag
  chip.contentEditable = 'false'
  chip.title = `${tag}: arraste para mover`
  chip.className = `${CHIP_CLASS} ${genre ? genreColorClasses(genre) : OTHER_COLOR_CLASSES}`
  chip.textContent = text
  return chip
}

export const isChip = (node: Node | null): node is HTMLElement => node instanceof HTMLElement && node.hasAttribute(CHIP_ATTR)

/** Texto da descrição: chips viram a palavra; <br> e blocos (Enter em alguns navegadores) viram quebra de linha. */
export function serializeDescription(root: Node): string {
  let out = ''
  for (const child of root.childNodes) {
    if (child.nodeType === Node.TEXT_NODE) out += (child as Text).data
    else if (isChip(child)) out += child.dataset.text ?? ''
    else if (child.nodeName === 'BR') out += '\n'
    else if (child.nodeName === 'DIV' || child.nodeName === 'P')
      out += `${out && !out.endsWith('\n') ? '\n' : ''}${serializeDescription(child)}`
    else out += serializeDescription(child)
  }
  return out.replaceAll(ANCHOR, '').replaceAll(' ', ' ')
}

/** Depois de um chip sem texto em seguida, um âncora para o cursor. */
function anchorChips(root: HTMLElement) {
  for (const chip of root.querySelectorAll<HTMLElement>(`[${CHIP_ATTR}]`)) {
    const next = chip.nextSibling
    if (!next || next.nodeType !== Node.TEXT_NODE || (next as Text).data === '') chip.after(document.createTextNode(ANCHOR))
  }
}

/** Monta o conteúdo a partir do texto, com todos os estilos em chips. */
export function renderDescription(root: HTMLElement, text: string) {
  root.replaceChildren()
  let last = 0
  for (const match of styleMatches(text)) {
    root.append(text.slice(last, match.start), createChip(match.text, match.tag))
    last = match.end
  }
  root.append(text.slice(last))
  anchorChips(root)
}

type Caret = { node: Node; offset: number }

/**
 * Transforma em chip os estilos digitados nos textos do editor, menos o que ainda está sendo digitado
 * no cursor (isPending). Sem cursor (`caret` null, ao sair do campo), todos. Devolve onde o cursor
 * deve ficar (o nó de texto pode ter sido dividido).
 */
export function chipifyDescription(root: HTMLElement, caret: Caret | null): Caret | null {
  let result = caret
  const texts: Text[] = []
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
    acceptNode: (node) => (node.parentElement?.closest(`[${CHIP_ATTR}]`) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT),
  })
  while (walker.nextNode()) texts.push(walker.currentNode as Text)

  for (const node of texts) {
    const caretHere = result?.node === node ? result.offset : null
    const matches = styleMatches(node.data).filter((match) => !isPending(node.data, match, caretHere))
    // Da direita para a esquerda: dividir o nó não muda as posições das ocorrências anteriores.
    for (const match of matches.toReversed()) {
      const middle = node.splitText(match.start)
      const after = middle.splitText(match.end - match.start)
      middle.replaceWith(createChip(match.text, match.tag))
      if (result?.node === node && result.offset >= match.end) result = { node: after, offset: result.offset - match.end }
    }
  }
  anchorChips(root)
  return result
}

/** Ponto do texto sob o ponteiro (onde o chip arrastado vai entrar), fora dos chips. */
export function dropPoint(root: HTMLElement, x: number, y: number): Range | null {
  let range: Range | null = null
  if ('caretPositionFromPoint' in document) {
    const position = document.caretPositionFromPoint(x, y)
    if (position) {
      range = document.createRange()
      range.setStart(position.offsetNode, position.offset)
    }
  } else range = (document as Document).caretRangeFromPoint?.(x, y) ?? null
  if (!range || !root.contains(range.startContainer)) return null
  // Em cima de um chip: antes ou depois dele, pela metade mais perto.
  const chip = (range.startContainer instanceof Element ? range.startContainer : range.startContainer.parentElement)?.closest(
    `[${CHIP_ATTR}]`,
  )
  if (chip) {
    const rect = chip.getBoundingClientRect()
    range = document.createRange()
    if (x < rect.left + rect.width / 2) range.setStartBefore(chip)
    else range.setStartAfter(chip)
  }
  range.collapse(true)
  return range
}

const WORD_CHAR = /[\p{L}\p{N}]/u

/** Espaço entre o chip e uma palavra colada nele. */
function padChip(chip: HTMLElement) {
  const before = chip.previousSibling
  const after = chip.nextSibling
  if (before instanceof Text && WORD_CHAR.test(before.data.replaceAll(ANCHOR, '').slice(-1))) before.appendData(' ')
  if (after instanceof Text && WORD_CHAR.test(after.data.replaceAll(ANCHOR, '').charAt(0))) after.insertData(0, ' ')
}

/** Põe um chip novo no ponto (ou no fim do texto) e devolve o chip. */
export function insertChip(root: HTMLElement, tag: string, range: Range | null): HTMLSpanElement {
  const chip = createChip(tag, tag)
  if (range && root.contains(range.startContainer)) range.insertNode(chip)
  else {
    const last = serializeDescription(root)
    if (last && !/\s$/.test(last)) root.append(' ')
    root.append(chip)
  }
  padChip(chip)
  root.normalize()
  anchorChips(root)
  return chip
}

/**
 * Marca, quando o título fica sem tag (vários estilos), os chips que o app não lê na descrição
 * (conjuntos e siglas: Latinas, SBK). A descrição pode repetir estilos: repetidos não são marcados.
 */
export function decorateChips(root: HTMLElement, titleHasTag: boolean) {
  for (const chip of root.querySelectorAll<HTMLElement>(`[${CHIP_ATTR}]`)) {
    const tag = chip.dataset.tag ?? ''
    const warn = !titleHasTag && !readableInText(tag)
    chip.toggleAttribute('data-warn', warn)
    chip.title = warn
      ? `${tag}: com vários estilos o título fica sem tag, e o app não lê "${tag}" na descrição. Use os estilos (ex.: Salsa, Bachata).`
      : `${tag}: arraste para mover`
  }
}

/** Tira todos os chips do estilo (e o espaço que sobraria). */
export function removeChips(root: HTMLElement, tag: string) {
  for (const chip of root.querySelectorAll<HTMLElement>(`[${CHIP_ATTR}]`)) {
    if (!sameTag(chip.dataset.tag ?? '', tag)) continue
    const prev = chip.previousSibling
    const next = chip.nextSibling
    chip.remove()
    if (next instanceof Text && next.data.startsWith(ANCHOR)) next.deleteData(0, 1)
    if (next instanceof Text && (!(prev instanceof Text) || /\s$/.test(prev.data) || prev.data === '') && /^[ \u00a0]/.test(next.data))
      next.deleteData(0, 1)
  }
  root.normalize()
  anchorChips(root)
}

/** Acrescenta uma linha no fim do texto. */
export function appendLine(root: HTMLElement, line: string) {
  const text = serializeDescription(root)
  root.append(`${text && !text.endsWith('\n') ? '\n' : ''}${line}`)
  root.normalize()
}

/**
 * Move o chip para o ponto: tira o espaço que sobraria no lugar antigo ("a  b") e põe espaço entre o
 * chip e uma palavra colada nele no lugar novo.
 */
export function moveChip(root: HTMLElement, chip: HTMLElement, range: Range) {
  const prev = chip.previousSibling
  const next = chip.nextSibling
  chip.remove()
  if (prev instanceof Text && next instanceof Text) {
    if (next.data.startsWith(ANCHOR)) next.deleteData(0, 1)
    if (/\s$/.test(prev.data) && /^\s/.test(next.data)) next.deleteData(0, 1)
  }
  range.insertNode(chip)
  padChip(chip)
  root.normalize()
  anchorChips(root)
}
