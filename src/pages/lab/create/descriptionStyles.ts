import { genresInText } from '../../../domain/parseGenres'
import { canonicalTag, TAG_SUGGESTIONS } from './styleTags'

// Estilos na descrição do formulário de criação (/new): onde eles estão no texto, para
// virarem chips. O texto continua o mesmo: o chip é só a forma de mostrar a palavra.
// - Estilos que o app lê em texto corrido (genresInText: Salsa, Kizomba…): com qualquer caixa ("salsa").
// - Conjuntos e siglas (Latinas, SBK, WCS…), que o app não procura em texto corrido: só escritos como na
//   sugestão ou em maiúsculas, para "músicas latinas" não virar chip.

export type StyleMatch = { start: number; end: number; text: string; tag: string }

/** Grafias procuradas, da mais longa para a mais curta ("Salsa Cubana" antes de "Salsa"). */
const CANDIDATES = [...TAG_SUGGESTIONS, 'UrbanKiz', 'Africanas', 'Africana', 'African', 'Cuban Salsa', 'Kiz4all', 'Samba de Gafieira'].sort(
  (a, b) => b.length - a.length,
)

const escapeRegExp = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
const PATTERN = new RegExp(
  `(?<![\\p{L}\\p{N}])(?:${CANDIDATES.map((name) => escapeRegExp(name).replace(/ /g, '[ \\u00a0]+')).join('|')})(?![\\p{L}\\p{N}])`,
  'giu',
)

const fold = (text: string) =>
  text
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[\s ]+/g, ' ')

/** O app lê este estilo em texto corrido (na descrição). */
export const readableInText = (text: string) => genresInText(text).length > 0

/** Palavra (sem espaços) em volta da posição: link e @ não viram chip ("@salsa_lx", ".../bachata/"). */
function inLinkOrHandle(text: string, start: number): boolean {
  const tokenStart = Math.max(text.lastIndexOf(' ', start - 1), text.lastIndexOf('\n', start - 1)) + 1
  return /^(?:https?:\/\/|www\.|@)/i.test(text.slice(tokenStart, start + 1))
}

/** Outras grafias que viram uma tag: "UrbanKiz" → Urban Kiz; "Africanas", "African" → Afro; "Cuban Salsa" → Salsa Cubana; "Kiz4all" → Kizomba;
 * "Samba de Gafieira" → Samba (aliases). */
const TEXT_ALIASES: Record<string, string> = {
  urbankiz: 'Urban Kiz',
  africanas: 'Afro',
  africana: 'Afro',
  african: 'Afro',
  'cuban salsa': 'Salsa Cubana',
  kiz4all: 'Kizomba',
  'samba de gafieira': 'Samba',
}

function tagOf(text: string): string | undefined {
  const normalized = text.replace(/[\s ]+/g, ' ')
  // Outro nome do mesmo estilo: é específico ("Kiz4all"), vira o chip do estilo.
  const alias = TEXT_ALIASES[fold(normalized)]
  if (alias) return alias
  const tag = canonicalTag(normalized)
  if (!tag) return undefined
  if (readableInText(normalized)) return tag
  return normalized === tag || normalized === tag.toUpperCase() ? tag : undefined
}

/** Estilos citados no texto, sem sobreposição, com a tag de cada um ("salsa" → Salsa). */
export function styleMatches(text: string): StyleMatch[] {
  const matches: StyleMatch[] = []
  for (const match of text.matchAll(PATTERN)) {
    const start = match.index
    const tag = tagOf(match[0])
    if (!tag || inLinkOrHandle(text, start)) continue
    matches.push({ start, end: start + match[0].length, text: match[0], tag })
  }
  return matches
}

/**
 * Ainda sendo digitado (não vira chip agora): o cursor está dentro ou no fim do estilo ("Salsa|": pode
 * virar "Salsas") ou o que vem depois dele até o cursor pode continuar num estilo mais longo
 * ("Salsa |", "Salsa Cub|" → "Salsa Cubana").
 */
export function isPending(text: string, match: StyleMatch, caret: number | null): boolean {
  if (caret === null || caret < match.start) return false
  if (caret <= match.end) return true
  const typed = fold(match.text + text.slice(match.end, caret))
  return CANDIDATES.some((name) => {
    const candidate = fold(name)
    return candidate.length > typed.length && candidate.startsWith(typed)
  })
}
