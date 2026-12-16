import { CrosshairIcon } from '@phosphor-icons/react'
import { type ReactNode, useEffect, useId, useRef, useState } from 'react'
import { track } from '../../analytics/track'
import { AREAS, PRICE_MAX, TIME_SLOTS } from '../../domain/eventFilter'
import { useI18n } from '../../i18n/useI18n'
import { ToggleChip } from '../../puniui/components/ui/chip'
import { Slider } from '../../puniui/components/ui/slider'
import { Switch } from '../../puniui/components/ui/switch'
import { requestLocation } from '../location/userLocation'
import { useEventFilter } from './useEventFilter'

/** Chip marcado na cor da marca (não é um estilo). */
const SELECTED = 'bg-primary text-primary-foreground'
/** "Agora": o verde do selo dos eventos em andamento. */
const LIVE = 'bg-genre-green text-genre-green-fg'
/** Espera o slider parar antes de mudar a URL (cada mudança refaz a lista). */
const PRICE_COMMIT_MS = 250

/** Título do bloco com uma linha até o fim, como os conjuntos de estilos. */
function BlockTitle({ id, children }: { id: string; children: ReactNode }) {
  return (
    <div className="flex h-8 items-center gap-2">
      <h3 id={id} className="text-sm font-extrabold tracking-wide text-foreground uppercase">
        {children}
      </h3>
      <span aria-hidden="true" className="h-px flex-1 bg-border" />
    </div>
  )
}

/**
 * Filtros além dos estilos, abaixo deles no painel de filtros: quando (agora, faixa de horário), preço máximo (slider,
 * com o switch dos eventos sem preço), onde (raio a partir do usuário ou Margem Sul) e aula incluída.
 * Em painel largo, os blocos ficam lado a lado (container query). Componentes da PuniUI; o slider e o switch não
 * recebem `data-track`, então o rastreamento fica num wrapper (o clique sobe até ele).
 */
export function MoreFilters() {
  const { t } = useI18n()
  const { extras, setExtras, needsLocation, location } = useEventFilter()
  const ids = { when: useId(), price: useId(), area: useId(), withClass: useId() }

  return (
    <div className="@container">
      <div className="grid gap-x-6 gap-y-4 @md:grid-cols-2 @4xl:grid-cols-4">
        <div role="group" aria-labelledby={ids.when} className="min-w-0 space-y-2">
          <BlockTitle id={ids.when}>{t.filters.when}</BlockTitle>
          <div className="flex flex-wrap gap-2">
            <ToggleChip
              {...track('filters.now')}
              colorClassName={LIVE}
              pressed={extras.now}
              onClick={() => setExtras({ now: !extras.now })}
            >
              {t.filters.now}
            </ToggleChip>
            {TIME_SLOTS.map((slot) => (
              <ToggleChip
                key={slot}
                {...track('filters.time', slot)}
                colorClassName={SELECTED}
                pressed={extras.times.includes(slot)}
                onClick={() =>
                  setExtras({
                    times: extras.times.includes(slot) ? extras.times.filter((value) => value !== slot) : [...extras.times, slot],
                  })
                }
              >
                {t.filters.time[slot]}
              </ToggleChip>
            ))}
          </div>
        </div>

        <div role="group" aria-labelledby={ids.price} className="min-w-0 space-y-2">
          <BlockTitle id={ids.price}>{t.filters.price}</BlockTitle>
          <PriceSlider maxPrice={extras.maxPrice} onCommit={(maxPrice) => setExtras({ maxPrice })} />
          <div {...track('filters.price-unknown', extras.hideUnknownPrice ? 'show' : 'hide')}>
            <Switch
              checked={!extras.hideUnknownPrice}
              onChange={(show) => setExtras({ hideUnknownPrice: !show })}
              label={t.filters.showUnknownPrice}
            />
          </div>
        </div>

        <div role="group" aria-labelledby={ids.area} className="min-w-0 space-y-2">
          <BlockTitle id={ids.area}>{t.filters.area}</BlockTitle>
          <div className="flex flex-wrap gap-2">
            {AREAS.map((area) => (
              <ToggleChip
                key={area}
                {...track('filters.area', area)}
                colorClassName={SELECTED}
                pressed={extras.area === area}
                onClick={() => {
                  const next = extras.area === area ? undefined : area
                  // O raio precisa da localização: pede na hora (só pergunta se o navegador ainda não sabe).
                  if (next === '5' || next === '15') requestLocation()
                  setExtras({ area: next })
                }}
              >
                {t.filters.areas[area]}
              </ToggleChip>
            ))}
          </div>
          {needsLocation && (
            <div role="status" className="space-y-1 text-sm text-muted-foreground">
              <p>
                {location.status === 'denied'
                  ? t.location.denied
                  : location.status === 'pending'
                    ? t.location.locating
                    : t.filters.needsLocation}
              </p>
              {location.status !== 'pending' && location.status !== 'denied' && (
                <button
                  type="button"
                  {...track('filters.location')}
                  onClick={requestLocation}
                  className="-mx-2 inline-flex min-h-11 cursor-pointer items-center gap-1.5 rounded-lg px-2 font-semibold text-primary-ink hover:bg-muted focus-visible:outline-2 focus-visible:outline-primary"
                >
                  <CrosshairIcon className="size-4" aria-hidden="true" />
                  {t.filters.useLocation}
                </button>
              )}
            </div>
          )}
        </div>

        <div role="group" aria-labelledby={ids.withClass} className="min-w-0 space-y-2">
          <BlockTitle id={ids.withClass}>{t.filters.classTitle}</BlockTitle>
          <div className="flex flex-wrap gap-2">
            <ToggleChip
              {...track('filters.class')}
              colorClassName={SELECTED}
              pressed={extras.withClass}
              onClick={() => setExtras({ withClass: !extras.withClass })}
            >
              {`🎓 ${t.filters.withClass}`}
            </ToggleChip>
          </div>
        </div>
      </div>
    </div>
  )
}

/**
 * Preço máximo de 0 (só grátis ou contribuição voluntária) a PRICE_MAX (qualquer valor), no Slider da PuniUI. O valor
 * aparece na hora; a URL muda quando o slider para.
 */
function PriceSlider({ maxPrice, onCommit }: { maxPrice: number | undefined; onCommit: (maxPrice: number | undefined) => void }) {
  const { t } = useI18n()
  const [value, setValue] = useState(maxPrice ?? PRICE_MAX)
  // Valor de fora (Limpar, outro painel de filtro): o slider acompanha.
  const [synced, setSynced] = useState(maxPrice)
  if (synced !== maxPrice) {
    setSynced(maxPrice)
    setValue(maxPrice ?? PRICE_MAX)
  }
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)
  useEffect(() => () => clearTimeout(timer.current), [])

  const toMax = (next: number) => (next >= PRICE_MAX ? undefined : next)

  return (
    <div {...track('filters.price', value >= PRICE_MAX ? 'any' : value)}>
      <Slider
        label={<span className="font-normal text-muted-foreground">{t.filters.maxPrice}</span>}
        min={0}
        max={PRICE_MAX}
        step={1}
        value={value}
        formatValue={(next) => t.filters.priceValue(toMax(next))}
        valueLabelDisplay="off"
        className="max-w-none"
        onChange={(next: number) => {
          setValue(next)
          clearTimeout(timer.current)
          timer.current = setTimeout(() => onCommit(toMax(next)), PRICE_COMMIT_MS)
        }}
      />
    </div>
  )
}
