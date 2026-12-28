import { slugify } from './slug'

// Páginas dos locais (SEO): /venue/<slug>/ em português e /en/venue/<slug>/ em inglês, com os próximos eventos
// de cada um. Lista escolhida à mão: só lugares da região de Lisboa com nome próprio e eventos recorrentes no
// calendário. Endereços soltos, praças e locais de um evento só ficam de fora (a página seria vazia), e o slug
// é fixo para a URL não mudar com a grafia do calendário.

export type VenuePage = {
  /** Parte da URL: /venue/giro-dancas/. */
  slug: string
  name: string
  /** Rua, código postal, localidade e país, como no Google Maps. */
  address: string
  /**
   * Trechos do `location` do calendário (em formato de slug) que identificam o lugar. O mesmo local aparece com o
   * nome, só com a rua ou com outra grafia; e nem sempre com as coordenadas certas, por isso o texto e não o pino.
   */
  match: readonly string[]
}

export const VENUE_PAGES: readonly VenuePage[] = [
  {
    slug: 'giro-dancas',
    name: 'Giro Danças',
    address: 'R. dos Fanqueiros 286, 1100-213 Lisboa, Portugal',
    match: ['giro-dancas', 'fanqueiros-286'],
  },
  {
    slug: 'mirage-lounge',
    name: 'Mirage Lounge',
    address: 'R. Heróis de Chaimite 31, 2675-376 Odivelas, Portugal',
    match: ['mirage-lounge'],
  },
  {
    slug: 'lisboa-em-tango',
    name: 'Lisboa em Tango',
    address: 'Rua de Santa Apolónia 59, 1100-468 Lisboa, Portugal',
    match: ['lisboa-em-tango', 'santa-apolonia-59', 'santa-apolonia-n-59'],
  },
  {
    slug: 'teatro-a-barraca',
    name: 'Teatro A Barraca',
    address: 'Largo Santos 2, 1200-808 Lisboa, Portugal',
    match: ['a-barraca'],
  },
  {
    slug: 'bus-paragem-cultural',
    name: 'BUS - Paragem Cultural',
    address: 'R. Maria 73, 1170-133 Lisboa, Portugal',
    match: ['bus-paragem-cultural'],
  },
  {
    slug: 'o-melhor-bolo-de-chocolate-do-mundo',
    name: 'O Melhor Bolo de Chocolate do Mundo',
    address: 'Avenida da Liberdade, Quiosque Posto 4, 1250-145 Lisboa, Portugal',
    match: ['melhor-bolo-de-chocolate-do-mundo'],
  },
  {
    slug: 'jazzy-dance-studios-santos',
    name: 'Jazzy Dance Studios (Santos)',
    address: 'Av. Brasília 254, 1200-109 Lisboa, Portugal',
    match: ['jazzy-santos', 'av-brasilia-254'],
  },
  {
    slug: 'academia-dramatica-familiar',
    name: 'Academia Dramática Familiar 1º de Novembro de 1898',
    address: 'R. da Praia de Pedrouços 76, 1400-282 Lisboa, Portugal',
    match: ['academia-dramatica-familiar'],
  },
  {
    slug: 'casa-do-concelho-de-tomar',
    name: 'Casa do Concelho de Tomar',
    address: 'R. Flores do Lima 8, 1700-196 Lisboa, Portugal',
    match: ['casa-do-concelho-de-tomar', 'flores-do-lima-8'],
  },
  {
    slug: 'little-big-apple',
    name: 'Little Big Apple',
    address: 'R. Prof. Mira Fernandes 10A, 1900-381 Lisboa, Portugal',
    match: ['little-big-apple'],
  },
  {
    slug: 'teatro-da-luz',
    name: 'Teatro da Luz',
    address: 'Largo da Luz 2, 1600-458 Lisboa, Portugal',
    match: ['teatro-da-luz'],
  },
  {
    slug: 'dance-factory-studios',
    name: 'Dance Factory Studios',
    address: 'R. Soares dos Reis 11A, 1070-270 Lisboa, Portugal',
    match: ['dance-factory'],
  },
  {
    slug: 'barrio-latino',
    name: 'Barrio Latino',
    address: 'R. da Cintura do Porto de Lisboa, Edifício 78, 1200-109 Lisboa, Portugal',
    match: ['barrio-latino'],
  },
]

/** Página do lugar de um evento, pelo texto do `location` do calendário. */
export function venuePageFor(venue: { location: string } | undefined): VenuePage | undefined {
  if (!venue) return undefined
  const text = `-${slugify(venue.location, 300)}-`
  return VENUE_PAGES.find((page) => page.match.some((part) => text.includes(`-${part}-`)))
}

export const venuePageBySlug = (slug: string | undefined) => VENUE_PAGES.find((page) => page.slug === slug)

/** Caminho da página dentro do app (sem o prefixo do idioma). */
export const venuePagePath = (slug: string) => `/venue/${slug}/`
