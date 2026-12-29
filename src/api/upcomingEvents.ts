import { queryOptions } from '@tanstack/react-query'
import type { DanceEvent } from '../domain/event'
import { withPageSlugs } from '../domain/series'
import { addDays, agendaToday, type IsoDate } from '../lib/dates'
import { loadEvents } from './loadEvents'
import { queryClient } from './queryClient'

/** Quantos dias à frente as páginas de local e o guia mostram (o texto delas diz "quatro semanas"). */
export const UPCOMING_DAYS = 28

/** Tempo máximo que a página espera pelos eventos antes de abrir sem eles. */
const MAX_WAIT_MS = 3000

/** Eventos de hoje às próximas quatro semanas (páginas de local e guia). */
export const upcomingQueryOptions = (today: IsoDate = agendaToday()) =>
  queryOptions({
    queryKey: ['upcoming', today],
    queryFn: async ({ signal }): Promise<DanceEvent[]> =>
      withPageSlugs(await loadEvents(today, addDays(today, UPCOMING_DAYS), signal), today),
    staleTime: 10 * 60_000,
  })

/**
 * Espera os eventos (até 3 s) antes de abrir a página: numa visita direta, o retrato do HTML continua na tela em
 * vez de piscar para um estado de carregamento. Se demorar ou falhar, a página abre e a query segue sozinha.
 */
export async function upcomingLoader() {
  const timeout = new Promise<void>((resolve) => setTimeout(resolve, MAX_WAIT_MS))
  await Promise.race([queryClient.ensureQueryData(upcomingQueryOptions()).catch(() => undefined), timeout])
  return null
}
