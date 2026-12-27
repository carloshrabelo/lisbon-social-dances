import { type GenreFilterValue, OTHER_GENRES } from './genreFilter'
import type { Genre } from './genres'

// Páginas de estilo (SEO): /<slug>/ em português e /en/<slug>/ em inglês. Cada página é a própria agenda
// (a rota Dança) com o filtro daquele estilo marcado. Este módulo é o mapa completo: quais estilos têm
// página, com qual slug, e o que acontece com os que não têm.
//
// Estilos com página própria: um por estilo de GENRES, com estas decisões:
// - Variações vão para a página do estilo "pai", que já as inclui no filtro (ver GENRE_PARENT em genres.ts):
//   Salsa Cubana → /salsa/ e Balboa → /swing/. O chip "Salsa Cubana" sozinho continua no filtro de /, com
//   o canonical na página do pai.
// - Conjuntos ("guarda-chuva", GENRE_INCLUDES):
//   - Latinas e Afro têm página: "danças latinas" e "danças africanas/afro" são buscas reais, e o filtro
//     reúne as festas com mais de um desses estilos na mesma noite.
//   - BR, American e Salão não têm: são agrupamentos internos do app ("BR" e "American" não são buscas, e
//     "dança de salão" em português quer dizer ballroom em geral, mais que o Tango e o Bolero do grupo).
//     As páginas dos estilos deles (Forró, Zouk, Samba, Swing, Blues, West Coast Swing, Tango, Bolero) cobrem
//     as buscas.
// - Tradicionais usa o slug "balfolk": é o nome com que essas danças europeias são procuradas, nas duas
//   línguas (a tag já reúne "Bal Folk", "Balfolk" e "Danças tradicionais europeias", ver ALIAS).
// - "Outros" (eventos sem estilo da lista) não tem página.
//
// Todas as páginas são indexadas, também as de estilo sem evento no momento: o conteúdo fixo (título,
// introdução, links para os outros estilos) se sustenta sozinho, e ligar e desligar o noindex conforme a
// agenda da semana faria o Google tirar e recolocar a página no índice, que é lento para voltar.

export type GenrePage = {
  /** Parte da URL: /bachata/, /en/bachata/. */
  slug: string
  /** Valor do filtro marcado nesta página. */
  filter: Genre
}

/** As páginas, na ordem de GENRES (é também a ordem da lista "Estilos"). */
export const GENRE_PAGES = [
  { slug: 'zouk', filter: 'Zouk' },
  { slug: 'forro', filter: 'Forró' },
  { slug: 'salsa', filter: 'Salsa' },
  { slug: 'bachata', filter: 'Bachata' },
  { slug: 'merengue', filter: 'Merengue' },
  { slug: 'latinas', filter: 'Latinas' },
  { slug: 'kizomba', filter: 'Kizomba' },
  { slug: 'semba', filter: 'Semba' },
  { slug: 'urban-kiz', filter: 'Urban Kiz' },
  { slug: 'afro', filter: 'Afro' },
  { slug: 'swing', filter: 'Swing' },
  { slug: 'blues', filter: 'Blues' },
  { slug: 'west-coast-swing', filter: 'West Coast Swing' },
  { slug: 'tango', filter: 'Tango' },
  { slug: 'bolero', filter: 'Bolero' },
  { slug: 'balfolk', filter: 'Tradicionais' },
  { slug: 'samba', filter: 'Samba' },
] as const satisfies readonly GenrePage[]

export type GenrePageSlug = (typeof GENRE_PAGES)[number]['slug']

/** Variações sem página: contam como a página do estilo "pai" (canonical, breadcrumb). */
const MERGED_INTO: Partial<Record<Genre, GenrePageSlug>> = { 'Salsa Cubana': 'salsa', Balboa: 'swing' }

const BY_SLUG = new Map<string, GenrePage & { slug: GenrePageSlug }>(GENRE_PAGES.map((page) => [page.slug, page]))
const BY_FILTER = new Map<GenreFilterValue, GenrePage & { slug: GenrePageSlug }>(GENRE_PAGES.map((page) => [page.filter, page]))

export const genrePageBySlug = (slug: string) => BY_SLUG.get(slug)

/** Página cujo filtro é exatamente este valor (Salsa → /salsa/; Salsa Cubana → nenhuma). */
export const genrePageOf = (value: GenreFilterValue) => BY_FILTER.get(value)

/** Página que representa este valor, contando as variações (Salsa Cubana → /salsa/). */
export function genrePageFor(value: GenreFilterValue) {
  if (value === OTHER_GENRES) return undefined
  const merged = MERGED_INTO[value]
  return merged ? BY_SLUG.get(merged) : BY_FILTER.get(value)
}

/** Caminho de uma página de estilo dentro do app (sem o prefixo do idioma). */
export const genrePagePath = (slug: string) => `/${slug}/`

/** Página de estilo deste caminho (sem o prefixo do idioma): "/bachata" ou "/bachata/" → bachata. */
export function genrePageAt(path: string) {
  const match = path.match(/^\/([a-z-]+)\/?$/)
  return match ? BY_SLUG.get(match[1]) : undefined
}
