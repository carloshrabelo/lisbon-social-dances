import { Link } from 'react-router'
import { track } from '../../analytics/track'
import { GENRE_PAGES, genrePagePath } from '../../domain/genrePages'
import { pageLangOf } from '../../i18n/localePath'
import { useI18n } from '../../i18n/useI18n'
import { useLocalizedPath } from '../../i18n/useLocalizedPath'
import { Card } from '../../puniui/components/ui/card'
import { genrePageTexts } from '../../seo/pageHeads'

/** "Estilos" / "Styles": links para a página de cada estilo (a agenda com o filtro marcado), no idioma ativo. */
export function StylesList() {
  const { t, locale } = useI18n()
  const localized = useLocalizedPath()
  return (
    <Card className="space-y-3">
      <nav aria-labelledby="styles-title" className="space-y-2">
        <h2 id="styles-title" className="text-lg font-bold">
          {t.seo.styles}
        </h2>
        <p className="text-sm text-muted-foreground">{t.seo.stylesHint}</p>
        <ul className="flex flex-wrap gap-x-4 gap-y-1">
          {GENRE_PAGES.map(({ slug }) => (
            <li key={slug}>
              <Link
                {...track('about.style', slug)}
                to={localized(genrePagePath(slug))}
                className="text-sm font-bold text-primary-ink underline-offset-2 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
              >
                {genrePageTexts(pageLangOf(locale), slug).heading}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
    </Card>
  )
}
