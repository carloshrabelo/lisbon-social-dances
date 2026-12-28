import { useQuery } from '@tanstack/react-query'
import { useMemo } from 'react'
import { upcomingQueryOptions } from '../api/upcomingEvents'
import { GENRE_PAGES } from '../domain/genrePages'
import { weekdayFacts } from '../domain/listingFacts'
import { StyleLinks, VenuePageList } from '../features/content/PageLinks'
import { VenueLinks } from '../features/content/VenueLinks'
import { useI18n } from '../i18n/useI18n'
import { Card } from '../puniui/components/ui/card'
import { Skeleton } from '../puniui/components/ui/skeleton'
import { weekdayName } from '../seo/listingText'
import { guideHead } from '../seo/pageHeads'
import { siteUrl, useDocumentHead } from '../seo/useDocumentHead'
import { usePageSeo } from '../seo/usePageSeo'

/** Rota "/guide": onde dançar em cada dia da semana (pela agenda), a primeira vez, os estilos e os locais. */
export default function Guide() {
  const { t } = useI18n()
  const { lang } = usePageSeo()
  useDocumentHead(guideHead({ siteUrl: siteUrl(), lang }))
  const { data, isPending } = useQuery(upcomingQueryOptions())
  const week = useMemo(() => weekdayFacts(data ?? []), [data])

  return (
    <section className="mx-auto max-w-2xl space-y-4">
      <div className="space-y-2">
        <h1 className="font-display text-2xl leading-tight font-bold md:text-3xl">{t.guide.heading}</h1>
        <p className="text-[15px]">{t.guide.intro}</p>
      </div>

      <Card as="section" className="space-y-3">
        <h2 className="text-lg font-bold">{t.guide.week}</h2>
        <p className="text-sm text-muted-foreground">{t.guide.weekHint}</p>
        {isPending ? (
          <Skeleton className="h-64 w-full" />
        ) : week.length === 0 ? (
          <p className="text-sm">{t.guide.noEvents}</p>
        ) : (
          <ul className="divide-y divide-border">
            {week.map(({ weekday, genres, venues }) => (
              <li key={weekday} className="space-y-2 py-3 first:pt-0 last:pb-0">
                <h3 className="font-bold first-letter:uppercase">{weekdayName(weekday, lang)}</h3>
                {genres.length > 0 && <StyleLinks pages={genres} />}
                {venues.length > 0 && (
                  <p className="text-sm">
                    {t.listing.where} <VenueLinks venues={venues} />
                  </p>
                )}
              </li>
            ))}
          </ul>
        )}
      </Card>

      <Card as="section" className="space-y-3">
        <h2 className="text-lg font-bold">{t.guide.firstTime}</h2>
        <ul className="list-disc space-y-2 pl-5 text-sm">
          {t.guide.tips.map((tip) => (
            <li key={tip}>{tip}</li>
          ))}
        </ul>
      </Card>

      <Card as="section" className="space-y-3">
        <h2 className="text-lg font-bold">{t.guide.styles}</h2>
        <StyleLinks pages={GENRE_PAGES} />
      </Card>

      <Card as="section" className="space-y-3">
        <h2 className="text-lg font-bold">{t.venuePages.list}</h2>
        <VenuePageList />
      </Card>
    </section>
  )
}
