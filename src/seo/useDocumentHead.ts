import { useEffect } from 'react'
import { LOCALE_OF, type PageLang } from '../i18n/localePath'
import { MESSAGES } from '../i18n/messages'
import { type Alternates, eventSitePath, HREFLANG, OG_LOCALE, pageUrl } from './urls'

export type DocumentHead = {
  title: string
  description: string
  /** URL canônica absoluta da página. */
  canonical: string
  /** Página que não deve ser indexada (404, evento que não existe mais). */
  noindex?: boolean
  /** Dados estruturados (Schema.org) em JSON-LD. */
  jsonLd?: Record<string, unknown>
  /** Idioma da página (pela URL): og:locale. Padrão: português. */
  lang?: PageLang
  /** A mesma página em cada idioma (hreflang). Sem elas, os links hreflang apontam para o canonical. */
  alternates?: Alternates
}

/** URL absoluta do app ("https://lisbondance.com/"), em produção e em dev. */
export const siteUrl = () => new URL(import.meta.env.BASE_URL, window.location.origin).href

/** URL compartilhável de um evento (página estática gerada no build), em português ou em inglês. */
export const eventUrl = (slug: string, lang: PageLang = 'pt') => pageUrl(siteUrl(), eventSitePath(slug), lang)

function setMeta(attribute: 'name' | 'property', key: string, content: string) {
  let element = document.head.querySelector<HTMLMetaElement>(`meta[${attribute}="${key}"]`)
  if (!element) {
    element = document.createElement('meta')
    element.setAttribute(attribute, key)
    document.head.append(element)
  }
  element.content = content
}

function setCanonical(href: string) {
  let link = document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]')
  if (!link) {
    link = document.createElement('link')
    link.rel = 'canonical'
    document.head.append(link)
  }
  link.href = href
}

function setAlternate(hreflang: string, href: string) {
  let link = document.head.querySelector<HTMLLinkElement>(`link[rel="alternate"][hreflang="${hreflang}"]`)
  if (!link) {
    link = document.createElement('link')
    link.rel = 'alternate'
    link.hreflang = hreflang
    document.head.append(link)
  }
  link.href = href
}

const JSON_LD_ID = 'page-json-ld'

function setJsonLd(data: Record<string, unknown> | undefined) {
  document.getElementById(JSON_LD_ID)?.remove()
  if (!data) return
  const script = document.createElement('script')
  script.id = JSON_LD_ID
  script.type = 'application/ld+json'
  // "<" escapado: o JSON vem de dados de terceiros e não pode fechar a tag <script>.
  script.textContent = JSON.stringify(data).replace(/</g, '\\u003c')
  document.head.append(script)
}

/**
 * Título, descrição, canonical, Open Graph / Twitter, robots e JSON-LD da página atual.
 * O Google executa JavaScript e lê essas mudanças; redes sociais (WhatsApp, Facebook…) só leem
 * as tags fixas do index.html.
 */
export function useDocumentHead({ title, description, canonical, noindex = false, jsonLd, lang = 'pt', alternates }: DocumentHead) {
  const json = jsonLd ? JSON.stringify(jsonLd) : ''
  const [pt, en] = alternates ? [alternates.pt, alternates.en] : [canonical, canonical]
  useEffect(() => {
    document.title = title
    setMeta('name', 'description', description)
    setMeta('property', 'og:title', title)
    setMeta('property', 'og:description', description)
    setMeta('property', 'og:url', canonical)
    setMeta('name', 'twitter:title', title)
    setMeta('name', 'twitter:description', description)
    setMeta('name', 'robots', noindex ? 'noindex, follow' : 'index, follow')
    setMeta('property', 'og:image:alt', MESSAGES[LOCALE_OF[lang]].seo.ogImageAlt)
    setMeta('property', 'og:locale', OG_LOCALE[lang])
    setMeta('property', 'og:locale:alternate', OG_LOCALE[lang === 'pt' ? 'en' : 'pt'])
    setCanonical(canonical)
    setAlternate(HREFLANG.pt, pt)
    setAlternate(HREFLANG.en, en)
    setAlternate('x-default', pt)
    setJsonLd(json ? (JSON.parse(json) as Record<string, unknown>) : undefined)
  }, [title, description, canonical, noindex, json, lang, pt, en])
}
