import { useCallback } from 'react'
import { useLocation, useNavigate } from 'react-router'
import { GENRES_PARAM, genresToParam, toSearchString } from '../../domain/genreFilter'
import { genrePageAt } from '../../domain/genrePages'
import { splitLocalePath } from '../../i18n/localePath'
import { useI18n } from '../../i18n/useI18n'
import { useLocalizedPath } from '../../i18n/useLocalizedPath'
import { listingLocation, selectedGenres } from '../genres/listingLocation'

/** Parâmetro antigo (?event=<id do Google>), ainda aceito em links compartilhados antes. */
export const LEGACY_EVENT_PARAM = 'event'

/** /event/<slug>/ (ou /en/event/<slug>/) → slug */
export function slugFromPath(pathname: string): string | null {
  const match = splitLocalePath(pathname).path.match(/^\/event\/([^/]+)\/?$/)
  return match ? decodeURIComponent(match[1]) : null
}

/** Caminho do evento dentro do app (sem o basename). Com barra final, como no GitHub Pages. */
export const eventPath = (slug: string) => `/event/${encodeURIComponent(slug)}/`

type OpenedState = { openedFromList?: boolean } | null

/**
 * Evento aberto nos detalhes, guardado no caminho da URL (/event/<slug>/): link compartilhável,
 * página estática gerada no build (SEO) e o "voltar" do navegador fecha o drawer.
 * Filtros e data (?genres=, ?date=) continuam na query: aberto numa página de estilo (/bachata/), o estilo vai
 * para o ?genres= (a agenda atrás continua filtrada) e, ao fechar, volta a ser a página dele.
 */
export function useSelectedEvent() {
  const location = useLocation()
  const navigate = useNavigate()
  const localized = useLocalizedPath()
  const { locale } = useI18n()
  const selectedSlug = slugFromPath(location.pathname)

  const searchWithoutLegacy = useCallback(() => {
    const params = new URLSearchParams(location.search)
    params.delete(LEGACY_EVENT_PARAM)
    const page = genrePageAt(splitLocalePath(location.pathname).path)
    if (page) params.set(GENRES_PARAM, genresToParam(selectedGenres(location.pathname, location.search)))
    return toSearchString(params)
  }, [location.pathname, location.search])

  const open = useCallback(
    (slug: string) => {
      const alreadyOpen = selectedSlug !== null
      // Trocar de um evento para outro não empilha histórico.
      void navigate(
        { pathname: localized(eventPath(slug)), search: searchWithoutLegacy() },
        {
          replace: alreadyOpen,
          preventScrollReset: true,
          state: { openedFromList: alreadyOpen ? (location.state as OpenedState)?.openedFromList : true },
        },
      )
    },
    [navigate, searchWithoutLegacy, selectedSlug, location.state, localized],
  )

  const close = useCallback(() => {
    if ((location.state as OpenedState)?.openedFromList) void navigate(-1)
    else {
      // A agenda com os mesmos estilos: a página do estilo, se for um só.
      const target = listingLocation(selectedGenres(location.pathname, location.search), location.pathname, searchWithoutLegacy(), locale)
      void navigate(target, { replace: true, preventScrollReset: true })
    }
  }, [navigate, searchWithoutLegacy, location.state, location.pathname, location.search, locale])

  return { selectedSlug, open, close }
}
