import { ArrowsClockwiseIcon, GpsFixIcon } from '@phosphor-icons/react'
import { Button } from '../../puniui/components/ui/button'
import { requestLocation, useUserLocation } from './userLocation'
import { useI18n } from '../../i18n/useI18n'
import { track } from '../../analytics/track'

/**
 * Liga as distâncias nos cards (e a posição no mapa). Só pede a localização quando clicado.
 * `compact`: botão pequeno, no topo da lista (celular e tablet); senão ocupa a largura (sidebar).
 */
export function LocationControl({ compact = false }: { compact?: boolean }) {
  const location = useUserLocation()
  const { t } = useI18n()

  switch (location.status) {
    case 'granted':
      return (
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <GpsFixIcon className="size-5 shrink-0 text-primary-ink" aria-hidden="true" />
          <span className="flex-1">{t.location.active}</span>
          <button
            type="button"
            {...track('location.request')}
            onClick={requestLocation}
            aria-label={t.location.refresh}
            title={t.location.refresh}
            className="-my-2 -mr-2 inline-flex size-11 cursor-pointer items-center justify-center rounded-lg hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-primary"
          >
            <ArrowsClockwiseIcon className="size-4" aria-hidden="true" />
          </button>
        </div>
      )
    case 'denied':
      return (
        <p role="status" className="text-sm text-muted-foreground">
          {t.location.denied}
        </p>
      )
    default:
      return (
        <div className="space-y-1">
          <Button
            {...track('location.request')}
            variant="secondary"
            className={compact ? 'h-9 px-3 text-xs' : 'w-full'}
            onClick={() => {
              requestLocation()
            }}
            disabled={location.status === 'pending'}
            startIcon={<GpsFixIcon className="size-5" aria-hidden="true" />}
          >
            {location.status === 'pending' ? t.location.locating : t.location.show}
          </Button>
          {location.status === 'unavailable' && (
            <p role="status" className="text-sm text-muted-foreground">
              {t.location.unavailable}
            </p>
          )}
        </div>
      )
  }
}
