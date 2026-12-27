import { type GenreFilterValue, GENRES_PARAM, genresToParam, parseGenresParam, toSearchString } from '../../domain/genreFilter'
import { genrePageAt, genrePageOf, genrePagePath } from '../../domain/genrePages'
import type { Locale } from '../../i18n/locale'
import { localizedPath, pageLangOf, splitLocalePath } from '../../i18n/localePath'

// Onde fica cada filtro de estilos na URL da agenda:
// - exatamente um estilo com página → a página dele (/bachata/, /en/bachata/), sem ?genres=;
// - nenhum → a agenda (/ ou /en/);
// - vários (ou um sem página, como Salsa Cubana) → a agenda com ?genres=, como antes.

/** A agenda ou uma página de estilo (as rotas em que escolher estilos troca de página)? */
export function isListingPath(pathname: string): boolean {
  const { path } = splitLocalePath(pathname)
  return path === '/' || !!genrePageAt(path)
}

/** Estilos marcados: o da página de estilo (se houver) somado ao ?genres=, na forma canônica. */
export function selectedGenres(pathname: string, search: string): GenreFilterValue[] {
  const fromParam = parseGenresParam(new URLSearchParams(search).get(GENRES_PARAM))
  const page = genrePageAt(splitLocalePath(pathname).path)
  return page ? parseGenresParam(genresToParam([page.filter, ...fromParam])) : fromParam
}

/**
 * Endereço da agenda com estes estilos. A página de estilo vai para o idioma ativo (escolher Bachata com o app em
 * inglês leva a /en/bachata/); a agenda sem estilo ou com vários fica no idioma da URL atual. Os outros
 * parâmetros (?date=) continuam.
 */
export function listingLocation(
  values: readonly GenreFilterValue[],
  pathname: string,
  search: string,
  locale: Locale,
): { pathname: string; search: string } {
  const params = new URLSearchParams(search)
  params.delete(GENRES_PARAM)
  const param = genresToParam(values)
  const page = param && !param.includes(',') ? genrePageOf(parseGenresParam(param)[0]) : undefined
  if (page) return { pathname: localizedPath(genrePagePath(page.slug), pageLangOf(locale)), search: toSearchString(params) }
  if (param) params.set(GENRES_PARAM, param)
  return { pathname: localizedPath('/', splitLocalePath(pathname).lang), search: toSearchString(params) }
}
