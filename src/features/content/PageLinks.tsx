import { Link } from 'react-router'
import { track } from '../../analytics/track'
import { genreChipProps } from '../../components/ui/genreColors'
import type { Genre } from '../../domain/genres'
import { genrePagePath } from '../../domain/genrePages'
import { VENUE_PAGES, venuePagePath } from '../../domain/venuePages'
import { useLocalizedPath } from '../../i18n/useLocalizedPath'
import { Chip } from '../../puniui/components/ui/chip'
import { CONTENT_LINK } from './contentLink'

/** Chips dos estilos, cada um com link para a página dele (/bachata/). */
export function StyleLinks({ pages }: { pages: readonly { slug: string; filter: Genre }[] }) {
  const localized = useLocalizedPath()
  return (
    <ul className="flex flex-wrap gap-2">
      {pages.map(({ slug, filter }) => (
        <li key={slug}>
          <Link
            {...track('content.style', slug)}
            to={localized(genrePagePath(slug))}
            className="inline-flex rounded-xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          >
            <Chip {...genreChipProps(filter)} />
          </Link>
        </li>
      ))}
    </ul>
  )
}

/** Todas as páginas de local (a atual, sem link). */
export function VenuePageList({ current }: { current?: string }) {
  const localized = useLocalizedPath()
  return (
    <ul className="grid gap-x-4 gap-y-2 text-sm sm:grid-cols-2">
      {VENUE_PAGES.map(({ slug, name }) => (
        <li key={slug}>
          {slug === current ? (
            <span aria-current="page">{name}</span>
          ) : (
            <Link {...track('content.venue', slug)} to={localized(venuePagePath(slug))} className={CONTENT_LINK}>
              {name}
            </Link>
          )}
        </li>
      ))}
    </ul>
  )
}
