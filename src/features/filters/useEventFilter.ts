import { useCallback, useMemo } from 'react'
import { useLocation, useNavigate } from 'react-router'
import type { DanceEvent } from '../../domain/event'
import {
  activeFilterCount,
  type EventFilters,
  FILTER_PARAMS,
  isDefault,
  matchesFilters,
  parseFilters,
  writeFilters,
} from '../../domain/eventFilter'
import { GENRES_PARAM, type GenreFilterValue, matchesGenres, toSearchString } from '../../domain/genreFilter'
import { useLiveLocation } from '../../hooks/useLiveLocation'
import { useI18n } from '../../i18n/useI18n'
import { isListingPath, listingLocation, selectedGenres } from '../genres/listingLocation'
import { distanceKm } from '../location/distance'
import { useUserLocation } from '../location/userLocation'

/** Filtro completo da agenda e do mapa: estilos e os outros filtros (horário, preço, distância, aula). */
export type FeedFilter = {
  genres: readonly GenreFilterValue[]
  extras: EventFilters
  /** Estilos marcados + outros filtros ligados (o número no botão de filtros). */
  activeCount: number
  /** Fora os estilos, nada além do padrão (que só esconde o que é fora de Lisboa) filtra. */
  onlyGenres: boolean
  /** Há algo diferente do padrão para o "Limpar" desfazer. */
  canClear: boolean
  /** Muda quando o filtro muda (recomeça a contagem da busca automática). */
  key: string
  matches: (event: DanceEvent) => boolean
  /** Só ficou de fora por ser longe da Grande Lisboa (o botão "+N fora de Lisboa" do mapa). */
  hiddenOutside: (event: DanceEvent) => boolean
}

/**
 * Lê os filtros da URL (os estilos: a página de estilo e/ou ?genres=, ver listingLocation; e os de
 * src/domain/eventFilter.ts) e monta o teste de cada evento com a localização do usuário (distância).
 *
 * Os outros filtros ficam só na query (?time, ?price, ?noprice, ?where, ?near, ?outside, ?class) e não mudam a página: em
 * /bachata/?price=10 continua a página de Bachata. O canonical é sempre o da página (agenda ou estilo), sem a query
 * (DanceHead), então nenhuma combinação de filtros vira URL indexável.
 */
export function useEventFilter() {
  const { pathname, search } = useLocation()
  const navigate = useNavigate()
  const liveLocation = useLiveLocation()
  const location = useUserLocation()
  const userCoords = location.status === 'granted' ? location.coords : undefined
  const { locale } = useI18n()

  const { genres, extras } = useMemo(() => {
    return { genres: selectedGenres(pathname, search), extras: parseFilters(new URLSearchParams(search)) }
  }, [pathname, search])

  const filter = useMemo((): FeedFilter => {
    const context = { userCoords, distanceKm }
    const matches = (event: DanceEvent) => matchesGenres(event.genres, genres) && matchesFilters(event, extras, context)
    const withOutside = { ...extras, outside: true }
    return {
      genres,
      extras,
      activeCount: genres.length + activeFilterCount(extras),
      onlyGenres: activeFilterCount(withOutside) === 0,
      canClear: genres.length > 0 || !isDefault(extras),
      key: `${genres.join(',')}|${JSON.stringify(extras)}|${userCoords ? `${userCoords.lat},${userCoords.lng}` : ''}`,
      matches,
      hiddenOutside: (event) =>
        !extras.outside && matchesGenres(event.genres, genres) && matchesFilters(event, withOutside, context) && !matches(event),
    }
  }, [genres, extras, userCoords])

  const replaceSearch = useCallback(
    (change: (params: URLSearchParams) => void) => {
      const { pathname, search } = liveLocation()
      const params = new URLSearchParams(search)
      change(params)
      // Filtro não cria entrada no histórico nem rola a página.
      void navigate({ pathname, search: toSearchString(params) }, { replace: true, preventScrollReset: true })
    },
    [navigate, liveLocation],
  )

  /** Muda alguns filtros; com uma função, a partir do valor atual (somar ou tirar uma região). */
  const setExtras = useCallback(
    (change: Partial<EventFilters> | ((extras: EventFilters) => Partial<EventFilters>)) =>
      replaceSearch((params) => {
        const extras = parseFilters(params)
        writeFilters(params, { ...extras, ...(typeof change === 'function' ? change(extras) : change) })
      }),
    [replaceSearch],
  )

  /** Volta ao padrão: estilos e outros filtros. Numa página de estilo, volta para a agenda (/ ou /en/). */
  const clearAll = useCallback(() => {
    const { pathname, search } = liveLocation()
    const params = new URLSearchParams(search)
    for (const name of FILTER_PARAMS) params.delete(name)
    let target: { pathname: string; search: string }
    if (isListingPath(pathname)) target = listingLocation([], pathname, toSearchString(params), locale)
    else {
      params.delete(GENRES_PARAM)
      target = { pathname, search: toSearchString(params) }
    }
    void navigate(target, { replace: true, preventScrollReset: true })
  }, [navigate, liveLocation, locale])

  /** Distância escolhida, mas sem a localização do usuário: o filtro ainda não vale. */
  const needsLocation = extras.maxKm !== undefined && !userCoords

  return { ...filter, filter, setExtras, clearAll, needsLocation, location }
}
