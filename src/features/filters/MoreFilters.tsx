import { CrosshairIcon } from '@phosphor-icons/react'
import { type ReactNode, useEffect, useId, useRef, useState } from 'react'
import { reportAction, track } from '../../analytics/track'
import { HOUR_MAX, HOUR_MIN, hourRange, type HourRange, KM_MAX, KM_MIN, PRICE_MAX } from '../../domain/eventFilter'
import { type Region, REGIONS } from '../../domain/region'
import { useI18n } from '../../i18n/useI18n'
import { ToggleChip } from '../../puniui/components/ui/chip'
import { Slider } from '../../puniui/components/ui/slider'
import { Switch } from '../../puniui/components/ui/switch'
import { requestLocation } from '../location/userLocation'
import { useEventFilter } from './useEventFilter'

/** Chip marcado na cor da marca (não é um estilo). */
const SELECTED = 'bg-primary text-primary-foreground'
/** Espera o slider parar antes de mudar a URL (cada mudança refaz a lista). */
const COMMIT_MS = 250

/** Um bloco de filtros: o título, com uma linha até o fim como nos conjuntos de estilos, e os controles. */
function Block({ title, tour, children }: { title: string; /** Nome do bloco no tour dos filtros. */ tour?: string; children: ReactNode }) {
  const id = useId()
  return (
    <div role="group" aria-labelledby={id} data-tour={tour} className="min-w-0 space-y-2">
      <div className="flex h-8 items-center gap-2">
        <h3 id={id} className="text-sm font-extrabold tracking-wide text-foreground uppercase">
          {title}
        </h3>
        <span aria-hidden="true" className="h-px flex-1 bg-border" />
      </div>
      {children}
    </div>
  )
}

/**
 * Filtros além dos estilos, abaixo deles no painel, em quatro blocos: horário e aula, preço, onde (regiões da Grande Lisboa) e distância
 * do usuário (com o switch do que é fora de Lisboa). Um por linha no celular, 2 × 2 ou lado a lado conforme a largura do painel (container query); na mesma
 * linha, slider fica com slider e switch com switch. O slider e o switch da PuniUI não recebem `data-track`: o nome
 * fica num wrapper, e a mudança é contada por `reportAction` (ver REPORTED em track.ts).
 */
export function MoreFilters() {
  const { t } = useI18n()
  const { extras, setExtras, needsLocation, location } = useEventFilter()

  return (
    <div className="@container">
      <div className="grid gap-x-6 gap-y-4 @md:grid-cols-2 @4xl:grid-cols-4">
        <Block title={t.filters.when} tour="when">
          <HoursSlider
            hours={extras.hours}
            onCommit={(hours) => {
              reportAction('filters.time', hours?.join('-') ?? 'any')
              setExtras({ hours })
            }}
          />
          <div {...track('filters.class', extras.withClass ? 'any' : 'only')}>
            <Switch
              checked={extras.withClass}
              onChange={(withClass) => {
                reportAction('filters.class', withClass ? 'only' : 'any')
                setExtras({ withClass })
              }}
              label={t.filters.withClass}
            />
          </div>
        </Block>

        <Block title={t.filters.price} tour="price">
          <PriceSlider
            maxPrice={extras.maxPrice}
            onCommit={(maxPrice) => {
              reportAction('filters.price', maxPrice ?? 'any')
              setExtras({ maxPrice })
            }}
          />
          <div {...track('filters.price-unknown', extras.hideUnknownPrice ? 'show' : 'hide')}>
            <Switch
              checked={!extras.hideUnknownPrice}
              onChange={(show) => {
                reportAction('filters.price-unknown', show ? 'show' : 'hide')
                setExtras({ hideUnknownPrice: !show })
              }}
              label={t.filters.showUnknownPrice}
            />
          </div>
        </Block>

        <RegionBlock
          regions={extras.regions}
          onToggle={(region) =>
            setExtras(({ regions }) => ({
              regions: regions.includes(region) ? regions.filter((value) => value !== region) : [...regions, region],
            }))
          }
        />

        <Block title={t.filters.distance} tour="distance">
          <DistanceSlider
            maxKm={extras.maxKm}
            onCommit={(maxKm) => {
              reportAction('filters.distance', maxKm ?? 'any')
              // A distância precisa da localização: pede na hora (só pergunta se o navegador ainda não sabe).
              if (maxKm !== undefined && location.status !== 'granted') requestLocation()
              setExtras({ maxKm })
            }}
          />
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
          <div {...track('filters.outside', extras.outside ? 'hide' : 'show')}>
            <Switch
              checked={extras.outside}
              onChange={(outside) => {
                reportAction('filters.outside', outside ? 'show' : 'hide')
                setExtras({ outside })
              }}
              label={t.filters.outside}
            />
          </div>
        </Block>
      </div>
    </div>
  )
}

/** Onde: as regiões da Grande Lisboa. Nenhuma marcada (como vem) = todas. */
function RegionBlock({ regions, onToggle }: { regions: Region[]; onToggle: (region: Region) => void }) {
  const { t } = useI18n()

  return (
    <Block title={t.filters.area} tour="area">
      <div className="flex flex-wrap gap-2">
        {REGIONS.map((region) => (
          <ToggleChip
            key={region}
            {...track('filters.area', region)}
            colorClassName={SELECTED}
            pressed={regions.includes(region)}
            onClick={() => onToggle(region)}
          >
            {t.filters.regions[region]}
          </ToggleChip>
        ))}
      </div>
    </Block>
  )
}

/**
 * Valor de um slider que aparece na hora mas só vale (muda a URL) quando ele para. `committed` é o valor da URL: se muda
 * por fora (Limpar, outro painel de filtro), o slider acompanha.
 */
function useSliderValue<T>(committed: T, onCommit: (value: T) => void) {
  const [value, setValue] = useState(committed)
  const [synced, setSynced] = useState(JSON.stringify(committed))
  if (synced !== JSON.stringify(committed)) {
    setSynced(JSON.stringify(committed))
    setValue(committed)
  }
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)
  useEffect(() => () => clearTimeout(timer.current), [])
  const change = (next: T) => {
    setValue(next)
    clearTimeout(timer.current)
    timer.current = setTimeout(() => onCommit(next), COMMIT_MS)
  }
  return [value, change] as const
}

/** Hora de início do evento, de HOUR_MIN a HOUR_MAX, com pelo menos uma hora entre as duas pontas. */
function HoursSlider({ hours, onCommit }: { hours: HourRange | undefined; onCommit: (hours: HourRange | undefined) => void }) {
  const { t } = useI18n()
  const [value, change] = useSliderValue(hours, onCommit)
  const [from, to] = value ?? [HOUR_MIN, HOUR_MAX]

  return (
    <div {...track('filters.time', value ? value.join('-') : 'any')}>
      {/* O texto do Slider mostra só as duas horas; aqui, as pontas abertas: "A partir das 18h", "Até 22h". */}
      <div className="mb-1 flex items-baseline justify-between gap-3 text-sm text-muted-foreground">
        <span>{t.filters.startTime}</span>
        <span>{t.filters.hours(from === HOUR_MIN ? undefined : from, to === HOUR_MAX ? undefined : to)}</span>
      </div>
      <Slider
        label={t.filters.startTime}
        hideLabel
        thumbLabels={[t.filters.from, t.filters.until]}
        min={HOUR_MIN}
        max={HOUR_MAX}
        step={1}
        value={[from, to]}
        formatValue={t.filters.hour}
        valueLabelDisplay="off"
        className="max-w-none"
        onChange={([nextFrom, nextTo]: [number, number]) => {
          if (nextFrom < nextTo) change(hourRange(nextFrom, nextTo))
        }}
      />
    </div>
  )
}

/** Preço máximo de 0 (só grátis ou contribuição voluntária) a PRICE_MAX (qualquer valor), no Slider da PuniUI. */
function PriceSlider({ maxPrice, onCommit }: { maxPrice: number | undefined; onCommit: (maxPrice: number | undefined) => void }) {
  const { t } = useI18n()
  const [value, change] = useSliderValue(maxPrice, onCommit)
  const toMax = (next: number) => (next >= PRICE_MAX ? undefined : next)

  return (
    <div {...track('filters.price', value ?? 'any')}>
      <Slider
        label={<span className="font-normal text-muted-foreground">{t.filters.maxPrice}</span>}
        min={0}
        max={PRICE_MAX}
        step={1}
        value={value ?? PRICE_MAX}
        formatValue={(next) => t.filters.priceValue(toMax(next))}
        valueLabelDisplay="off"
        className="max-w-none"
        onChange={(next: number) => change(toMax(next))}
      />
    </div>
  )
}

/** Distância máxima do usuário, de KM_MIN a KM_MAX (qualquer distância). */
function DistanceSlider({ maxKm, onCommit }: { maxKm: number | undefined; onCommit: (maxKm: number | undefined) => void }) {
  const { t } = useI18n()
  const [value, change] = useSliderValue(maxKm, onCommit)
  const toMax = (next: number) => (next >= KM_MAX ? undefined : next)

  return (
    <div {...track('filters.distance', value ?? 'any')}>
      <Slider
        label={<span className="font-normal text-muted-foreground">{t.filters.maxDistance}</span>}
        min={KM_MIN}
        max={KM_MAX}
        step={1}
        value={value ?? KM_MAX}
        formatValue={(next) => t.filters.distanceValue(toMax(next))}
        valueLabelDisplay="off"
        className="max-w-none"
        onChange={(next: number) => change(toMax(next))}
      />
    </div>
  )
}
