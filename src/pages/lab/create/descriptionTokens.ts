import venues from '../../../content/venues.json'
import { priceFromDescription } from '../../../domain/price/descriptionPrice'
import { namedPeople } from '../../../domain/promoters'
import { locationFromDescription } from '../../../domain/venueFromDescription'
import { isPending, styleMatches } from './descriptionStyles'

// Partes da descrição que o app identifica e que viram chips no editor (/new), como os estilos:
// - style: estilo de dança (ver descriptionStyles);
// - price: o preço que o app lê na descrição (descriptionPrice: tabela "12€ | 10€", valor com bebida,
//   entrada grátis);
// - profile: @perfil (o papel, promotor/DJ/professor/local, sai de extractPromoters, no editor);
// - person: pessoa citada só pelo nome, sem @ (DJ, professor: namedPeople); a tag é o papel;
// - venue: o local na linha do 📍 (venueFromDescription), usado quando o campo Local está vazio.
// O texto continua o mesmo: o chip é só a forma de mostrar o trecho.

export type TokenKind = 'style' | 'price' | 'profile' | 'person' | 'venue'

export type Token = {
  start: number
  end: number
  text: string
  kind: TokenKind
  /** Estilo: a grafia da sugestão ("salsa" → Salsa); perfil: o @ em minúsculas. */
  tag: string
}

const VENUES: Record<string, { name: string }> = venues

// Mesmo @perfil de src/domain/promoters.ts (sem "." no fim; não pega e-mail nem link).
const HANDLE = /(?<![\p{L}\p{N}_.@/])@([a-z0-9_](?:[a-z0-9_.]{0,28}[a-z0-9_])?)/giu

// Valor em euros, como em descriptionPrice.ts.
const EURO = /(\d+(?:[.,]\d{1,2})?)\s*€|€\s*(\d+(?:[.,]\d{1,2})?)/gu
const DRINK = /\b(?:gets you|includes?|including|inclui|com|with)\b.*\b(?:beer|drinks?|bebidas?|cervejas?)\b/iu
const FREE =
  /\b(?:(?:entrada|entry|entrance)\s*:?\s*(?:gr[aá]tis|gratuit[ao]|livre|free)|free\s+(?:entry|entrance|admission|to\s+attend|community)|(?:price|pre[cç]o)\s*:?\s*(?:gr[aá]tis|gratuit[ao]|free))\b/iu

/**
 * O que qualifica o último valor ("12€ na porta", "9€ (porta)", "10€ sócios"): até 4 palavras antes de
 * um ponto, "!", "?", ";" ou outra coluna. Devolve quantos caracteres entram no chip (0 se não há).
 */
function priceQualifier(rest: string): number {
  const tail = rest.match(/^[^.!?;|]*/)![0].trimEnd()
  const words = tail.match(/[\p{L}\p{N}]+/gu) ?? []
  return words.length > 0 && words.length <= 4 ? tail.length : 0
}

/** Trecho do preço na linha que o app lê: dos valores (tabela) com o que qualifica o último, do valor até a bebida, ou a frase de gratuito. */
function priceSpan(line: string): [number, number] | undefined {
  if (!priceFromDescription(line)) return undefined
  const amounts = [...line.matchAll(EURO)]
  const first = amounts[0]
  const last = amounts.at(-1)
  if (first && last) {
    const end = last.index + last[0].length
    const drink = amounts.length === 1 ? line.slice(end).match(DRINK) : null
    if (drink) return [first.index, end + drink.index! + drink[0].length]
    return [first.index, end + priceQualifier(line.slice(end))]
  }
  const free = line.match(FREE)
  if (free) return [free.index!, free.index! + free[0].length]
  const content = line.search(/[\p{L}\p{N}]/u)
  return content < 0 ? undefined : [content, line.trimEnd().length]
}

/** Local na linha do 📍: o texto depois do alfinete, sem pontuação nas pontas. */
function venueSpan(line: string): [number, number] | undefined {
  const pin = line.indexOf('📍')
  if (pin < 0 || !locationFromDescription(line, VENUES)) return undefined
  const after = line.slice(pin + '📍'.length)
  const lead = after.match(/^[\s:–—-]*/)![0].length
  const body = after.slice(lead).replace(/[\s.,;:!–—-]+$/, '')
  const start = pin + '📍'.length + lead
  return body ? [start, start + body.length] : undefined
}

/**
 * Partes identificadas no texto, sem sobreposição, na ordem. As de linha (local, preço) têm prioridade;
 * depois os @perfis e os estilos. `caret` (posição do cursor no texto): o que ainda está sendo digitado
 * fica de fora (o estilo, ver isPending; o @ no cursor; e a linha do 📍 ou do preço onde está o cursor).
 */
export function descriptionTokens(text: string, caret: number | null = null): Token[] {
  const tokens: Token[] = []
  let lineStart = 0
  for (const line of text.split('\n')) {
    const lineEnd = lineStart + line.length
    const typingHere = caret !== null && caret >= lineStart && caret <= lineEnd
    const venue = venueSpan(line)
    const price = venue ? undefined : priceSpan(line)
    const span = venue ?? price
    if (span && !typingHere) {
      const [start, end] = span
      tokens.push({
        start: lineStart + start,
        end: lineStart + end,
        text: line.slice(start, end),
        kind: venue ? 'venue' : 'price',
        tag: '',
      })
    }
    // Linha do 📍 ainda sendo digitada: nada nela vira chip (senão um estilo no nome do local quebraria o local).
    if (typingHere && line.includes('📍')) tokens.push({ start: lineStart, end: lineEnd, text: '', kind: 'venue', tag: 'pending' })
    lineStart = lineEnd + 1
  }

  const free = (start: number, end: number) => !tokens.some((token) => start < token.end && end > token.start)
  for (const match of text.matchAll(HANDLE)) {
    const start = match.index
    const end = start + match[0].length
    // O @ ainda sendo digitado; também "@guima." com o cursor depois do ponto (vem "rosario").
    if (caret !== null && caret >= start && (caret <= end || (caret === end + 1 && text[end] === '.'))) continue
    if (free(start, end)) tokens.push({ start, end, text: match[0], kind: 'profile', tag: match[1].toLowerCase() })
  }
  // Pessoas pelo nome antes dos estilos: "DJ Salsa King" é um DJ, não o estilo Salsa. O nome na linha onde se
  // está digitando (cursor nele ou depois dele) ainda não vira chip: "DJ Di" pode estar virando "DJ Di Love".
  for (const person of namedPeople(text)) {
    const lineEnd = text.indexOf('\n', person.end)
    if (caret !== null && caret >= person.start && caret <= (lineEnd < 0 ? text.length : lineEnd)) continue
    if (free(person.start, person.end))
      tokens.push({ start: person.start, end: person.end, text: text.slice(person.start, person.end), kind: 'person', tag: person.role })
  }
  for (const match of styleMatches(text)) {
    if (isPending(text, match, caret) || !free(match.start, match.end)) continue
    tokens.push({ ...match, kind: 'style' })
  }
  return tokens.filter((token) => token.tag !== 'pending').sort((a, b) => a.start - b.start)
}

/** Estilos citados na descrição, na ordem do texto (fora do local, do preço e dos @: "📍 Salão X" não é Salão). */
export const descriptionTags = (text: string): string[] =>
  descriptionTokens(text).flatMap((token) => (token.kind === 'style' ? [token.tag] : []))
