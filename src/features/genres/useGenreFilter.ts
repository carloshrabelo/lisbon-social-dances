import { useCallback, useMemo } from 'react'
import { useLocation, useNavigate } from 'react-router'
import { GENRES_PARAM, type GenreFilterValue, genresToParam, toggleFilter, toSearchString } from '../../domain/genreFilter'
import { useLiveLocation } from '../../hooks/useLiveLocation'
import { useI18n } from '../../i18n/useI18n'
import { isListingPath, listingLocation, selectedGenres } from './listingLocation'

/**
 * Filtro de gêneros na URL. Acumulativo: cada gênero marcado soma ao filtro e um evento aparece se tiver
 * qualquer um deles. Na agenda, um estilo só leva à página dele (/bachata/) e limpar volta para / (ver
 * listingLocation); nas outras rotas (evento aberto, mapa), o filtro fica em ?genres=salsa,zouk.
 */
export function useGenreFilter() {
  const { pathname, search } = useLocation()
  const navigate = useNavigate()
  const liveLocation = useLiveLocation()
  const { locale } = useI18n()

  const selected = useMemo(() => selectedGenres(pathname, search), [pathname, search])

  const update = useCallback(
    (change: (selected: GenreFilterValue[]) => GenreFilterValue[]) => {
      const { pathname, search } = liveLocation()
      const genres = change([...selectedGenres(pathname, search)])
      let target: { pathname: string; search: string }
      if (isListingPath(pathname)) target = listingLocation(genres, pathname, search, locale)
      else {
        const params = new URLSearchParams(search)
        const value = genresToParam(genres)
        if (value) params.set(GENRES_PARAM, value)
        else params.delete(GENRES_PARAM)
        target = { pathname, search: toSearchString(params) }
      }
      // Filtro não cria entrada no histórico nem rola a página.
      void navigate(target, { replace: true, preventScrollReset: true })
    },
    [navigate, liveLocation, locale],
  )

  const toggle = useCallback((genre: GenreFilterValue) => update((selected) => toggleFilter(selected, genre)), [update])

  /** Marca todos os valores do grupo; se já estão todos marcados, desmarca o grupo. */
  const toggleAll = useCallback(
    (values: readonly GenreFilterValue[]) => {
      update((selected) =>
        values.every((value) => selected.includes(value))
          ? selected.filter((value) => !values.includes(value))
          : [...selected, ...values.filter((value) => !selected.includes(value))],
      )
    },
    [update],
  )

  const clear = useCallback(() => {
    update(() => [])
  }, [update])

  return { selected, toggle, toggleAll, clear }
}
