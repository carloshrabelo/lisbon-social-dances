import 'leaflet/dist/leaflet.css'
import L from 'leaflet'
import { ScanIcon } from '@phosphor-icons/react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Circle, CircleMarker, MapContainer, Marker, Popup, TileLayer, Tooltip, useMap, useMapEvent, ZoomControl } from 'react-leaflet'
import { genreColorClasses } from '../../components/ui/genreColors'
import type { DanceEvent } from '../../domain/event'
import { visibleGenres } from '../../domain/genres'
import { useResolvedTheme } from '../../theme/useResolvedTheme'
import { eventFocus, useEventFocus } from '../events/eventFocusStore'
import { formatTimeRange } from '../events/format'
import { useI18n } from '../../i18n/useI18n'
import type { Coords } from '../location/distance'
import { useUserLocation } from '../location/userLocation'
import { track, type TrackId } from '../../analytics/track'
import { applyTrackTag } from '../../lib/useTrackTags'

/** Centro de Lisboa, quando não há pinos. */
const LISBON: L.LatLngTuple = [38.7223, -9.1393]

// Tiles do OpenStreetMap: gratuitos e sem chave. No tema escuro, a classe `map-dark` inverte as cores
// (ver index.css), já que o OSM não tem versão escura sem chave.
const TILES_URL = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png'
const ATTRIBUTION = '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'

type Place = { key: string; name: string; coords: Coords; events: DanceEvent[] }

type Props = {
  events: DanceEvent[]
  onOpenEvent: (slug: string) => void
  /** Evento em foco, no lugar do aberto nos detalhes (página Mapa: o card visível no carrossel). */
  activeSlug?: string | null
  /** Espaço coberto por outros elementos em cima e embaixo do mapa, em px (enquadramento dos pinos). */
  inset?: { top: number; bottom: number }
  zoomPosition?: L.ControlPosition
  /**
   * Centrar o mapa no evento selecionado (padrão). Com `false` (página Mapa), o mapa fica sempre
   * enquadrado e a seleção só destaca o pino.
   */
  focusSelected?: boolean
  /** Filtro de distância: círculo em volta do usuário, em km. */
  radiusKm?: number
  /** Eventos fora de Lisboa: quantos o filtro escondeu e como mostrá-los; `shown`: já estão no mapa. */
  outside?: OutsideEvents
}

type OutsideEvents = { shown: boolean; hidden: number; show: () => void }

const DEFAULT_INSET = { top: 96, bottom: 40 }

/**
 * Pinos dos eventos (um por local; vários eventos no mesmo local viram um pino com contador).
 * Seleção e hover vêm do eventFocusStore (fonte única, compartilhada com a lista).
 */
export default function EventsMap({
  events,
  onOpenEvent,
  activeSlug,
  inset = DEFAULT_INSET,
  zoomPosition = 'bottomright',
  focusSelected = true,
  radiusKm,
  outside,
}: Props) {
  const { t } = useI18n()
  const theme = useResolvedTheme()
  const location = useUserLocation()
  const userCoords = location.status === 'granted' ? location.coords : undefined
  const places = useMemo(() => groupByPlace(events), [events])
  const selectedInStore = useEventFocus((state) => state.selectedSlug)
  const selectedSlug = activeSlug === undefined ? selectedInStore : activeSlug
  const selectedPlace = places.find((place) => place.events.some((event) => event.slug === selectedSlug))

  return (
    <MapContainer center={LISBON} zoom={11} zoomControl={false} className={`h-full w-full ${theme === 'dark' ? 'map-dark' : ''}`}>
      <TileLayer url={TILES_URL} attribution={ATTRIBUTION} maxZoom={19} crossOrigin />
      {/* Por padrão embaixo: em cima fica o resumo do dia. */}
      <ZoomControl position={zoomPosition} />
      <TrackZoom />
      <FitControl position={zoomPosition} label={t.map.fit} places={places} userCoords={userCoords} radiusKm={radiusKm} inset={inset} />

      <Pins places={places} selectedPlace={selectedPlace} onOpenEvent={onOpenEvent} />
      <OutsideControl
        places={places}
        userCoords={userCoords}
        radiusKm={radiusKm}
        inset={inset}
        events={outside}
        position={zoomPosition.startsWith('top') ? 'topleft' : 'bottomleft'}
      />

      {/* Área do filtro de distância, na cor do "você está aqui"; não recebe cliques (os pinos ficam por cima). */}
      {userCoords && radiusKm !== undefined && (
        <Circle
          center={[userCoords.lat, userCoords.lng]}
          radius={radiusKm * 1000}
          interactive={false}
          pathOptions={{ className: 'map-range', color: '#2563eb', weight: 2, dashArray: '6 6', fillColor: '#2563eb', fillOpacity: 0.1 }}
        />
      )}

      {userCoords && (
        <CircleMarker
          center={[userCoords.lat, userCoords.lng]}
          radius={8}
          // "Você está aqui": anel azul com centro branco, diferente dos pinos de gênero.
          pathOptions={{ color: '#2563eb', weight: 4, fillColor: '#ffffff', fillOpacity: 1 }}
        />
      )}

      <InvalidateOnResize />
      {focusSelected && selectedPlace ? (
        <FocusPlace place={selectedPlace} offsetY={(inset.bottom - inset.top) / 2} />
      ) : (
        <FitBounds places={places} userCoords={userCoords} radiusKm={radiusKm} inset={inset} lisbonOnly={!outside?.shown} />
      )}
    </MapContainer>
  )
}

/** Os botões + e − do Leaflet (fora do React) ganham o rastreamento; refeito a cada render (o controle muda de canto). */
function TrackZoom() {
  const map = useMap()
  useEffect(() => {
    const container = map.getContainer()
    const zoomIn = container.querySelector<HTMLElement>('.leaflet-control-zoom-in')
    const zoomOut = container.querySelector<HTMLElement>('.leaflet-control-zoom-out')
    if (zoomIn) applyTrackTag(zoomIn, { id: 'map.zoom-in' })
    if (zoomOut) applyTrackTag(zoomOut, { id: 'map.zoom-out' })
  })
  return null
}

/** O mapa muda de altura quando os detalhes abrem embaixo dele: o Leaflet precisa recalcular. */
function InvalidateOnResize() {
  const map = useMap()
  useEffect(() => {
    const observer = new ResizeObserver(() => map.invalidateSize())
    observer.observe(map.getContainer())
    return () => observer.disconnect()
  }, [map])
  return null
}

/**
 * Centra o mapa no local do evento aberto. `offsetY` (px) desloca o centro para baixo quando há algo
 * cobrindo a parte de baixo do mapa (o pino fica no meio da área visível).
 */
function FocusPlace({ place, offsetY = 0 }: { place: Place; offsetY?: number }) {
  const map = useMap()
  const { lat, lng } = place.coords
  useEffect(() => {
    // Espera o tamanho novo (detalhes abrindo) antes de centralizar.
    const frame = requestAnimationFrame(() => {
      map.invalidateSize()
      const zoom = Math.max(map.getZoom(), 15)
      const center = map.unproject(map.project([lat, lng], zoom).add([0, offsetY]), zoom)
      map.flyTo(center, zoom, { duration: 0.6 })
    })
    return () => cancelAnimationFrame(frame)
  }, [map, lat, lng, offsetY])
  return null
}

type Inset = { top: number; bottom: number }

/** Distância (px na tela) abaixo da qual pinos de locais diferentes se juntam num grupo. */
const CLUSTER_PX = 34

type Cluster = { key: string; places: Place[] }

/** Agrupa locais muito próximos no zoom atual (guloso, na ordem: suficiente para dezenas de pinos). */
function clusterPlaces(places: Place[], map: L.Map, zoom: number): Cluster[] {
  const clusters: { key: string; places: Place[]; point: L.Point }[] = []
  for (const place of places) {
    const point = map.project([place.coords.lat, place.coords.lng], zoom)
    const near = clusters.find((cluster) => cluster.point.distanceTo(point) < CLUSTER_PX)
    if (near) near.places.push(place)
    else clusters.push({ key: place.key, places: [place], point })
  }
  return clusters
}

/**
 * Pinos: um por local; locais que se sobrepõem no zoom atual viram um pino de grupo com o total de
 * eventos, que aproxima o mapa ao ser tocado.
 */
function Pins({ places, selectedPlace, onOpenEvent }: { places: Place[]; selectedPlace?: Place; onOpenEvent: (slug: string) => void }) {
  const map = useMap()
  const [zoom, setZoom] = useState(() => map.getZoom())
  useMapEvent('zoomend', () => setZoom(map.getZoom()))
  // Mudou o zoom (botões, pinça, roda, grupo aberto): os pinos se reagrupam e o hover do mapa sai.
  useMapEvent('zoomstart', () => eventFocus.unhover('map'))
  const clusters = useMemo(() => clusterPlaces(places, map, zoom), [places, map, zoom])
  return clusters.map((cluster) =>
    cluster.places.length === 1 ? (
      <PlaceMarker key={cluster.key} place={cluster.places[0]} selected={cluster.places[0] === selectedPlace} onOpenEvent={onOpenEvent} />
    ) : (
      <ClusterMarker
        key={`cluster-${cluster.key}`}
        cluster={cluster}
        selected={!!selectedPlace && cluster.places.includes(selectedPlace)}
      />
    ),
  )
}

function ClusterMarker({ cluster, selected }: { cluster: Cluster; selected: boolean }) {
  const map = useMap()
  const { t } = useI18n()
  const total = cluster.places.reduce((sum, place) => sum + place.events.length, 0)
  const ids = cluster.places.flatMap((place) => place.events.map((event) => event.id))
  const hover = useEventFocus((state) => state.hover)
  const hovered = !!hover && hover.ids.some((id) => ids.includes(id))
  const first = cluster.places[0]
  const label = t.map.cluster(total)
  return (
    <Marker
      position={[first.coords.lat, first.coords.lng]}
      icon={clusterIcon(total, selected ? 'selected' : hovered ? 'hovered' : 'normal')}
      zIndexOffset={selected || hovered ? 1000 : 500}
      alt={label}
      eventHandlers={{
        add: (event) => {
          const element = event.target.getElement()
          element?.setAttribute('aria-label', label)
          element?.setAttribute('data-track', 'map.cluster' satisfies TrackId)
          element?.setAttribute('data-track-value', String(total))
        },
        mouseover: () => eventFocus.hover(ids, 'map'),
        mouseout: () => eventFocus.unhover('map'),
        // O grupo some ao aproximar, sem "mouseout" (no celular, o toque também gera "mouseover"):
        // sem limpar, o hover ficava preso e todos os pinos filhos pulsavam.
        remove: () => eventFocus.unhover('map'),
        click: () => {
          eventFocus.unhover('map')
          const bounds = L.latLngBounds(cluster.places.map((place) => [place.coords.lat, place.coords.lng] as L.LatLngTuple))
          map.fitBounds(bounds, { padding: [80, 80], maxZoom: Math.max(map.getZoom() + 2, 16) })
        },
      }}
    />
  )
}

function PlaceMarker({ place, selected, onOpenEvent }: { place: Place; selected: boolean; onOpenEvent: (slug: string) => void }) {
  const { t, locale } = useI18n()
  const hover = useEventFocus((state) => state.hover)
  const ids = place.events.map((event) => event.id)
  const hovered = !!hover && hover.ids.some((id) => ids.includes(id))
  const state = selected ? 'selected' : hovered ? 'hovered' : 'normal'
  return (
    <Marker
      key={place.key}
      position={[place.coords.lat, place.coords.lng]}
      icon={pinIcon(place, state)}
      zIndexOffset={state === 'normal' ? 0 : 1000}
      alt={place.events.map((event) => event.title).join(', ')}
      eventHandlers={{
        // O pino é um botão (role="button"): dá a ele o nome dos eventos para leitores de tela.
        add: (event) => {
          const element = event.target.getElement()
          element?.setAttribute('aria-label', t.map.pin(place.events.map((e) => e.title).join(', ')))
          element?.setAttribute('data-track', 'map.pin' satisfies TrackId)
          element?.setAttribute('data-track-value', place.name)
        },
        mouseover: () => eventFocus.hover(ids, 'map'),
        mouseout: () => eventFocus.unhover('map'),
        // Pino que sai do mapa (ex.: vira parte de um grupo ao afastar) não deixa o hover preso.
        remove: () => eventFocus.unhover('map'),
        click: () => {
          if (place.events.length === 1) onOpenEvent(place.events[0].slug)
        },
      }}
    >
      {/* Título do evento (ou dos eventos do local) enquanto o pino ou o card estão em hover.
          Controlado pelo store: fecha junto com o hover, mesmo se o mouse "sumir" do pino. */}
      {hovered && (
        <Tooltip direction="top" offset={[0, -16]} permanent>
          {place.events.length === 1 ? (
            <span className="font-semibold">{place.events[0].title}</span>
          ) : (
            <span>
              <span className="block font-semibold">{place.name}</span>
              {place.events.map((event) => (
                <span key={event.id} className="block">
                  {event.title}
                </span>
              ))}
            </span>
          )}
        </Tooltip>
      )}
      {place.events.length > 1 && (
        <Popup>
          <p className="mb-1 font-semibold">{place.name}</p>
          <ul className="space-y-1">
            {place.events.map((event) => (
              <li key={event.id}>
                <button
                  {...track('event.open', event.slug)}
                  type="button"
                  className="cursor-pointer text-left underline"
                  onClick={() => onOpenEvent(event.slug)}
                >
                  {event.title}
                </button>{' '}
                <span className="tabular-nums">· {formatTimeRange(event, locale)}</span>
              </li>
            ))}
          </ul>
        </Popup>
      )}
    </Marker>
  )
}

type FitProps = { places: Place[]; userCoords?: Coords; radiusKm?: number; inset: Inset }

/** Região de Lisboa (Sintra/Cascais a Setúbal/Vila Franca): o enquadramento inicial fica nela. */
const LISBON_REGION = L.latLngBounds([38.45, -9.55], [39.05, -8.75])
const inLisbon = (place: Place) => LISBON_REGION.contains([place.coords.lat, place.coords.lng])

/**
 * Mostra os pinos (e a posição do usuário, se houver). Com `lisbonOnly`, se houver pinos na região de
 * Lisboa, enquadra só eles: um evento no Porto não encolhe todos os outros (ver OutsideControl).
 */
function fitAll(map: L.Map, { places, userCoords, radiusKm, inset }: FitProps, animate: boolean, lisbonOnly = false) {
  const local = places.filter(inLisbon)
  const shown = lisbonOnly && local.length > 0 ? local : places
  const points: L.LatLngTuple[] = shown.map((place) => [place.coords.lat, place.coords.lng])
  if (userCoords) points.push([userCoords.lat, userCoords.lng])
  // Com o filtro de distância, o círculo inteiro aparece (os pinos filtrados ficam dentro dele).
  if (userCoords && radiusKm !== undefined) {
    const area = L.latLng(userCoords.lat, userCoords.lng).toBounds(radiusKm * 2000)
    points.push([area.getSouth(), area.getWest()], [area.getNorth(), area.getEast()])
  }
  if (points.length === 0) map.setView(LISBON, 11, { animate })
  else if (points.length === 1) map.setView(points[0], 14, { animate })
  // Margens maiores onde há algo por cima do mapa (resumo do dia, carrossel).
  else map.fitBounds(points, { paddingTopLeft: [40, inset.top], paddingBottomRight: [40, inset.bottom], maxZoom: 14, animate })
}

/** Enquadra os pinos sempre que mudam. */
function FitBounds({ places, userCoords, radiusKm, inset, lisbonOnly }: FitProps & { lisbonOnly: boolean }) {
  const map = useMap()
  const first = useRef(true)
  useEffect(() => {
    fitAll(map, { places, userCoords, radiusKm, inset: { top: inset.top, bottom: inset.bottom } }, !first.current, lisbonOnly)
    first.current = false
  }, [map, places, userCoords, radiusKm, lisbonOnly, inset.top, inset.bottom])
  return null
}

/** Botão "enquadrar" (junto do zoom, no visual dos controles do Leaflet, ver index.css): volta a mostrar todos os pinos. */
function FitControl({ position, label, ...fit }: FitProps & { position: L.ControlPosition; label: string }) {
  const map = useMap()
  // O React renderiza o botão dentro do contêiner do controle (portal).
  const container = useMemo(() => {
    const div = L.DomUtil.create('div', 'leaflet-bar leaflet-control')
    L.DomEvent.disableClickPropagation(div)
    return div
  }, [])
  useEffect(() => {
    const control = new L.Control({ position })
    control.onAdd = () => container
    control.addTo(map)
    return () => {
      control.remove()
    }
  }, [map, position, container])
  return createPortal(
    <button
      {...track('map.fit')}
      type="button"
      aria-label={label}
      title={label}
      onClick={() => {
        map.stop()
        fitAll(map, fit, true)
      }}
      className="flex size-9 cursor-pointer items-center justify-center bg-card text-foreground hover:bg-muted focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary"
    >
      <ScanIcon className="size-5" aria-hidden="true" />
    </button>,
    container,
  )
}

/**
 * Chip "+N fora de Lisboa" (no canto oposto ao zoom): enquadra todos os pinos, inclusive os de fora, e mostra os que o
 * filtro tinha escondido (o FitBounds enquadra de novo quando eles chegam).
 */
function OutsideControl({ position, events, ...fit }: FitProps & { position: L.ControlPosition; events?: OutsideEvents }) {
  const map = useMap()
  const { t } = useI18n()
  const hidden = events?.hidden ?? 0
  const outside = fit.places.filter((place) => !inLisbon(place)).length + hidden
  const hasLocal = fit.places.some(inLisbon)
  const container = useMemo(() => {
    const div = L.DomUtil.create('div', 'leaflet-control')
    L.DomEvent.disableClickPropagation(div)
    return div
  }, [])
  const visible = !events?.shown && outside > 0 && (hasLocal || hidden > 0)
  useEffect(() => {
    if (!visible) return
    const control = new L.Control({ position })
    control.onAdd = () => container
    control.addTo(map)
    return () => {
      control.remove()
    }
  }, [map, container, visible, position])
  if (!visible) return null
  return createPortal(
    <button
      {...track('map.outside')}
      type="button"
      onClick={() => {
        map.stop()
        fitAll(map, fit, true)
        if (hidden > 0) events?.show()
      }}
      className="inline-flex h-9 cursor-pointer items-center rounded-xl border-2 border-b-4 border-border bg-card px-3 text-xs font-bold text-foreground hover:bg-muted focus-visible:outline-2 focus-visible:outline-primary"
    >
      {t.map.outside(outside)}
    </button>,
    container,
  )
}

function groupByPlace(events: DanceEvent[]): Place[] {
  const byKey = new Map<string, Place>()
  for (const event of events) {
    const { venue } = event
    if (venue?.lat === undefined || venue.lng === undefined) continue
    // Cancelado ou adiado não acontece ali naquela data: fica fora do mapa.
    if (event.status) continue
    const key = `${venue.lat},${venue.lng}`
    const place = byKey.get(key) ?? { key, name: venue.name, coords: { lat: venue.lat, lng: venue.lng }, events: [] }
    if (!place.events.some((e) => e.id === event.id)) place.events.push(event)
    byKey.set(key, place)
  }
  return [...byKey.values()]
}

// Classes literais para o Tailwind gerar (o HTML do pino é uma string).
const PIN_STYLE = {
  normal: { size: 28, classes: 'size-7 border-2 border-white shadow-md' },
  hovered: { size: 36, classes: 'size-9 border-[3px] border-white shadow-lg' },
  selected: { size: 36, classes: 'size-9 border-[3px] border-white shadow-lg' },
} as const

// Mesmo ícone para o mesmo visual: trocar o ícone recria o elemento do pino embaixo do mouse.
const iconCache = new Map<string, L.DivIcon>()

/**
 * Pino selecionado ou em hover pulsa, como o leaflet-icon-pulse: anel com brilho que cresce e some
 * (`.pin-pulse` em index.css), no lugar de um contorno fixo. Selecionado e hover também ficam maiores.
 * Com "reduzir movimento", o pulso não aparece.
 */
function withPulse(pin: string, pulse: boolean): string {
  if (!pulse) return pin
  return `<span class="pin-pulse relative flex size-full items-center justify-center">${pin}</span>`
}

/** Pino de grupo: roxo da marca, maior, com o total de eventos. */
function clusterIcon(total: number, state: keyof typeof PIN_STYLE): L.DivIcon {
  const cacheKey = `cluster|${state}|${total}`
  const cached = iconCache.get(cacheKey)
  if (cached) return cached
  const icon = L.divIcon({
    className: '',
    iconSize: [40, 40],
    iconAnchor: [20, 20],
    html: withPulse(
      `<span class="relative flex size-10 items-center justify-center rounded-full border-[3px] border-white bg-primary text-sm font-bold text-primary-foreground shadow-lg">${total}</span>`,
      state !== 'normal',
    ),
  })
  iconCache.set(cacheKey, icon)
  return icon
}

/** Pino redondo na cor do primeiro gênero do primeiro evento, com contador quando há mais de um. */
function pinIcon(place: Place, state: keyof typeof PIN_STYLE): L.DivIcon {
  const { size, classes } = PIN_STYLE[state]
  const colors = genreColorClasses(visibleGenres(place.events[0].genres)[0])
  const count = place.events.length > 1 ? place.events.length : ''
  const cacheKey = `${state}|${colors}|${count}`
  const cached = iconCache.get(cacheKey)
  if (cached) return cached
  const icon = L.divIcon({
    className: '',
    iconSize: [size, size],
    iconAnchor: [size / 2, size / 2],
    popupAnchor: [0, -size / 2],
    tooltipAnchor: [0, 0],
    html: withPulse(
      `<span class="relative flex items-center justify-center rounded-full text-xs font-semibold ${classes} ${colors}">${count}</span>`,
      state !== 'normal',
    ),
  })
  iconCache.set(cacheKey, icon)
  return icon
}
