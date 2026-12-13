import { ALIAS, GENRES, type Genre } from './genres'

const byLengthDesc = (a: string, b: string) => b.length - a.length

const escapeRegExp = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

/** Casa o termo inteiro: sem letra ou número colado antes ou depois. */
const wholeTerm = (term: string) => new RegExp(`(?<![\\p{L}\\p{N}])${escapeRegExp(term)}(?![\\p{L}\\p{N}])`, 'gu')

// Do mais longo para o mais curto: AFRO-LATINAS antes de AFRO, SBKZ antes de SBK,
// WEST COAST SWING antes de SWING.
const ALIAS_RULES = Object.keys(ALIAS)
  .sort(byLengthDesc)
  .map((key) => ({ pattern: wholeTerm(key), replacement: ` ${ALIAS[key]} ` }))

const GENRE_RULES = [...GENRES].sort(byLengthDesc).map((genre) => ({ genre, pattern: wholeTerm(genre.toUpperCase()) }))

/**
 * Tag do evento (1º trecho do summary) → gêneros de GENRES, na ordem de GENRES.
 * West Coast Swing e Swing são gêneros diferentes: um nunca implica o outro.
 */
export function parseGenres(tag: string): Genre[] {
  let text = tag.normalize('NFC').toUpperCase().trim()

  for (const { pattern, replacement } of ALIAS_RULES) {
    text = text.replace(pattern, replacement)
  }

  const found = new Set<Genre>()
  for (const { genre, pattern } of GENRE_RULES) {
    if (text.match(pattern)) {
      found.add(genre)
      text = text.replace(pattern, ' ')
    }
  }

  return GENRES.filter((genre) => found.has(genre))
}

/** "Africanas", "Africana" ou "African" (inglês): alias de Afro que vale em texto corrido. */
const AFRICANAS = /(?<![\p{L}\p{N}])AFRICAN(?:AS?)?(?![\p{L}\p{N}])/u

/** Gêneros que não são procurados em texto corrido (genéricos demais). */
const NOT_IN_TEXT = new Set<Genre>(['Latinas', 'Afro', 'BR', 'American', 'Salão', 'Tradicionais']) // "músicas latinas", "afro house", "BR-116", "American bar", "Salão Lua", "doces tradicionais"

/**
 * Gêneros citados pelo nome num texto livre (título, descrição). Sem aliases: siglas como "SBK"
 * ou "AFRO" em texto corrido dariam falsos positivos ("afro house").
 * Mesma regra de nome inteiro e do mais longo para o mais curto (West Coast Swing ≠ Swing).
 */
export function genresInText(text: string): Genre[] {
  // Outras grafias: "UrbanKiz" → "URBAN KIZ", "Cuban Salsa" → "SALSA CUBANA".
  let upper = text
    .normalize('NFC')
    // Links não contam: o slug de um link ("…/baile-folk-com-folky-balboa/") não é o estilo do evento.
    .replace(/(?:https?:\/\/|www\.)\S+/giu, ' ')
    .toUpperCase()
    .replace(/(?<![\p{L}\p{N}])URBANKIZ(?![\p{L}\p{N}])/gu, 'URBAN KIZ')
    .replace(/(?<![\p{L}\p{N}])CUBAN\s+SALSA(?![\p{L}\p{N}])/gu, 'SALSA CUBANA')
  const found = new Set<Genre>()
  // "Africanas"/"African" (alias de Afro) é específico, ao contrário de "afro" ("afro house"): conta no texto.
  if (AFRICANAS.test(upper)) found.add('Afro')
  for (const { genre, pattern } of GENRE_RULES) {
    if (upper.match(pattern)) {
      if (!NOT_IN_TEXT.has(genre)) found.add(genre)
      upper = upper.replace(pattern, ' ')
    }
  }
  return GENRES.filter((genre) => found.has(genre))
}

/** Um estilo citado num texto livre: onde está e qual é. */
export type GenreSpan = { start: number; end: number; genre: Genre }

// Os estilos procurados em texto corrido (os de genresInText), do mais longo para o mais curto, com as
// outras grafias: "UrbanKiz" e "Cuban Salsa".
const SPAN_TERMS: { genre: Genre; term: string }[] = [
  ...GENRES.filter((genre) => !NOT_IN_TEXT.has(genre)).map((genre) => ({ genre, term: genre })),
  { genre: 'Urban Kiz' as Genre, term: 'UrbanKiz' },
  { genre: 'Salsa Cubana' as Genre, term: 'Cuban Salsa' },
  ...['Africanas', 'Africana', 'African'].map((term) => ({ genre: 'Afro' as Genre, term })),
].sort((a, b) => byLengthDesc(a.term, b.term))
const SPAN_PATTERN = new RegExp(
  `(?<![\\p{L}\\p{N}])(?:${SPAN_TERMS.map(({ term }) => escapeRegExp(term).replace(/ /g, '\\s+')).join('|')})(?![\\p{L}\\p{N}])`,
  'giu',
)
const SPAN_GENRE = new Map(SPAN_TERMS.map(({ genre, term }) => [term.toUpperCase(), genre]))

/**
 * Onde estão, num texto livre, os estilos que genresInText reconhece (mesmas regras: nome inteiro, o
 * mais longo primeiro, sem os conjuntos genéricos). Links e @perfis não contam ("@salsa_lx").
 */
export function genreSpansInText(text: string): GenreSpan[] {
  const spans: GenreSpan[] = []
  for (const match of text.normalize('NFC').matchAll(SPAN_PATTERN)) {
    const genre = SPAN_GENRE.get(match[0].replace(/\s+/g, ' ').toUpperCase())
    const word = text.slice(Math.max(text.lastIndexOf(' ', match.index - 1), text.lastIndexOf('\n', match.index - 1)) + 1, match.index + 1)
    if (genre && !/^(?:https?:\/\/|www\.|@)/i.test(word)) spans.push({ start: match.index, end: match.index + match[0].length, genre })
  }
  return spans
}

/** Sem acento e em maiúsculas: "Forrozeira" e "Forró" comparam como FORROZEIRA e FORRO. */
const plain = (text: string) => text.normalize('NFD').replace(/\p{M}/gu, '').toUpperCase()

/**
 * Estilos de uma palavra só que podem aparecer colados no começo de outra palavra no título. Os
 * conjuntos (Latinas, Afro…) ficam de fora pelo mesmo motivo de NOT_IN_TEXT, e os de várias palavras
 * (West Coast Swing, Salsa Cubana, Urban Kiz) não fazem sentido colados.
 */
const PREFIX_GENRES = GENRES.filter((genre) => !genre.includes(' ') && !NOT_IN_TEXT.has(genre))
  .sort(byLengthDesc)
  .map((genre) => ({ genre, prefix: plain(genre) }))

/**
 * Estilos no começo de uma palavra mais longa do título, como nome de festa ou de grupo: "Salsaviva"
 * → Salsa, "Milonga TangoLX" → Tango, "Forrozeira" → Forró, "Bachatazo" → Bachata. Só no título: na
 * descrição, links e @perfis dariam falsos positivos. A palavra igual ao estilo fica com genresInText.
 */
export function genresInTitleWords(title: string): Genre[] {
  const found = new Set<Genre>()
  for (const word of plain(title).match(/[\p{L}\p{N}]+/gu) ?? []) {
    const match = PREFIX_GENRES.find(({ prefix }) => word.length > prefix.length && word.startsWith(prefix))
    if (match) found.add(match.genre)
  }
  return GENRES.filter((genre) => found.has(genre))
}
