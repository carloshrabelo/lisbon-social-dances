import { useCallback, useMemo } from 'react'
import { useLocation, useNavigate } from 'react-router'
import { GENRES_PARAM, type GenreFilterValue, genresToParam, toggleFilter, toSearchString } from '../../domain/genreFilter'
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
  const { locale } = useI18n()

  const selected = useMemo(() => selectedGenres(pathname, search), [pathname, search])

  const update = useCallback(
    (genres: GenreFilterValue[]) => {
      let target: { pathname: string; search: string }
      if (isListingPath(pathname)) target = listingLocation(genres, pathname, search, locale)
      else {
        const params = new URLSearchParams(search)
        const value = genresToParam(genres)
        if (value) params.set(GENRES_PARAM, value)
        else params.delete(GENRES_PARAM)
        target = { pathname, search: toSearchString(params) }
      }
      // Filtro não cria entrada no histórico nem rola a página. flushSync: a tela muda junto com a URL (sem ele, um
      // segundo toque rápido num aparelho lento partia do filtro antigo e se perdia).
      void navigate(target, { replace: true, preventScrollReset: true, flushSync: true })
    },
    [navigate, pathname, search, locale],
  )

  const toggle = useCallback((genre: GenreFilterValue) => update(toggleFilter(selected, genre)), [selected, update])

  /** Marca todos os valores do grupo; se já estão todos marcados, desmarca o grupo. */
  const toggleAll = useCallback(
    (values: readonly GenreFilterValue[]) => {
      const allSelected = values.every((value) => selected.includes(value))
      update(
        allSelected
          ? selected.filter((value) => !values.includes(value))
          : [...selected, ...values.filter((value) => !selected.includes(value))],
      )
    },
    [selected, update],
  )

  const clear = useCallback(() => {
    update([])
  }, [update])

  return { selected, toggle, toggleAll, clear }
}
