import { Fragment } from 'react'
import { Link } from 'react-router'
import { track } from '../../analytics/track'
import type { VenueRef } from '../../domain/listingFacts'
import { venuePagePath } from '../../domain/venuePages'
import { useLocalizedPath } from '../../i18n/useLocalizedPath'
import { CONTENT_LINK } from './contentLink'

/** Nomes de locais separados por vírgula; com link os que têm página (/venue/…/). */
export function VenueLinks({ venues }: { venues: readonly VenueRef[] }) {
  const localized = useLocalizedPath()
  return venues.map(({ name, slug }, index) => (
    <Fragment key={name}>
      {index > 0 && ', '}
      {slug ? (
        <Link {...track('content.venue', slug)} to={localized(venuePagePath(slug))} className={CONTENT_LINK}>
          {name}
        </Link>
      ) : (
        name
      )}
    </Fragment>
  ))
}
