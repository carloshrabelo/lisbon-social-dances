import { createSearch } from '../../../lib/search'
import { ALIAS, GENRE_EMOJI, GENRE_GROUPS, GENRE_INCLUDES, GENRES, type Genre } from '../../../domain/genres'
import { parseGenres } from '../../../domain/parseGenres'

// Estilos do formulário de criação (/new). Os estilos ficam como chips na descrição; daqui
// saem as sugestões do campo "Estilos" (por grupo), a regra de inclusão (com Latinas, Salsa já está
// incluída) e a tag do título: com um estilo só, ele; com vários que formam uma combinação conhecida
// (Salsa + Bachata + Kizomba), a sigla dela (SBK); senão, sem tag ("Nome • Preço").

/**
 * Siglas e nomes que o app reconhece além dos estilos (aliases de src/domain/genres.ts), com a grafia de exibição.
 * Outros nomes do mesmo estilo (Cuban Salsa, Kiz4all, Samba de Gafieira) não entram: viram o estilo (ver
 * descriptionStyles).
 */
const ALIAS_SUGGESTIONS = ['SBK', 'SBKZ', 'Afro-Latinas', 'WCS', 'Lindy Hop', 'Shag', 'Bal Folk']

/** Tudo o que pode ser escolhido: os estilos e as siglas (só as que o parseGenres reconhece). */
export const TAG_SUGGESTIONS: readonly string[] = [...GENRES, ...ALIAS_SUGGESTIONS.filter((tag) => tag.toUpperCase() in ALIAS)]

const fold = (text: string) =>
  text
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[\s ]+/g, ' ')
    .trim()

/** Mesma tag, sem diferenciar maiúsculas, acentos e espaços. */
export const sameTag = (a: string, b: string) => fold(a) === fold(b)

/** A grafia da sugestão ("forro" → "Forró", "sbk" → "SBK"); undefined se não for uma. */
export const canonicalTag = (text: string): string | undefined => TAG_SUGGESTIONS.find((tag) => sameTag(tag, text))

/** Estilos que o app lê na tag. */
export const tagGenres = (tag: string): Genre[] => parseGenres(tag)

// --- Grupos ---

export type TagGroup = { label: string; emoji?: string; tags: string[] }

const sameSet = (a: Iterable<Genre>, b: Iterable<Genre>) => {
  const left = new Set(a)
  const right = new Set(b)
  return left.size === right.size && [...left].every((genre) => right.has(genre))
}

const GROUPED = GENRE_GROUPS.map(({ umbrella, genres }) => ({ umbrella, all: new Set<Genre>([umbrella, ...genres]), genres }))
const UNGROUPED = GENRES.filter((genre) => !GROUPED.some(({ all }) => all.has(genre)))
const ALIASES = TAG_SUGGESTIONS.filter((tag) => !(GENRES as readonly string[]).includes(tag))
const inGroup = (tag: string, all: ReadonlySet<Genre> | readonly Genre[]) =>
  tagGenres(tag).every((genre) => (all instanceof Set ? all.has(genre) : (all as readonly Genre[]).includes(genre)))

/**
 * Sugestões por grupo, como na tela de filtros: Latinas, Afro, BR, American e Salão (o conjunto e os
 * estilos dele, com as siglas que ficam dentro do grupo: WCS em American), "Outros estilos" e
 * "Combinações" (siglas de mais de um grupo: SBK, Afro-Latinas).
 */
export const TAG_GROUPS: TagGroup[] = [
  ...GROUPED.map(({ umbrella, all, genres }) => ({
    label: umbrella,
    emoji: GENRE_EMOJI[umbrella],
    tags: [umbrella, ...genres, ...ALIASES.filter((tag) => inGroup(tag, all))],
  })),
  { label: 'Outros estilos', tags: [...UNGROUPED, ...ALIASES.filter((tag) => inGroup(tag, UNGROUPED))] },
  {
    label: 'Combinações',
    tags: ALIASES.filter((tag) => !GROUPED.some(({ all }) => inGroup(tag, all)) && !inGroup(tag, UNGROUPED)),
  },
]

// Busca dos estilos (src/lib/search): pelo nome, com erro de digitação ("bachta" → Bachata) e começo de
// palavra ("cub" → Salsa Cubana).
const ALL_TAGS = [...new Set(TAG_GROUPS.flatMap((group) => group.tags))]
const searchTags = createSearch(ALL_TAGS, { fields: { tag: (tag) => tag }, primary: (tag) => tag })

/** Sugestões por grupo para o texto digitado: em cada grupo, as que combinam, da mais parecida para a menos. */
export function matchingGroups(query: string): TagGroup[] {
  if (!query.trim()) return TAG_GROUPS
  const rank = new Map(searchTags(query).map((tag, index) => [tag, index]))
  return TAG_GROUPS.map((group) => ({
    ...group,
    tags: group.tags.filter((tag) => rank.has(tag)).sort((a, b) => (rank.get(a) ?? 0) - (rank.get(b) ?? 0)),
  })).filter((group) => group.tags.length > 0)
}

// --- Inclusão ---

const MEMBERS = new Map<Genre, readonly Genre[]>(GENRE_GROUPS.map(({ umbrella, genres }) => [umbrella, genres]))

/** Estilos que a tag cobre: os dela e, de um conjunto, os do grupo (Latinas → Salsa, Salsa Cubana, Bachata, Merengue). */
const covered = (tag: string) => new Set(tagGenres(tag).flatMap((genre) => [genre, ...(MEMBERS.get(genre) ?? [])]))

/**
 * Outra tag da lista que já inclui esta, se houver: Salsa com Latinas (ou com SBK). Entre duas que se
 * cobrem uma à outra (Kizomba e Kiz), a de depois é a incluída.
 */
export function includedIn(tag: string, tags: readonly string[]): string | undefined {
  const genres = tagGenres(tag)
  if (genres.length === 0) return undefined
  const index = tags.findIndex((other) => sameTag(other, tag))
  return tags.find((other, otherIndex) => {
    if (sameTag(other, tag) || !inGroup(tag, covered(other))) return false
    const mutual = inGroup(other, covered(tag))
    return !mutual || index < 0 || otherIndex < index
  })
}

/** As tags que contam: sem repetição e sem as incluídas em outra. */
export function effectiveTags(tags: readonly string[]): string[] {
  const unique = tags.filter((tag, index) => tags.findIndex((other) => sameTag(other, tag)) === index)
  return unique.filter((tag) => !includedIn(tag, unique))
}

/** Combinação → estilos dela. Grupo completo vira o conjunto, como no filtro (Salsa + Bachata + Merengue → Latinas). */
const COMBINATIONS: [tag: string, genres: readonly Genre[]][] = [
  ...ALIASES.filter((tag) => tagGenres(tag).length > 1).map((tag): [string, Genre[]] => [tag, tagGenres(tag)]),
  ...(Object.entries(GENRE_INCLUDES) as [Genre, readonly Genre[]][]),
]

/**
 * Tag do título: um estilo só → ele; vários que formam uma combinação conhecida → a sigla (Salsa +
 * Bachata + Kizomba → SBK; Salsa + Bachata + Merengue → Latinas); senão, nenhuma ("Nome • Preço").
 */
export function titleTag(tags: readonly string[]): string | undefined {
  const effective = effectiveTags(tags)
  if (effective.length <= 1) return effective[0]
  const genres = effective.flatMap(tagGenres)
  return COMBINATIONS.find(([, members]) => sameSet(members, genres))?.[0]
}
