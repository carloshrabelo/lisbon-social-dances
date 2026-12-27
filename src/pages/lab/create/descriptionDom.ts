import { formatRanges, type InlineFormat } from './whatsappFormat'
import { genreColorClasses, OTHER_COLOR_CLASSES } from '../../../components/ui/genreColors'
import { extractPromoters, type Role } from '../../../domain/promoters'
import { ROLE_LABEL } from '../people/roleLabels'
import { readableInText } from './descriptionStyles'
import { descriptionTokens, type Token, type TokenKind } from './descriptionTokens'
import { directoryRole, personByName, socialOf } from './mentions'
import { type PersonPrefix, prefixAtEnd, splitNamed } from './personPrefix'
import { socialIcon } from '../../../components/ui/socialIcons'
import { sameTag, tagGenres } from './styleTags'

// A descrição como "div editável" (DescriptionEditor): texto com o que o app identifica em chips
// (estilos, preço, @perfis, local; ver descriptionTokens). O DOM é a fonte durante a edição; o rascunho
// guarda só o texto (o chip vira o trecho como foi escrito).

/** Espaço de largura zero depois de um chip no fim de uma linha: sem ele o cursor não para depois do chip. */
const ANCHOR = '​'

/** Atributo dos trechos com a formatação do WhatsApp aplicada (só aparência: o texto continua com as marcas). */
const FORMAT_ATTR = 'data-format'
export const CHIP_ATTR = 'data-style-chip'

// data-warn: o app não o lê na descrição (conjunto ou sigla sem tag no título), com ⚠.
// data-muted: o app não usa este (2º preço, local com o campo Local preenchido), apagado.
const CHIP_CLASS =
  'data-[muted]:opacity-50 data-[warn]:after:ml-1 data-[warn]:after:content-["⚠"] mx-px inline-flex cursor-grab touch-none items-center rounded-lg px-1.5 align-baseline text-[0.85em] leading-6 font-bold max-w-full select-none shadow-[inset_0_-2px_0_rgb(0_0_0/0.22)]'

/** Cor e rótulo de cada tipo de chip (o estilo usa a cor do estilo e não tem rótulo). */
const KIND: Record<Exclude<TokenKind, 'style'>, { className: string; label: string }> = {
  price: { className: 'bg-muted text-foreground ring-1 ring-border whitespace-nowrap', label: 'Preço' },
  profile: { className: 'bg-primary/15 text-primary-ink whitespace-nowrap', label: 'Perfil' },
  person: { className: 'bg-primary/15 text-primary-ink whitespace-nowrap', label: 'Pessoa' },
  // O local é longo (nome, rua, código postal): quebra a linha em vez de alargar o campo.
  venue: { className: 'bg-muted text-foreground ring-1 ring-border', label: 'Local' },
}

/** Chip de um trecho identificado: `text` como está no texto ("salsa"), `tag` a grafia da sugestão ("Salsa") ou o @. */
function createChip({ text, tag, kind }: Pick<Token, 'text' | 'tag' | 'kind'>): HTMLSpanElement {
  const chip = document.createElement('span')
  chip.setAttribute(CHIP_ATTR, '')
  chip.dataset.text = text
  chip.dataset.tag = tag
  chip.dataset.kind = kind
  chip.contentEditable = 'false'
  chip.title = 'Arraste para mover'
  if (kind === 'style') {
    const [genre] = tagGenres(tag)
    chip.className = `${CHIP_CLASS} whitespace-nowrap ${genre ? genreColorClasses(genre) : OTHER_COLOR_CLASSES}`
    chip.textContent = text
  } else {
    chip.className = `${CHIP_CLASS} ${KIND[kind].className}`
    const label = document.createElement('span')
    label.dataset.label = ''
    label.className = 'mr-1 text-[0.7em] font-semibold tracking-wide uppercase opacity-70'
    label.textContent = KIND[kind].label
    chip.append(label)
    // @ de quem tem Instagram (ou, sem ele, Facebook) no diretório: o ícone da rede antes do @.
    // Citado pelo nome e achado no diretório (nome, nome de DJ ou alias): o ícone da rede dele também.
    const known = kind === 'person' ? personByName(splitNamed(text).name) : undefined
    const social = kind === 'profile' ? socialOf(tag) : known && !known.named ? socialOf(known.handle) : undefined
    if (social) chip.append(socialIcon(social, 'mr-0.5 size-[1.05em] shrink-0'))
    chip.append(text)
  }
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
    // Um trecho formatado logo depois (com texto) também serve de lugar para o cursor.
    const formatted = next instanceof HTMLElement && next.hasAttribute(FORMAT_ATTR) && !!next.textContent
    if (!formatted && (!next || next.nodeType !== Node.TEXT_NODE || (next as Text).data === '')) chip.after(document.createTextNode(ANCHOR))
  }
}

/** Monta o conteúdo a partir do texto, com tudo o que o app identifica em chips. */
export function renderDescription(root: HTMLElement, text: string) {
  root.replaceChildren()
  let last = 0
  for (const token of descriptionTokens(text)) {
    root.append(text.slice(last, token.start), createChip(token))
    last = token.end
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
    // O chip logo depois entra no texto lido (sem virar chip de novo): "DJ Ray (" antes de um @ já em chip ainda é o
    // rótulo dele, não uma pessoa citada pelo nome.
    const next = node.nextSibling
    const tail = next instanceof HTMLElement && next.hasAttribute(CHIP_ATTR) ? (next.dataset.text ?? '') : ''
    const matches = descriptionTokens(node.data + tail, caretHere).filter((match) => match.end <= node.length)
    // Da direita para a esquerda: dividir o nó não muda as posições das ocorrências anteriores.
    for (const match of matches.toReversed()) {
      const middle = node.splitText(match.start)
      const after = middle.splitText(match.end - match.start)
      middle.replaceWith(createChip(match))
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
  else if (isChip(before)) chip.before(' ')
  if (after instanceof Text && WORD_CHAR.test(after.data.replaceAll(ANCHOR, '').charAt(0))) after.insertData(0, ' ')
  else if (isChip(after)) chip.after(' ')
}

/** Põe um chip novo no ponto (ou no fim do texto) e devolve o chip. */
export function insertChip(root: HTMLElement, tag: string, range: Range | null): HTMLSpanElement {
  const chip = createChip({ text: tag, tag, kind: 'style' })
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
 * Marca os chips conforme o que o app faz com eles: estilo que ele não lê na descrição quando o título
 * fica sem tag (⚠); o papel de cada @ (promotor, DJ, professor, local; extractPromoters, com o texto
 * todo); e apaga o que o app não usa (os preços depois do primeiro; o local, com o campo Local preenchido).
 */
export function decorateChips(root: HTMLElement, { titleHasTag, hasLocation }: { titleHasTag: boolean; hasLocation: boolean }) {
  const roles = new Map(extractPromoters(serializeDescription(root)).mentions.map((mention) => [mention.handle, mention.role]))
  let pricesSeen = 0
  for (const chip of root.querySelectorAll<HTMLElement>(`[${CHIP_ATTR}]`)) {
    const tag = chip.dataset.tag ?? ''
    const text = chip.dataset.text ?? ''
    const label = chip.querySelector<HTMLElement>('[data-label]')
    if (chip.dataset.kind === 'style') {
      // "Africanas": o app não lê "Afro" no texto, mas lê o alias como está escrito.
      const warn = !titleHasTag && !readableInText(tag) && !readableInText(text)
      chip.toggleAttribute('data-warn', warn)
      chip.title = warn
        ? `${tag}: com vários estilos o título fica sem tag, e o app não lê "${tag}" na descrição. Use os estilos (ex.: Salsa, Bachata).`
        : `Estilo ${tag}: arraste para mover`
    } else if (chip.dataset.kind === 'profile') {
      // O papel sai do texto em volta; sem pista no texto, o do diretório (promoters.json).
      const fromText = roles.get(tag)
      const role = fromText && fromText !== 'other' ? fromText : (directoryRole(tag) ?? 'other')
      const name = role === 'other' ? 'Perfil' : ROLE_LABEL[role]
      if (label) label.textContent = name
      const social = socialOf(tag)
      const network = social === 'instagram' ? ', no Instagram' : social === 'facebook' ? ', no Facebook' : ''
      chip.title = `${text}: ${name.toLowerCase()}${network} (o papel sai do texto em volta: "Mais info:", "DJ", "aula"…)`
    } else if (chip.dataset.kind === 'person') {
      // Pessoa citada pelo nome: o papel (DJ, professor) vem na tag.
      const name = ROLE_LABEL[tag as Role] ?? 'Pessoa'
      if (label) label.textContent = name
      const known = personByName(splitNamed(text).name)
      chip.title = known
        ? known.named
          ? `${text}: ${name.toLowerCase()}, citado pelo nome; no diretório como ${known.name}, sem rede`
          : `${text}: ${name.toLowerCase()}, citado pelo nome; é @${known.handle} no diretório (clique para trocar pelo @)`
        : `${text}: ${name.toLowerCase()}, citado pelo nome (sem @, fora do diretório)`
    } else if (chip.dataset.kind === 'price') {
      pricesSeen += 1
      chip.toggleAttribute('data-muted', pricesSeen > 1)
      chip.title = pricesSeen > 1 ? `${text}: o app usa só o primeiro preço da descrição` : `Preço lido pelo app: ${text}`
    } else if (chip.dataset.kind === 'venue') {
      chip.toggleAttribute('data-muted', hasLocation)
      chip.title = hasLocation
        ? `${text}: o campo Local está preenchido, e o app usa ele`
        : `Local lido pelo app (o campo Local está vazio): ${text}`
    }
  }
}

/** Tira o chip do texto (e o espaço que sobraria). */
function detachChip(chip: HTMLElement) {
  const prev = chip.previousSibling
  const next = chip.nextSibling
  chip.remove()
  if (next instanceof Text && next.data.startsWith(ANCHOR)) next.deleteData(0, 1)
  if (next instanceof Text && (!(prev instanceof Text) || /\s$/.test(prev.data) || prev.data === '') && /^[ \u00a0]/.test(next.data))
    next.deleteData(0, 1)
}

/** Tira todos os chips do estilo (e o espaço que sobraria). */
export function removeChips(root: HTMLElement, tag: string) {
  for (const chip of root.querySelectorAll<HTMLElement>(`[${CHIP_ATTR}]`)) {
    if (chip.dataset.kind === 'style' && sameTag(chip.dataset.tag ?? '', tag)) detachChip(chip)
  }
  root.normalize()
  anchorChips(root)
}

/**
 * Troca o chip pelo texto editado (que volta a virar chip no próximo chipifyDescription, se ainda for
 * estilo, @, preço ou local). Texto vazio tira o chip.
 */
export function replaceChip(root: HTMLElement, chip: HTMLElement, text: string): Range {
  const end = document.createRange()
  if (!text) {
    end.setStartBefore(chip)
    detachChip(chip)
    root.normalize()
    anchorChips(root)
    return end
  }
  const node = document.createTextNode(text)
  chip.replaceWith(node)
  // O normalize junta o texto com os vizinhos no primeiro nó da sequência: o fim do texto fica nele,
  // depois de tudo o que vinha antes.
  // (Nós vazios saem no normalize: não podem ser o primeiro.)
  let first: Text = node
  let offset = text.length
  for (let previous = node.previousSibling; previous instanceof Text; previous = previous.previousSibling) {
    if (previous.length === 0) continue
    first = previous
    offset += previous.length
  }
  root.normalize()
  anchorChips(root)
  end.setStart(first, offset)
  end.collapse(true)
  return end
}

/**
 * Desvincula o local: tira o 📍 da linha do chip (é ele que faz o trecho ser lido como local, aqui e no
 * app) e deixa o texto como estava, sem chip. Devolve o ponto logo depois do texto (onde fica o cursor).
 */
export function unlinkVenue(root: HTMLElement, chip: HTMLElement): Range {
  for (let node = chip.previousSibling; node; node = node.previousSibling) {
    if (!(node instanceof Text)) continue
    const pin = node.data.lastIndexOf('📍')
    const lineStart = node.data.lastIndexOf('\n')
    if (pin > lineStart) {
      // O espaço logo depois do alfinete sai junto ("📍 Clube" → "Clube").
      node.deleteData(pin, '📍'.length + (node.data.charAt(pin + '📍'.length) === ' ' ? 1 : 0))
      break
    }
    if (lineStart >= 0) break
  }
  return replaceChip(root, chip, chip.dataset.text ?? '')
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

const FORMAT_CLASS: Record<InlineFormat, string> = {
  bold: 'font-bold',
  italic: 'italic',
  strike: 'line-through',
  mono: 'font-mono text-[0.92em]',
  code: 'font-mono text-[0.92em] rounded bg-muted px-0.5',
}
const MARKER_CLASS = 'text-muted-foreground/60'

/** Pedaços do texto do editor em ordem: textos fora dos chips, os chips (pelo texto deles) e as quebras <br>. */
function units(root: HTMLElement): { node: Node; length: number; text: string }[] {
  const out: { node: Node; length: number; text: string }[] = []
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT, {
    acceptNode: (node) =>
      node.parentElement?.closest(`[${CHIP_ATTR}]`) && !isChip(node)
        ? NodeFilter.FILTER_REJECT
        : node.nodeType === Node.TEXT_NODE || isChip(node) || node.nodeName === 'BR'
          ? NodeFilter.FILTER_ACCEPT
          : NodeFilter.FILTER_SKIP,
  })
  while (walker.nextNode()) {
    const node = walker.currentNode
    const text = node.nodeType === Node.TEXT_NODE ? (node as Text).data : isChip(node) ? (node.dataset.text ?? '') : '\n'
    out.push({ node, length: text.length, text })
  }
  return out
}

/** Posição do ponto (node, offset) contada em caracteres do texto do editor. */
function textOffset(root: HTMLElement, node: Node, offset: number): number {
  const point = document.createRange()
  point.setStart(node, offset)
  let total = 0
  for (const unit of units(root)) {
    if (unit.node.nodeType === Node.TEXT_NODE) {
      if (point.comparePoint(unit.node, unit.length) <= 0) total += unit.length
      else return point.startContainer === unit.node ? total + point.startOffset : total
    } else {
      const parent = unit.node.parentNode!
      if (point.comparePoint(parent, [...parent.childNodes].indexOf(unit.node as ChildNode) + 1) <= 0) total += unit.length
      else return total
    }
  }
  return total
}

/** Ponto do DOM na posição `offset` do texto (o fim do texto se passar). */
function pointAt(root: HTMLElement, offset: number): { node: Node; offset: number } {
  let total = 0
  for (const unit of units(root)) {
    if (unit.node.nodeType === Node.TEXT_NODE && offset <= total + unit.length) return { node: unit.node, offset: offset - total }
    total += unit.length
    if (unit.node.nodeType !== Node.TEXT_NODE && offset <= total) {
      const parent = unit.node.parentNode!
      return { node: parent, offset: [...parent.childNodes].indexOf(unit.node as ChildNode) + 1 }
    }
  }
  return { node: root, offset: root.childNodes.length }
}

/**
 * Mostra no editor a formatação do WhatsApp (como no app dele): o trecho em negrito, itálico, riscado ou
 * monoespaçado, com as marcas visíveis e apagadas. Só aparência: o texto (e o que é salvo) continua igual. Mexe no
 * DOM só quando a formatação muda, e devolve o cursor (ou a seleção) para o mesmo lugar do texto.
 */
export function formatDescription(root: HTMLElement) {
  const pieces = units(root)
  const text = pieces.map((piece) => piece.text).join('')
  const classes: string[] = Array.from({ length: text.length }, () => '')
  for (const { format, start, end, marker } of formatRanges(text))
    for (let i = start; i < end; i++) {
      const own = i < start + marker || i >= end - marker ? `${FORMAT_CLASS[format]} ${MARKER_CLASS}` : FORMAT_CLASS[format]
      classes[i] = classes[i] ? `${classes[i]} ${own}` : own
    }
  // Como está hoje: a classe do trecho formatado de cada letra (dos textos; os chips ficam como estão).
  let position = 0
  let same = true
  for (const piece of pieces) {
    if (piece.node.nodeType === Node.TEXT_NODE) {
      const current = (piece.node.parentNode as HTMLElement).closest?.(`[${FORMAT_ATTR}]`)?.className ?? ''
      for (let i = 0; i < piece.length && same; i++) same = classes[position + i] === current
    }
    position += piece.length
    if (!same) break
  }
  if (same) return

  const selection = document.getSelection()
  const focused = selection?.rangeCount && root.contains(selection.anchorNode)
  const saved = focused
    ? [textOffset(root, selection.anchorNode!, selection.anchorOffset), textOffset(root, selection.focusNode!, selection.focusOffset)]
    : null

  // Desfaz os trechos de antes (os filhos sobem, chips inclusive) e refaz pelos novos.
  for (const span of root.querySelectorAll(`[${FORMAT_ATTR}]`)) span.replaceWith(...span.childNodes)
  root.normalize()
  position = 0
  for (const piece of units(root)) {
    const start = position
    position += piece.length
    if (piece.node.nodeType !== Node.TEXT_NODE) continue
    const node = piece.node as Text
    const runs: { className: string; text: string }[] = []
    for (let i = 0; i < node.length; i++) {
      const className = classes[start + i]
      const last = runs.at(-1)
      if (last && last.className === className) last.text += node.data[i]
      else runs.push({ className, text: node.data[i] })
    }
    if (runs.every((run) => !run.className)) continue
    node.replaceWith(
      ...runs.map((run) => {
        if (!run.className) return document.createTextNode(run.text)
        const span = document.createElement('span')
        span.setAttribute(FORMAT_ATTR, '')
        span.className = run.className
        span.textContent = run.text
        return span
      }),
    )
  }

  if (saved && selection) {
    const [anchor, focus] = saved.map((offset) => pointAt(root, offset))
    selection.setBaseAndExtent(anchor.node, anchor.offset, focus.node, focus.offset)
  }
}

/**
 * Começo da linha onde fica o ponto (node, offset) do editor: logo depois do último "\n" (ou <br>) antes dele, ou
 * o começo do campo. Os chips não têm quebra de linha.
 */
export function lineStart(root: HTMLElement, node: Node, offset: number): { node: Node; offset: number } {
  const end = textOffset(root, node, offset)
  const text = units(root)
    .map((unit) => unit.text)
    .join('')
  // Com end 0, lastIndexOf(…, -1) ainda olharia o 1º caractere.
  return pointAt(root, end > 0 ? text.lastIndexOf('\n', end - 1) + 1 : 0)
}

/** Onde está o cursor (o fim da seleção), em caracteres do texto do editor; null fora dele. */
export function caretOffset(root: HTMLElement): number | null {
  const selection = document.getSelection()
  if (!selection?.rangeCount || !root.contains(selection.focusNode)) return null
  return textOffset(root, selection.focusNode!, selection.focusOffset)
}

/** Põe o cursor na posição `offset` do texto do editor. */
export function placeCaret(root: HTMLElement, offset: number) {
  const point = pointAt(root, offset)
  document.getSelection()?.collapse(point.node, point.offset)
}

/** Caractere logo antes do cursor (sem as âncoras dos chips); '' no começo do texto ou fora do editor. */
export function charBeforeCaret(root: HTMLElement): string {
  const offset = caretOffset(root)
  if (offset === null) return ''
  return units(root)
    .map((unit) => unit.text)
    .join('')
    .slice(0, offset)
    .replaceAll(ANCHOR, '')
    .slice(-1)
}

/** Nó de texto logo antes do chip (dentro de um trecho formatado, o último texto dele); null se não houver. */
function textBefore(chip: HTMLElement): Text | null {
  let previous = chip.previousSibling
  while (previous instanceof HTMLElement && previous.hasAttribute(FORMAT_ATTR)) previous = previous.lastChild
  return previous instanceof Text ? previous : null
}

// Nome que rotula o @ ("DJ Ray (" antes do chip e ")" depois: o formato "Nome (@perfil)").
const LABEL = /([\p{Lu}\p{N}][\p{L}\p{N}'’.&-]*(?:[ \t]+[\p{Lu}\p{N}][\p{L}\p{N}'’.&-]*)*)[ \t]*\([ \t]*$/u
const CLOSE = /^[\u200B \t]*\)/

/**
 * Rótulo do chip de @perfil ("Nome (" antes e ")" depois): o nó de texto de antes, onde o nome começa (o prefixo
 * do papel, "DJ " ou "Aula com ", fica fora) e o nó do ")". undefined se o @ não está nesse formato.
 */
function labelOf(chip: HTMLElement): { node: Text; cut: number; close: Text } | undefined {
  const node = textBefore(chip)
  const close = chip.nextSibling
  if (!node || !(close instanceof Text) || !CLOSE.test(close.data)) return undefined
  const match = node.data.match(LABEL)
  if (!match) return undefined
  const { lead, prefix } = splitNamed(match[1])
  return { node, cut: node.length - match[0].length + lead.length + prefix.text.length, close }
}

/** Texto logo antes do chip, sem o rótulo "Nome (" (o prefixo do papel fica nele). */
function textBeforeLabel(chip: HTMLElement): string {
  const label = labelOf(chip)
  return label ? label.node.data.slice(0, label.cut) : (textBefore(chip)?.data ?? '')
}

/** Prefixo do papel escrito logo antes do chip de @perfil ("DJ @x" e "DJ Ray (@x)" → DJ). */
export const prefixBefore = (chip: HTMLElement): PersonPrefix => prefixAtEnd(textBeforeLabel(chip)).prefix

/** Tira o rótulo "Nome (…)" em volta do chip (a pessoa trocada traz o nome dela de novo). */
export function unlabelChip(chip: HTMLElement) {
  const label = labelOf(chip)
  if (!label) return
  label.node.deleteData(label.cut, label.node.length - label.cut)
  label.close.deleteData(0, label.close.data.match(CLOSE)?.[0].length ?? 0)
}

/** Troca o prefixo antes do chip (tira o que houver e põe o novo; "Sem prefixo" só tira). Chame sem o rótulo. */
export function setPrefixBefore(chip: HTMLElement, prefix: PersonPrefix) {
  const node = textBefore(chip)
  const { length } = prefixAtEnd(node?.data ?? '')
  if (node && length) node.deleteData(node.length - length, length)
  if (!prefix.text) return
  const glued = node && /[^\s\u200B]$/.test(node.data)
  chip.before(`${glued ? ' ' : ''}${prefix.text}`)
}
