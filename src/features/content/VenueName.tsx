import { Link } from 'react-router'
import { track } from '../../analytics/track'
import type { Venue } from '../../domain/event'
import { venuePageFor, venuePagePath } from '../../domain/venuePages'
import { useLocalizedPath } from '../../i18n/useLocalizedPath'
import { CONTENT_LINK } from './contentLink'

/** Nome do local nos detalhes do evento: link para a página dele (/venue/…/), se tiver uma. */
export function VenueName({ venue }: { venue: Venue }) {
  const localized = useLocalizedPath()
  const page = venuePageFor(venue)
  if (!page) return <span className="min-w-0 break-words">{venue.name}</span>
  return (
    <Link {...track('content.venue', page.slug)} to={localized(venuePagePath(page.slug))} className={`min-w-0 break-words ${CONTENT_LINK}`}>
      {venue.name}
    </Link>
  )
}
