import { useCallback, useMemo } from 'react'
import { useLocation, useNavigate } from 'react-router'
import type { DanceEvent } from '../../domain/event'
import { activeFilterCount, type EventFilters, FILTER_PARAMS, matchesFilters, parseFilters, writeFilters } from '../../domain/eventFilter'
import { GENRES_PARAM, type GenreFilterValue, matchesGenres, toSearchString } from '../../domain/genreFilter'
import { useI18n } from '../../i18n/useI18n'
import { isListingPath, listingLocation, selectedGenres } from '../genres/listingLocation'
import { useNow } from '../../hooks/useNow'
import { distanceKm } from '../location/distance'
import { useUserLocation } from '../location/userLocation'

/** Filtro completo da agenda e do mapa: estilos e os outros filtros (horário, preço, distância, aula). */
export type FeedFilter = {
  genres: readonly GenreFilterValue[]
  extras: EventFilters
  /** Estilos marcados + outros filtros ligados (o número no botão de filtros). */
  activeCount: number
  /** Muda quando o filtro muda (recomeça a contagem da busca automática). */
  key: string
  matches: (event: DanceEvent) => boolean
}

/**
 * Lê os filtros da URL (os estilos: a página de estilo e/ou ?genres=, ver listingLocation; e os de
 * src/domain/eventFilter.ts) e monta o teste de cada evento, com a hora atual (filtro "Agora", atualizado a cada
 * minuto) e a localização do usuário (raio em km).
 *
 * Os outros filtros ficam só na query (?now, ?time, ?price, ?noprice, ?near, ?class) e não mudam a página: em
 * /bachata/?price=10 continua a página de Bachata. O canonical é sempre o da página (agenda ou estilo), sem a query
 * (DanceHead), então nenhuma combinação de filtros vira URL indexável.
 */
export function useEventFilter() {
  const { pathname, search } = useLocation()
  const navigate = useNavigate()
  const location = useUserLocation()
  const userCoords = location.status === 'granted' ? location.coords : undefined
  const clock = useNow()
  const { locale } = useI18n()

  const { genres, extras } = useMemo(() => {
    return { genres: selectedGenres(pathname, search), extras: parseFilters(new URLSearchParams(search)) }
  }, [pathname, search])
  // O relógio só entra no filtro quando "Agora" está ligado (senão, nada muda a cada minuto).
  const now = extras.now ? clock : 0

  const filter = useMemo((): FeedFilter => {
    const context = { now, userCoords, distanceKm }
    return {
      genres,
      extras,
      activeCount: genres.length + activeFilterCount(extras),
      key: `${genres.join(',')}|${JSON.stringify(extras)}|${userCoords ? `${userCoords.lat},${userCoords.lng}` : ''}|${now}`,
      matches: (event) => matchesGenres(event.genres, genres) && matchesFilters(event, extras, context),
    }
  }, [genres, extras, now, userCoords])

  const replaceSearch = useCallback(
    (change: (params: URLSearchParams) => void) => {
      const params = new URLSearchParams(search)
      change(params)
      // Filtro não cria entrada no histórico nem rola a página.
      void navigate({ pathname, search: toSearchString(params) }, { replace: true, preventScrollReset: true })
    },
    [navigate, pathname, search],
  )

  const setExtras = useCallback(
    (change: Partial<EventFilters>) => replaceSearch((params) => writeFilters(params, { ...extras, ...change })),
    [extras, replaceSearch],
  )

  /** Desliga tudo: estilos e outros filtros. Numa página de estilo, volta para a agenda (/ ou /en/). */
  const clearAll = useCallback(() => {
    const params = new URLSearchParams(search)
    for (const name of FILTER_PARAMS) params.delete(name)
    let target: { pathname: string; search: string }
    if (isListingPath(pathname)) target = listingLocation([], pathname, toSearchString(params), locale)
    else {
      params.delete(GENRES_PARAM)
      target = { pathname, search: toSearchString(params) }
    }
    void navigate(target, { replace: true, preventScrollReset: true })
  }, [navigate, pathname, search, locale])

  /** Raio em km escolhido, mas sem a localização do usuário: o filtro ainda não vale. */
  const needsLocation = (extras.area === '5' || extras.area === '15') && !userCoords

  return { ...filter, filter, setExtras, clearAll, needsLocation, location }
}
