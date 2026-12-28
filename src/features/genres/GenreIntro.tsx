import { useInfiniteQuery } from '@tanstack/react-query'
import { useMemo } from 'react'
import { useLocation } from 'react-router'
import { eventsInfiniteQueryOptions } from '../../api/queries'
import { matchesGenres } from '../../domain/genreFilter'
import { type GenrePage, genrePageAt, type GenrePageSlug } from '../../domain/genrePages'
import { listingFacts } from '../../domain/listingFacts'
import { splitLocalePath } from '../../i18n/localePath'
import { useI18n } from '../../i18n/useI18n'
import type { IsoDate } from '../../lib/dates'
import { factsText } from '../../seo/listingText'
import { genrePageTexts } from '../../seo/pageHeads'
import { usePageSeo } from '../../seo/usePageSeo'
import { VenueLinks } from '../content/VenueLinks'

/**
 * Título e introdução de uma página de estilo (/bachata/, /en/zouk/), acima da agenda: o <h1> da página (o
 * nome do app no Header deixa de ser título nessas rotas, ver RouteHandle.ownHeading). Nas outras rotas, nada.
 */
export function GenreIntro({ startDate, today }: { startDate: IsoDate; today: IsoDate }) {
  const { lang } = usePageSeo()
  const page = genrePageAt(splitLocalePath(useLocation().pathname).path)
  if (!page) return null
  const { heading, intro } = genrePageTexts(lang, page.slug)
  return (
    <div className="space-y-1">
      <h1 className="font-display text-2xl leading-tight font-bold md:text-3xl">{heading}</h1>
      <p className="text-sm text-muted-foreground md:text-[15px]">{intro}</p>
      {/* O resumo fala das próximas duas semanas: só quando a agenda começa hoje (sem ?date=). */}
      {startDate === today && <GenreFacts page={page} startDate={startDate} />}
    </div>
  )
}

/** Quantos eventos do estilo há nas próximas duas semanas (a primeira janela do feed), em que dias e onde. */
function GenreFacts({ page, startDate }: { page: GenrePage & { slug: GenrePageSlug }; startDate: IsoDate }) {
  const { lang } = usePageSeo()
  const { t } = useI18n()
  const { data } = useInfiniteQuery(eventsInfiniteQueryOptions(startDate))
  const facts = useMemo(
    () => listingFacts((data?.pages[0]?.events ?? []).filter((event) => matchesGenres(event.genres, [page.filter]))),
    [data, page],
  )
  if (!facts) return null
  return (
    <p className="text-sm text-muted-foreground md:text-[15px]">
      {factsText(facts, lang)}
      {facts.venues.length > 0 && (
        <>
          {' '}
          {t.listing.where} <VenueLinks venues={facts.venues} />.
        </>
      )}
    </p>
  )
}
