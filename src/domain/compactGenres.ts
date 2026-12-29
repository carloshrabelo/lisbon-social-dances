import { type Genre, GENRE_GROUPS, visibleGenres } from './genres'
import { parseGenres } from './parseGenres'

/** Siglas de vários estilos (como no calendário), da maior para a menor. */
const COMBOS = (['SBKZ', 'SBK'] as const).map((name) => ({ name, genres: parseGenres(name) }))
export type GenreCombo = (typeof COMBOS)[number]['name']

const familyOf = (genre: Genre) => GENRE_GROUPS.find(({ umbrella, genres }) => umbrella === genre || genres.includes(genre))

/** Famílias que as siglas representam: Salsa e Bachata são de Latinas; Kizomba, de Afro. (O Zouk não traz o resto de BR.) */
const COMBO_FAMILIES: readonly Genre[] = ['Latinas', 'Afro']

/**
 * Tags em menos espaço (os cards do Explorar): o contrário do `visibleGenres`, que mostra o conjunto e os estilos dele.
 * Primeiro as siglas (Salsa, Bachata e Kizomba → SBK; com Zouk, SBKZ), que levam junto o resto das famílias delas
 * (Semba, Merengue); do que sobra, dois ou mais do mesmo conjunto viram o conjunto (Salsa e Merengue → Latinas). Um
 * estilo sozinho continua com o nome dele. A lista completa fica nos detalhes do evento.
 */
export function compactGenres(genres: readonly Genre[]): (Genre | GenreCombo)[] {
  // Salsa Cubana conta como a Salsa da sigla.
  const has = (genre: Genre) => genres.includes(genre) || (genre === 'Salsa' && genres.includes('Salsa Cubana'))
  const combo = COMBOS.find(({ genres: members }) => members.every(has))
  const rest = visibleGenres(genres).filter(
    (genre) => !combo || !(combo.genres.includes(genre) || COMBO_FAMILIES.includes(familyOf(genre)?.umbrella ?? genre)),
  )
  const grouped = rest.map((genre) => {
    const family = familyOf(genre)
    return family && rest.filter((other) => familyOf(other) === family).length > 1 ? family.umbrella : genre
  })
  return [...(combo ? [combo.name] : []), ...new Set(grouped)]
}
