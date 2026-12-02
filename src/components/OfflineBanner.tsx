import { CloudSlashIcon } from '@phosphor-icons/react'
import { useInfiniteQuery } from '@tanstack/react-query'
import { eventsInfiniteQueryOptions } from '../api/queries'
import { formatDateTime } from '../features/events/format'
import { useI18n } from '../i18n/useI18n'
import type { IsoDate } from '../lib/dates'
import { useOnline } from '../lib/useOnline'

/**
 * Sem internet: avisa que a agenda/mapa mostram os eventos salvos no aparelho e de quando eles são
 * (a última atualização da janela atual). Some sozinho quando a conexão volta.
 */
export function OfflineBanner({ startDate, className = '' }: { startDate: IsoDate; className?: string }) {
  const online = useOnline()
  const { t, locale } = useI18n()
  const { data, dataUpdatedAt } = useInfiniteQuery(eventsInfiniteQueryOptions(startDate))
  if (online) return null

  const saved = data && dataUpdatedAt > 0
  return (
    <p
      role="status"
      className={`flex items-center gap-2 rounded-2xl border-2 border-b-4 border-genre-yellow bg-genre-yellow/15 px-4 py-3 text-sm font-semibold ${className}`}
    >
      <CloudSlashIcon className="size-5 shrink-0" aria-hidden="true" />
      {saved ? t.feed.offlineSaved(formatDateTime(new Date(dataUpdatedAt), locale)) : t.feed.offlineEmpty}
    </p>
  )
}
