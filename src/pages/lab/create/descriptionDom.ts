import { genreColorClasses, OTHER_COLOR_CLASSES } from '../../../components/ui/genreColors'
import { extractPromoters, type Role } from '../../../domain/promoters'
import { ROLE_LABEL } from '../people/roleLabels'
import { readableInText } from './descriptionStyles'
import { descriptionTokens, type Token, type TokenKind } from './descriptionTokens'
import { directoryRole, socialOf } from './mentions'
import { socialIcon } from '../../../components/ui/socialIcons'
import { sameTag, tagGenres } from './styleTags'

// A descrição como "div editável" (DescriptionEditor): texto com o que o app identifica em chips
// (estilos, preço, @perfis, local; ver descriptionTokens). O DOM é a fonte durante a edição; o rascunho
// guarda só o texto (o chip vira o trecho como foi escrito).

/** Espaço de largura zero depois de um chip no fim de uma linha: sem ele o cursor não para depois do chip. */
const ANCHOR = '​'

export const CHIP_ATTR = 'data-style-chip'

// data-warn: o app não o lê na descrição (conjunto ou sigla sem tag no título), com ⚠.
// data-muted: o app não usa este (2º preço, local com o campo Local preenchido), apagado.
const CHIP_CLASS =
  'data-[muted]:opacity-50 data-[warn]:after:ml-1 data-[warn]:after:content-["⚠"] mx-px inline-flex cursor-grab touch-none items-center rounded-lg px-1.5 align-baseline text-[0.85em] leading-6 font-bold max-w-full select-none shadow-[inset_0_-2px_0_rgb(0_0_0/0.22)]'

/** Cor e rótulo de cada tipo de chip (o estilo usa a cor do estilo e não tem rótulo). */
const KIND: Record<Exclude<TokenKind, 'style'>, { className: string; label: string }> = {
  price: { className: 'bg-surface-muted text-fg ring-1 ring-border whitespace-nowrap', label: 'Preço' },
  profile: { className: 'bg-brand/15 text-brand whitespace-nowrap', label: 'Perfil' },
  person: { className: 'bg-brand/15 text-brand whitespace-nowrap', label: 'Pessoa' },
  // O local é longo (nome, rua, código postal): quebra a linha em vez de alargar o campo.
  venue: { className: 'bg-surface-muted text-fg ring-1 ring-border', label: 'Local' },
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
    const social = kind === 'profile' ? socialOf(tag) : undefined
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
    if (!next || next.nodeType !== Node.TEXT_NODE || (next as Text).data === '') chip.after(document.createTextNode(ANCHOR))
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
    const matches = descriptionTokens(node.data, caretHere)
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
  if (after instanceof Text && WORD_CHAR.test(after.data.replaceAll(ANCHOR, '').charAt(0))) after.insertData(0, ' ')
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
      chip.title = `${text}: ${name.toLowerCase()}, citado pelo nome (sem @)`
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
