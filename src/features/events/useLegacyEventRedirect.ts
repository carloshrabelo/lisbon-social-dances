import { useEffect } from 'react'
import { useLocation, useNavigate } from 'react-router'
import type { IsoDate } from '../../lib/dates'
import { GENRES_PARAM, genresToParam, toSearchString } from '../../domain/genreFilter'
import { pageSlugOf } from '../../domain/series'
import { selectedGenres } from '../genres/listingLocation'
import { useEventBySlug } from './useEventBySlug'
import { useLocalizedPath } from '../../i18n/useLocalizedPath'
import { eventPath, LEGACY_EVENT_PARAM } from './useSelectedEvent'

/**
 * Links compartilhados antes das páginas por evento (?event=<id do Google>): assim que o evento
 * carrega, troca para /event/<slug>/ (sem novo item no histórico). Sem evento, só limpa o parâmetro.
 * O loader já levou /?event=…&genres=salsa para /salsa/?event=…: o estilo da página volta para o ?genres= do
 * evento, como no link original.
 */
export function useLegacyEventRedirect(startDate: IsoDate) {
  const location = useLocation()
  const navigate = useNavigate()
  const localized = useLocalizedPath()
  const legacyId = new URLSearchParams(location.search).get(LEGACY_EVENT_PARAM)
  const event = useEventBySlug(startDate, legacyId, 'id')

  useEffect(() => {
    if (!legacyId || event === undefined) return
    const params = new URLSearchParams(location.search)
    params.delete(LEGACY_EVENT_PARAM)
    if (!event) {
      // Sem evento: fica na mesma página (agenda ou estilo), só sem o parâmetro.
      void navigate({ pathname: location.pathname, search: toSearchString(params) }, { replace: true })
      return
    }
    const genres = genresToParam(selectedGenres(location.pathname, location.search))
    if (genres) params.set(GENRES_PARAM, genres)
    void navigate({ pathname: localized(eventPath(pageSlugOf(event))), search: toSearchString(params) }, { replace: true })
  }, [legacyId, event, location.pathname, location.search, navigate, localized])
}
