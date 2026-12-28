import { genrePageAt } from '../domain/genrePages'
import type { Locale } from './locale'

// Idioma na URL. As páginas em inglês ficam sob /en/ (/en/, /en/bachata/, /en/event/<slug>/, /en/map…);
// as outras são as em português. Nas páginas /en/* e nas de estilo, local e guia em português (/bachata/), o idioma da
// URL vale mais que o detectado; nas outras sem prefixo (/, /map, /event/<slug>/…), o app segue o idioma
// do navegador (ou o escolhido), mas o canonical e o hreflang continuam dizendo português.

/** Prefixo das páginas em inglês. */
const EN_PREFIX = '/en'

/** Idioma de uma página pela URL: a versão de cada página em cada idioma. */
export type PageLang = 'pt' | 'en'

export const LOCALE_OF: Record<PageLang, Locale> = { pt: 'pt-BR', en: 'en-US' }
export const pageLangOf = (locale: Locale): PageLang => (locale === 'en-US' ? 'en' : 'pt')

/** Caminho do app (sem o basename) → idioma da URL e o caminho sem o prefixo: "/en/map" → en, "/map". */
export function splitLocalePath(pathname: string): { lang: PageLang; path: string } {
  if (pathname === EN_PREFIX || pathname.startsWith(`${EN_PREFIX}/`)) return { lang: 'en', path: pathname.slice(EN_PREFIX.length) || '/' }
  return { lang: 'pt', path: pathname || '/' }
}

/** Caminho na versão de um idioma: ("/map", en) → "/en/map"; ("/", en) → "/en/"; ("/en/map", pt) → "/map". */
export function localizedPath(pathname: string, lang: PageLang): string {
  const { path } = splitLocalePath(pathname)
  return lang === 'en' ? `${EN_PREFIX}${path}` : path
}

/**
 * Idioma imposto pela URL, ou null quando vale o do navegador: inglês em /en/*, português nas páginas de
 * estilo (/bachata/), de local (/venue/…/) e no guia sem prefixo.
 */
export function urlLocaleOf(pathname: string): Locale | null {
  const { lang, path } = splitLocalePath(pathname)
  if (lang === 'en') return 'en-US'
  return genrePageAt(path) || /^\/(?:guide|venue\/[^/]+)\/?$/.test(path) ? 'pt-BR' : null
}

/** Caminho do app a partir do `location.pathname` do navegador (tira o basename do deploy). */
export function appPathname(pathname: string, base: string): string {
  const prefix = base.replace(/\/$/, '')
  return (prefix && pathname.startsWith(prefix) ? pathname.slice(prefix.length) : pathname) || '/'
}
