import { MapPinIcon } from '@phosphor-icons/react'
import { useQuery } from '@tanstack/react-query'
import { Link, useParams } from 'react-router'
import { track } from '../analytics/track'
import { upcomingQueryOptions } from '../api/upcomingEvents'
import { visibleGenres } from '../domain/genres'
import { pageSlugOf } from '../domain/series'
import { type VenuePage as VenuePageData, venuePageBySlug, venuePageFor } from '../domain/venuePages'
import { CONTENT_LINK } from '../features/content/contentLink'
import { VenuePageList } from '../features/content/PageLinks'
import { formatDayHeading, formatTimeRange } from '../features/events/format'
import { eventPath } from '../features/events/useSelectedEvent'
import { useNow } from '../hooks/useNow'
import { useI18n } from '../i18n/useI18n'
import { useLocalizedPath } from '../i18n/useLocalizedPath'
import { lisbonDate } from '../lib/dates'
import { Card } from '../puniui/components/ui/card'
import { Skeleton } from '../puniui/components/ui/skeleton'
import { venueHead } from '../seo/pageHeads'
import { siteUrl, useDocumentHead } from '../seo/useDocumentHead'
import { usePageSeo } from '../seo/usePageSeo'
import NotFound from './NotFound'

/** Rota "/venue/:slug": um local com eventos recorrentes (src/domain/venuePages.ts) e os próximos eventos nele. */
export default function VenuePage() {
  const page = venuePageBySlug(useParams().slug)
  return page ? <Venue page={page} /> : <NotFound />
}

function Venue({ page }: { page: VenuePageData }) {
  const { t, locale } = useI18n()
  const { lang } = usePageSeo()
  const localized = useLocalizedPath()
  const now = useNow()
  const { data, isPending } = useQuery(upcomingQueryOptions())
  const events = (data ?? []).filter((event) => event.end.getTime() > now && venuePageFor(event.venue) === page)
  useDocumentHead(venueHead({ siteUrl: siteUrl(), lang }, page, events))
  const map = `https://www.google.com/maps/search/?${new URLSearchParams({ api: '1', query: `${page.name}, ${page.address}` })}`

  return (
    <section className="mx-auto max-w-2xl space-y-4">
      <div className="space-y-2">
        <h1 className="font-display text-2xl leading-tight font-bold md:text-3xl">{page.name}</h1>
        <p className="flex items-start gap-2 text-sm">
          <MapPinIcon className="size-5 shrink-0 text-primary-ink" aria-hidden="true" />
          <span>
            {page.address} ·{' '}
            <a {...track('content.map', page.slug)} href={map} target="_blank" rel="noopener noreferrer" className={CONTENT_LINK}>
              {t.venuePages.openMap}
            </a>
          </span>
        </p>
        <p className="text-sm text-muted-foreground">{t.venuePages.intro}</p>
      </div>

      <Card as="section" className="space-y-3">
        <h2 className="text-lg font-bold">{t.seo.upcoming}</h2>
        {isPending ? (
          <Skeleton className="h-24 w-full" />
        ) : events.length === 0 ? (
          <p className="text-sm">{t.venuePages.noUpcoming}</p>
        ) : (
          <ul className="divide-y divide-border">
            {events.map((event) => (
              <li key={event.id} className="space-y-0.5 py-3 first:pt-0 last:pb-0">
                <Link {...track('event.open', event.slug)} to={localized(eventPath(pageSlugOf(event)))} className={CONTENT_LINK}>
                  {event.title}
                </Link>
                <p className="text-sm">
                  {formatDayHeading(lisbonDate(event.start), locale)}, {formatTimeRange(event, locale)}
                </p>
                <p className="text-sm text-muted-foreground">{visibleGenres(event.genres).join(', ') || event.rawTag}</p>
                {event.status === 'cancelled' && <p className="text-sm font-bold">{t.event.cancelled}</p>}
              </li>
            ))}
          </ul>
        )}
      </Card>

      <Card as="section" className="space-y-3">
        <h2 className="text-lg font-bold">{t.venuePages.list}</h2>
        <VenuePageList current={page.slug} />
        <p className="text-sm">
          <Link {...track('content.guide')} to={localized('/guide/')} className={CONTENT_LINK}>
            {t.guide.open}
          </Link>
        </p>
      </Card>
    </section>
  )
}
