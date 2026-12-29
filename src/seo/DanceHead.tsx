import { useInfiniteQuery } from '@tanstack/react-query'
import { useMemo } from 'react'
import { useLocation } from 'react-router'
import type { IsoDate } from '../lib/dates'
import { eventsInfiniteQueryOptions, flattenEvents } from '../api/queries'
import { type GenreFilterValue, matchesGenres } from '../domain/genreFilter'
import { genrePageAt, genrePageFor } from '../domain/genrePages'
import { useEventBySlug } from '../features/events/useEventBySlug'
import { splitLocalePath } from '../i18n/localePath'
import { eventHead, genreHead, homeHead } from './pageHeads'
import { usePageSeo } from './usePageSeo'
import { siteUrl, useDocumentHead } from './useDocumentHead'
import { alternatesOf, pageUrl } from './urls'

/** Quantos eventos entram na lista estruturada da agenda e das páginas de estilo. */
const LIST_SIZE = 20

/**
 * <head> da página Dança, no idioma da URL (ver usePageSeo):
 * - agenda: o site, a organização e a lista dos próximos eventos em JSON-LD;
 * - página de estilo (/bachata/): título e descrição do estilo, e a lista dos próximos eventos dele;
 * - evento aberto: título, descrição e Schema.org DanceEvent dele.
 * Data e outros filtros na query não mudam a URL canônica; um estilo sem página própria (Salsa Cubana) aponta
 * para a página do estilo dele, e vários estilos, para a agenda.
 */
export function DanceHead({
  startDate,
  selectedSlug,
  genres,
}: {
  startDate: IsoDate
  selectedSlug: string | null
  genres: readonly GenreFilterValue[]
}) {
  const { lang, t } = usePageSeo()
  const { pathname } = useLocation()
  const { data } = useInfiniteQuery(eventsInfiniteQueryOptions(startDate))
  const event = useEventBySlug(startDate, selectedSlug)
  const page = genrePageAt(splitLocalePath(pathname).path) ?? (genres.length === 1 ? genrePageFor(genres[0]) : undefined)
  const upcoming = useMemo(
    () =>
      flattenEvents(data?.pages ?? [])
        .filter((item) => !page || matchesGenres(item.genres, [page.filter]))
        .slice(0, LIST_SIZE),
    [data, page],
  )

  const context = { siteUrl: siteUrl(), lang }
  let head
  // Aberto no link fixo de uma série: o canonical é ele, também quando mostra a última edição (que já passou).
  const onSeriesPage = !!event?.series && splitLocalePath(pathname).path.includes(`/event/${event.series}`)
  if (selectedSlug && event) head = eventHead(context, onSeriesPage ? { ...event, slug: event.series! } : event)
  else if (selectedSlug && event === null) {
    // Evento que não existe mais (ou fora das datas carregadas): não indexar; aponta para a agenda.
    head = {
      title: t.seo.eventNotFoundTitle,
      description: t.seo.homeDescription,
      canonical: pageUrl(siteUrl(), '', lang),
      alternates: alternatesOf(siteUrl(), ''),
      lang,
      noindex: true,
    }
  } else if (page) head = genreHead(context, page, upcoming)
  else head = homeHead(context, upcoming)

  useDocumentHead(head)
  return null
}
