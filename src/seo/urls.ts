import type { PageLang } from '../i18n/localePath'

// URLs absolutas das páginas nas duas línguas, para canonical, hreflang, Open Graph, JSON-LD e sitemap.
// Roda no navegador e no Node (prerender): o endereço do site vem de fora.
//
// hreflang: pt-BR e en-US, os mesmos códigos do <html lang> e do seletor de idioma. Os textos são mesmo
// dessas variantes (português do Brasil, inglês americano); com uma só versão por língua, o sufixo de região
// não restringe a quem o Google a mostra (quem busca em português de Portugal recebe a versão em português).
// x-default aponta para a versão em português, a do domínio sem prefixo.

/** Caminho de uma página dentro do site, sem a barra inicial: '' (agenda), 'about/', 'bachata/', 'event/<slug>/'. */
export type SitePath = string

export const HREFLANG: Record<PageLang, string> = { pt: 'pt-BR', en: 'en-US' }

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
