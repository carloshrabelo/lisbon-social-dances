import { type LoaderFunctionArgs, replace } from 'react-router'
import { toDanceEvent } from '../domain/event'
import { canonicalGenresSearch, GENRES_PARAM, toSearchString } from '../domain/genreFilter'
import { isListingPath, listingLocation, selectedGenres } from '../features/genres/listingLocation'
import { localeForPath } from '../i18n/locale'
import { slugDate } from '../domain/slug'
import { nextOccurrence } from '../domain/series'
import { WINDOW_DAYS } from './config'
import { addDays, agendaToday, type IsoDate, isIsoDate, lisbonDate } from '../lib/dates'
import { seedInitialEvents } from './initialEvents'
import { findCurrentEdition } from './nextOccurrence'
import { seedSwrEvents } from './swrEvents'
import { eventsInfiniteQueryOptions } from './queries'
import { queryClient } from './queryClient'

export type EventsLoaderData = {
  /** Primeiro dia do feed (?date= ou o "hoje" da agenda). */
  startDate: IsoDate
  /** "Hoje" da agenda para os atalhos (Lisboa; até as 05:00 ainda é o dia anterior, ver agendaToday). */
  today: IsoDate
}

/**
 * Começa a buscar a primeira janela sem esperar por ela: a página abre na hora
 * e as áreas que dependem dos eventos mostram skeleton (Suspense).
 */
export function eventsLoader({ request, params }: LoaderFunctionArgs): EventsLoaderData | Response | Promise<EventsLoaderData | Response> {
  const url = new URL(request.url)
  const path = appPath(url.pathname)

  // Agenda e páginas de estilo: o filtro com um estilo só mora na página dele (/?genres=bachata → /bachata/,
  // também nos links antigos), e a página de estilo com outros estilos no ?genres= volta para a agenda.
  if (isListingPath(path)) {
    const target = listingLocation(selectedGenres(path, url.search), path, url.search, localeForPath(path))
    const samePath = target.pathname.replace(/\/$/, '') === path.replace(/\/$/, '')
    const sameGenres = (new URLSearchParams(target.search).get(GENRES_PARAM) ?? '') === (url.searchParams.get(GENRES_PARAM) ?? '')
    if (!samePath || !sameGenres || url.searchParams.getAll(GENRES_PARAM).length > 1) return replace(`${target.pathname}${target.search}`)
  }

  // ?genres= fora do formato canônico (caixa alta, acento, inválidos): troca a URL, sem novo item no histórico.
  const canonical = canonicalGenresSearch(url.searchParams)
  if (canonical) return replace(`${path}${toSearchString(canonical)}`)

  const param = url.searchParams.get('date')
  // Até as 05:00, "hoje" ainda é o dia anterior (ver agendaToday).
  const today = agendaToday()
  const startDate = isIsoDate(param) ? param : today

  // Link direto para um evento fora da primeira janela (ex.: semana que vem, ou já passou):
  // o feed começa no dia do evento, para ele estar entre os carregados.
  const day = typeof params.slug === 'string' ? slugDate(params.slug) : undefined
  if (day && !isIsoDate(param) && !inFirstWindow(day, startDate) && !isCached(startDate, params.slug!)) {
    url.searchParams.set('date', day)
    return replace(`${path}${toSearchString(url.searchParams)}`)
  }

  // Primeira janela embutida no HTML (build): os cards aparecem sem esperar a API, que atualiza em seguida.
  seedInitialEvents(queryClient, startDate)
  const loaded = queryClient.prefetchInfiniteQuery(eventsInfiniteQueryOptions(startDate))
  // Eventos de até 2 horas atrás (cron): aparecem antes da API, que os substitui quando responder.
  void seedSwrEvents(queryClient, startDate)

  // Link fixo de uma série (/event/forro-da-liberdade/): quase sempre a próxima edição está na primeira janela. Se
  // não está nos dados que já chegaram, procura o dia dela, e o feed começa nele quando cai mais à frente (mensais) ou já
  // passou (sem próxima marcada, o link fica na última).
  const series = params.slug
  if (series && !day && !isIsoDate(param) && !cachedOccurrence(startDate, series, today)) {
    return findCurrentEdition(series, today).then(async (event) => {
      const editionDay = event && lisbonDate(event.start)
      if (!editionDay || inFirstWindow(editionDay, startDate)) return { startDate, today }
      // Já passou: antes de ficar nela, confere nos calendários se marcaram a próxima depois do cache (que é diário).
      if (editionDay < today) {
        await loaded
        if (cachedOccurrence(startDate, series, today)) return { startDate, today }
      }
      url.searchParams.set('date', editionDay)
      return replace(`${path}${toSearchString(url.searchParams)}`)
    })
  }

  return { startDate, today }
}

/** Caminho sem o basename do deploy (hoje "/", na raiz do domínio), como o router espera. */
function appPath(pathname: string): string {
  const base = import.meta.env.BASE_URL.replace(/\/$/, '')
  return (base && pathname.startsWith(base) ? pathname.slice(base.length) : pathname) || '/'
}

const inFirstWindow = (day: IsoDate, startDate: IsoDate) => day >= startDate && day < addDays(startDate, WINDOW_DAYS)

/** A próxima edição da série já está no feed em cache? */
function cachedOccurrence(startDate: IsoDate, series: string, today: IsoDate) {
  const data = queryClient.getQueryData(eventsInfiniteQueryOptions(startDate).queryKey)
  return nextOccurrence(data?.pages.flatMap((page) => page.items.map(toDanceEvent)) ?? [], series, today)
}

/** O evento já está no feed em cache (ex.: aberto pela lista depois de rolar algumas semanas)? */
function isCached(startDate: IsoDate, slug: string): boolean {
  const data = queryClient.getQueryData(eventsInfiniteQueryOptions(startDate).queryKey)
  return !!data?.pages.some((page) => page.items.some((item) => toDanceEvent(item).slug === slug))
}
