import type { PageLang } from '../i18n/localePath'

// URLs absolutas das páginas nas duas línguas, para canonical, hreflang, Open Graph, JSON-LD e sitemap.
// Roda no navegador e no Node (prerender): o endereço do site vem de fora.
//
// hreflang: só a língua (pt, en), sem região. Para o Google, "pt-BR" é "quem fala português no Brasil": quem busca
// em Portugal ou no Reino Unido não casava com nenhuma versão e caía no x-default. O <html lang> continua com a
// variante em que os textos estão escritos (pt-BR, en-US). x-default aponta para a versão em português, a do
// domínio sem prefixo.

/** Caminho de uma página dentro do site, sem a barra inicial: '' (agenda), 'about/', 'bachata/', 'event/<slug>/'. */
export type SitePath = string

export const HREFLANG: Record<PageLang, string> = { pt: 'pt', en: 'en' }

/** og:locale (com "_", como o Open Graph pede). */
export const OG_LOCALE: Record<PageLang, string> = { pt: 'pt_BR', en: 'en_US' }

export const pageUrl = (siteUrl: string, path: SitePath, lang: PageLang) => `${siteUrl}${lang === 'en' ? 'en/' : ''}${path}`

export type Alternates = Record<PageLang, string>

export const alternatesOf = (siteUrl: string, path: SitePath): Alternates => ({
  pt: pageUrl(siteUrl, path, 'pt'),
  en: pageUrl(siteUrl, path, 'en'),
})

export const eventSitePath = (slug: string): SitePath => `event/${encodeURIComponent(slug)}/`
export const genreSitePath = (slug: string): SitePath => `${slug}/`
export const venueSitePath = (slug: string): SitePath => `venue/${slug}/`
export const GUIDE_SITE_PATH: SitePath = 'guide/'
