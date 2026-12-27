import { useLocation } from 'react-router'
import { LOCALE_OF, splitLocalePath } from '../i18n/localePath'
import { MESSAGES } from '../i18n/messages'
import { alternatesOf, pageUrl, type SitePath } from './urls'
import { siteUrl } from './useDocumentHead'

/**
 * Idioma da página pela URL (/en/* em inglês; o resto em português) e os textos de SEO nesse idioma. O <head>
 * segue a URL, não o idioma da interface: em / com o navegador em inglês, a interface fica em inglês, mas o
 * título, a descrição e o canonical continuam os da versão em português (a que o hreflang anuncia).
 */
export function usePageSeo() {
  const { lang } = splitLocalePath(useLocation().pathname)
  return {
    lang,
    t: MESSAGES[LOCALE_OF[lang]],
    /** canonical, alternates e idioma de uma página, para o useDocumentHead. */
    urls: (path: SitePath) => ({ lang, canonical: pageUrl(siteUrl(), path, lang), alternates: alternatesOf(siteUrl(), path) }),
  }
}
