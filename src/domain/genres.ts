export const GENRES = [
  'Zouk',
  'Forró',
  'Salsa',
  'Salsa Cubana',
  'Bachata',
  'Merengue',
  'Latinas',
  'Kizomba',
  'Semba',
  'Urban Kiz',
  'Afro',
  'Swing',
  'Balboa',
  'Blues',
  'West Coast Swing',
  'American',
  'Tango',
  'Bolero',
  'Salão',
  'Tradicionais',
  'Samba',
  'BR',
] as const

export type Genre = (typeof GENRES)[number]

/**
 * Chave = texto da tag (maiúsculas). Valor = gêneros separados por espaço; '' = descartar o texto.
 * Os valores não podem ser divididos por espaço: "WEST COAST SWING" é um gênero só.
 */
export const ALIAS: Record<string, string> = {
  'QUEEN KIZOMBA PROJECT': '',
  'RODA DE SAMBA?': '',
  'AFRO-LATINAS': 'LATINAS AFRO',
  'AFRO-LATINOS': 'LATINAS AFRO',
  'AFRO-LATINO': 'LATINAS AFRO',
  AFRICANAS: 'AFRO',
  AFRICANA: 'AFRO',
  AFRICAN: 'AFRO', // em inglês
  URBANKIZ: 'URBAN KIZ',
  KIZ4ALL: 'KIZOMBA', // nome de festa, não estilo: conta como Kizomba
  'KIZ 4 ALL': 'KIZOMBA',
  'CUBAN SALSA': 'SALSA CUBANA',
  AFRO: 'AFRO',
  'PISTA LATINAS': 'LATINAS',
  'PISTA AFRICANA': 'AFRO',
  SBKZ: 'SALSA BACHATA KIZOMBA ZOUK',
  SBK: 'SALSA BACHATA KIZOMBA',
  WCS: 'WEST COAST SWING',
  'WEST COAS SWING': 'WEST COAST SWING', // erro de digitação no calendário
  'ZOUK✅': '',
  'SAMBA DE GAFIEIRA & VÁRIOS': 'SAMBA',
  'SAMBA DE GAFIEIRA': 'SAMBA',
  FORRO: 'FORRÓ',
  SWINGADO: '',
  SHAG: 'SWING', // nenhum evento só de Shag nos dados: conta como Swing (separar se aparecer)
  'LINDY HOP': 'SWING',
  // Danças tradicionais europeias (calendário europeias.agenda@gmail.com).
  'DANÇAS TRADICIONAIS EUROPEIAS': 'TRADICIONAIS',
  'DANÇAS TRADICIONAIS': 'TRADICIONAIS',
  'DANÇAS EUROPEIAS': 'TRADICIONAIS',
  'BALL-TRAD': 'TRADICIONAIS',
  'BAL FOLK': 'TRADICIONAIS',
  BALFOLK: 'TRADICIONAIS',
}

/**
 * Gêneros "guarda-chuva": o evento aparece também no filtro dos gêneros incluídos
 * (Latinas → Salsa, Bachata e Merengue; Afro → Kizomba, Semba e Urban Kiz; BR → Forró, Zouk e Samba;
 * American → Swing (com Balboa), Blues e West Coast Swing; Salão → Tango e Bolero).
 */
export const GENRE_INCLUDES: Partial<Record<Genre, readonly Genre[]>> = {
  Latinas: ['Salsa', 'Bachata', 'Merengue'],
  Afro: ['Kizomba', 'Semba', 'Urban Kiz'],
  BR: ['Forró', 'Zouk', 'Samba'],
  American: ['Swing', 'Blues', 'West Coast Swing'],
  Salão: ['Tango', 'Bolero'],
}

/** Bandeira de cada conjunto, exibida antes do nome no chip. */
export const GENRE_EMOJI: Partial<Record<Genre, string>> = {
  Latinas: '🇩🇴', // República Dominicana
  Afro: '🇦🇴', // Angola
  BR: '🇧🇷', // Brasil
  American: '🇺🇸', // Estados Unidos
  Salão: '🌹', // a rosa do tango (Tango e Bolero vêm de países diferentes)
}

/**
 * Variações de um gênero: evento de Salsa Cubana também é de Salsa (aparece no filtro "Salsa"),
 * mas evento de Salsa não é de Salsa Cubana.
 */
const GENRE_PARENT: Partial<Record<Genre, Genre>> = {
  'Salsa Cubana': 'Salsa',
  // Dança da era do swing: aparece no filtro "Swing" (e no American), mas Swing não vira Balboa.
  Balboa: 'Swing',
}

/** Variações de um gênero (Salsa → Salsa Cubana). */
function variantsOf(genre: Genre): Genre[] {
  return (Object.entries(GENRE_PARENT) as [Genre, Genre][]).filter(([, parent]) => parent === genre).map(([variant]) => variant)
}

/**
 * Conjuntos para a tela de filtros: o gênero "guarda-chuva", os gêneros dele e, logo depois de
 * cada um, as variações (Salsa → Salsa Cubana). Variação é membro do grupo na tela, mas o
 * guarda-chuva não a implica: evento "Latinas" não vira Salsa Cubana.
 */
export const GENRE_GROUPS = Object.entries(GENRE_INCLUDES).map(([umbrella, genres]) => ({
  umbrella: umbrella as Genre,
  genres: (genres as readonly Genre[]).flatMap((genre) => [genre, ...variantsOf(genre)]),
}))

/** Conjunto de cada gênero (Salsa → Latinas; Salsa Cubana, pelo pai, também). */
const UMBRELLA_OF = new Map<Genre, Genre>(
  (Object.entries(GENRE_INCLUDES) as [Genre, readonly Genre[]][]).flatMap(([umbrella, genres]) =>
    genres.map((genre): [Genre, Genre] => [genre, umbrella]),
  ),
)
const groupOf = (genre: Genre): Genre => UMBRELLA_OF.get(GENRE_PARENT[genre] ?? genre) ?? genre

/**
 * Gêneros para exibir nas tags: o conjunto ("guarda-chuva") sempre aparece, e logo depois dele os gêneros dele
 * citados no texto (Latinas, Salsa; Afro). Com a variação presente, o gênero "pai" não se repete: Salsa Cubana no
 * lugar de Salsa. Ordem: por conjunto, na ordem de GENRES, o conjunto primeiro.
 * (Os filtros continuam usando todos os gêneros do evento.)
 */
export function visibleGenres(genres: readonly Genre[]): Genre[] {
  const shown = genres.filter((genre) => !genres.some((other) => GENRE_PARENT[other] === genre))
  const rank = (genre: Genre) => [GENRES.indexOf(groupOf(genre)), GENRE_INCLUDES[genre] ? 0 : 1, GENRES.indexOf(genre)]
  return shown.toSorted((a, b) => {
    const [ra, rb] = [rank(a), rank(b)]
    return ra[0] - rb[0] || ra[1] - rb[1] || ra[2] - rb[2]
  })
}

/** Gêneros do evento + os incluídos por eles + os "pais" das variações (para filtrar). */
export function expandGenres(genres: readonly Genre[]): Set<Genre> {
  const withParents = genres.flatMap((genre) => [genre, ...(GENRE_PARENT[genre] ? [GENRE_PARENT[genre]] : [])])
  return new Set(withParents.flatMap((genre) => [genre, ...(GENRE_INCLUDES[genre] ?? [])]))
}

/** Slug para URL (?genres=west-coast-swing,forro). */
export function genreSlug(genre: Genre): string {
  return genre
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .replace(/\s+/g, '-')
}

/** Se o texto é um dos gêneros do app (os estilos gravados no promoters.json são texto). */
export const isGenre = (value: string): value is Genre => (GENRES as readonly string[]).includes(value)
