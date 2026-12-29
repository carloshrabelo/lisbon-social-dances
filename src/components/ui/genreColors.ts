import type { GenreCombo } from '../../domain/compactGenres'
import { GENRE_EMOJI, type Genre } from '../../domain/genres'

/**
 * Cor de cada estilo: classes literais para o Tailwind encontrar no build (fundo + texto). Os valores
 * estão em src/index.css (--color-genre-<estilo>), da paleta "Versão final" (/lab/genre-colors):
 * Latinas em vermelhos, inclusive o conjunto (Bachata em rosa), Afro na noite com dourado, BR em amarelos (Zouk em rosa,
 * par com a Bachata), American em azuis, Salão em roxo e Tradicionais em verde-floresta.
 */
const COLOR_CLASSES: Record<Genre | 'neutral', string> = {
  neutral: 'bg-neutral text-neutral-foreground',
  Latinas: 'bg-genre-latinas text-genre-latinas-fg',
  Salsa: 'bg-genre-salsa text-genre-salsa-fg',
  'Salsa Cubana': 'bg-genre-salsa-cubana text-genre-salsa-cubana-fg',
  Bachata: 'bg-genre-bachata text-genre-bachata-fg',
  Merengue: 'bg-genre-merengue text-genre-merengue-fg',
  Afro: 'bg-genre-afro text-genre-afro-fg',
  Kizomba: 'bg-genre-kizomba text-genre-kizomba-fg',
  Semba: 'bg-genre-semba text-genre-semba-fg',
  'Urban Kiz': 'bg-genre-urban-kiz text-genre-urban-kiz-fg',
  BR: 'bg-genre-br text-genre-br-fg',
  Forró: 'bg-genre-forro text-genre-forro-fg',
  Zouk: 'bg-genre-zouk text-genre-zouk-fg',
  Samba: 'bg-genre-samba text-genre-samba-fg',
  American: 'bg-genre-american text-genre-american-fg',
  Swing: 'bg-genre-swing text-genre-swing-fg',
  Balboa: 'bg-genre-balboa text-genre-balboa-fg',
  Blues: 'bg-genre-blues text-genre-blues-fg',
  'West Coast Swing': 'bg-genre-wcs text-genre-wcs-fg',
  Salão: 'bg-genre-salao text-genre-salao-fg',
  Tango: 'bg-genre-tango text-genre-tango-fg',
  Bolero: 'bg-genre-bolero text-genre-bolero-fg',
  Tradicionais: 'bg-genre-tradicionais text-genre-tradicionais-fg',
}

/** Classes de cor do gênero (ou neutras quando não há gênero). */
export function genreColorClasses(genre?: Genre): string {
  return COLOR_CLASSES[genre ?? 'neutral']
}

/** Cor do chip "Outros" no filtro (eventos sem estilo da lista): areia, fora das famílias. */
export const OTHER_COLOR_CLASSES = 'bg-genre-other text-genre-other-fg'

/** Props do Chip/ToggleChip da PuniUI para um estilo: bandeira do conjunto (decorativa), nome e cor do estilo. */
export function genreChipProps(genre: Genre) {
  return { icon: GENRE_EMOJI[genre], colorClassName: genreColorClasses(genre), children: genre }
}

/** Siglas (SBK, SBKZ): um degradê das cores dos estilos, na ordem das letras. */
const COMBO_CLASSES: Record<GenreCombo, string> = {
  SBK: 'bg-linear-to-r from-genre-salsa via-genre-bachata to-genre-kizomba text-white',
  SBKZ: 'bg-linear-to-r from-genre-salsa from-10% via-genre-bachata via-35% to-genre-kizomba to-75% text-white',
}

/** Props do Chip para uma tag compacta (src/domain/compactGenres.ts): uma sigla, um conjunto ou um estilo. */
export function compactChipProps(tag: Genre | GenreCombo) {
  return tag === 'SBK' || tag === 'SBKZ' ? { colorClassName: COMBO_CLASSES[tag], children: tag } : genreChipProps(tag)
}
