import { useLocation } from 'react-router'
import { genrePageAt } from '../../domain/genrePages'
import { splitLocalePath } from '../../i18n/localePath'
import { usePageSeo } from '../../seo/usePageSeo'
import { genrePageTexts } from '../../seo/pageHeads'

/**
 * Título e introdução de uma página de estilo (/bachata/, /en/zouk/), acima da agenda: o <h1> da página (o
 * nome do app no Header deixa de ser título nessas rotas, ver RouteHandle.ownHeading). Nas outras rotas, nada.
 */
export function GenreIntro() {
  const { lang } = usePageSeo()
  const page = genrePageAt(splitLocalePath(useLocation().pathname).path)
  if (!page) return null
  const { heading, intro } = genrePageTexts(lang, page.slug)
  return (
    <div className="space-y-1">
      <h1 className="font-display text-2xl leading-tight font-bold md:text-3xl">{heading}</h1>
      <p className="text-sm text-muted-foreground md:text-[15px]">{intro}</p>
    </div>
  )
}
