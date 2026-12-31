import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from 'react'
import { useLoaderData } from 'react-router'
import type { EventsLoaderData } from '../api/eventsLoader'
import { DayShortcuts } from '../features/dates/DayShortcuts'
import { useDayNavigation } from '../features/dates/useDayNavigation'
import { WeekStrip } from '../features/dates/WeekStrip'
import { eventFocus, useEventFocus } from '../features/events/eventFocusStore'
import { EventFeed } from '../features/events/EventFeed'
import { EventDetailsDrawer, EventDetailsPanel } from '../features/events/SelectedEventView'
import { useEventBySlug, usePageSlug } from '../features/events/useEventBySlug'
import { useLegacyEventRedirect } from '../features/events/useLegacyEventRedirect'
import { useSelectedEvent } from '../features/events/useSelectedEvent'
import { GenreFilter } from '../features/genres/GenreFilter'
import { GenreIntro } from '../features/genres/GenreIntro'
import { GenreFilterPopover } from '../features/genres/GenreFilterPopover'
import { GenreFilterButton } from '../features/genres/GenreFilterButton'
import { LocationControl } from '../features/location/LocationControl'
import { useEventFilter } from '../features/filters/useEventFilter'
import { WeekShotButton } from '../features/weekShot/WeekShotButton'
import { isAcucarPalette } from '../theme/palette'
import { useFeedCount } from '../features/events/useFeedCount'
import { MapPanel } from '../features/map/MapPanel'
import { useMediaQuery, XL_QUERY } from '../puniui/hooks/use-media-query'
import { MD_QUERY } from '../lib/breakpoints'
import { FilterTour } from '../features/tour/FilterTour'
import { useFilterTour } from '../features/tour/useFilterTour'
import { SidebarPortal } from '../layouts/SidebarSlot'
import { DanceHead } from '../seo/DanceHead'
import { useI18n } from '../i18n/useI18n'
import { BottomSheet } from '../puniui/components/ui/bottom-sheet'
import { Button } from '../puniui/components/ui/button'
import { ChangesBanner } from '../features/tracking/ChangesBanner'
import { OfflineBanner } from '../components/OfflineBanner'
import { track } from '../analytics/track'

/** Durante o tour, o clique no card dele é "fora" do painel de filtros, mas não o fecha. */
const keepFilters = () => {}

/**
 * Rota "/" — eventos de dança; também as páginas de estilo (/bachata/) e as versões em inglês (/en/…). Um feed
 * novo (e estado novo) para cada data inicial.
 */
export default function Dance() {
  const { startDate, today } = useLoaderData() as EventsLoaderData
  return <DanceFeed key={startDate} startDate={startDate} today={today} />
}

function DanceFeed({ startDate, today }: EventsLoaderData) {
  const stickyRef = useRef<HTMLDivElement>(null)
  const { activeDay, selectDay, scrollToEvent } = useDayNavigation(startDate, stickyRef)
  // Altura da barra fixa (atalhos, faixa de dias e filtros), para os títulos dos dias fixarem logo abaixo.
  useEffect(() => {
    const bar = stickyRef.current
    if (!bar) return
    const observer = new ResizeObserver(() => {
      document.documentElement.style.setProperty('--feed-sticky-height', `${bar.offsetHeight}px`)
    })
    observer.observe(bar)
    return () => observer.disconnect()
  }, [])
  const { filter, setExtras } = useEventFilter()
  const showOutside = () => setExtras({ outside: true })
  const { genres } = filter
  const feedCount = useFeedCount(startDate, filter.matches)
  const { selectedSlug: slugInUrl, open: openSlug, close } = useSelectedEvent()
  // Link fixo de uma série (/event/forro-da-liberdade/) → a edição que ele mostra agora; lista, mapa e detalhes só
  // conhecem o slug do dia. O contrário ao abrir: a próxima edição de uma série vai para o link fixo.
  const selectedInUrl = useEventBySlug(startDate, slugInUrl)?.slug ?? slugInUrl
  const pageSlug = usePageSlug(startDate)
  const open = useCallback((slug: string) => openSlug(pageSlug(slug)), [openSlug, pageSlug])
  useLegacyEventRedirect(startDate)

  // A URL (/event/<slug>/) guarda a seleção; o eventFocusStore é a fonte única que lista, mapa e
  // detalhes leem. useLayoutEffect: sincroniza antes da pintura, sem um frame desatualizado.
  useLayoutEffect(() => eventFocus.syncSelectedFromUrl(selectedInUrl), [selectedInUrl])
  useLayoutEffect(() => () => eventFocus.reset(), []) // saindo da página
  const selectedSlug = useEventFocus((state) => state.selectedSlug)
  const fromList = useEventFocus((state) => state.selectedFrom === 'list')

  // Abrir pela lista ou pelo mapa: o store guarda a origem (define a ordem mapa/detalhes).
  const openFromList = useCallback(
    (slug: string) => {
      eventFocus.willSelectFrom('list', slug)
      open(slug)
    },
    [open],
  )
  const isXl = useMediaQuery(XL_QUERY)
  const openFromMap = useCallback(
    (slug: string) => {
      eventFocus.willSelectFrom('map', slug)
      open(slug)
      // Desktop: a lista continua ao lado e mostra o card (abaixo de `xl`, os detalhes a cobrem).
      if (isXl) scrollToEvent(slug)
    },
    [open, isXl, scrollToEvent],
  )
  const isMd = useMediaQuery(MD_QUERY)
  const { t } = useI18n()
  const [filtersOpen, setFiltersOpen] = useState(false)
  const closeFilters = useCallback(() => setFiltersOpen(false), [])
  const filtersId = useId()

  // Desktop: detalhes expandidos para a tela toda. Fechar o evento (também pelo "voltar") volta ao painel.
  const [expanded, setExpanded] = useState(false)
  if (expanded && !selectedSlug) setExpanded(false)

  const detailsProps = { startDate, slug: selectedSlug ?? '', onClose: close }
  const panelProps = { ...detailsProps, onExpand: () => setExpanded(true) }

  // Com o tema externo (site embutido no iframe da rádio): sem os atalhos de dia nem o botão de exportar.
  const embedded = isAcucarPalette()
  // Tour das novidades, com a lista já carregada.
  const tour = useFilterTour(!embedded && !selectedSlug && !filtersOpen && feedCount > 0)
  const touring = tour.step !== null
  const closeSheet = () => {
    setFiltersOpen(false)
    // Fechada no meio do tour (Esc, fundo, botão ou o gesto de voltar do navegador).
    if (touring) tour.end(false)
  }
  const shortcuts = embedded ? null : <DayShortcuts today={today} activeDay={activeDay} onSelect={selectDay} />

  return (
    <div className="flex gap-6">
      {tour.step !== null && (
        <FilterTour
          step={tour.step}
          filtersId={filtersId}
          sheet={!isXl}
          onStep={tour.setStep}
          onPanel={setFiltersOpen}
          onClose={tour.end}
        />
      )}
      <DanceHead startDate={startDate} selectedSlug={selectedSlug} genres={genres} />
      {/* Tablet: a lista vai até 26rem (416px) e o mapa fica com o resto; a lista só encolhe se o mapa
          ficar com menos de 16rem. A partir de `xl`, a lista ocupa o resto e o mapa tem largura fixa. */}
      <div className="min-w-0 flex-1 space-y-4 md:max-w-104 md:shrink md:grow-0 md:basis-104 xl:max-w-none xl:grow xl:basis-0">
        {/* Página de estilo (/bachata/): o <h1> e a introdução, acima da barra fixa. */}
        <GenreIntro startDate={startDate} today={today} />
        {/* Fixo logo abaixo do header enquanto a lista rola. flex + gap (e não space-y): o popover de
            filtros, absoluto, não muda o espaçamento dos outros ao abrir. */}
        <div
          ref={stickyRef}
          className="sticky top-[calc(3.5rem+env(safe-area-inset-top))] z-[5] -mx-4 flex flex-col gap-2 bg-background px-4 py-2 md:-mx-6 md:px-6 xl:-mr-6 xl:-ml-8 xl:pr-6 xl:pl-8"
        >
          {shortcuts && <div className="xl:hidden">{shortcuts}</div>}
          <WeekStrip
            startDate={startDate}
            activeDay={activeDay}
            onSelect={selectDay}
            actions={
              <GenreFilterButton
                open={filtersOpen}
                onToggle={() => setFiltersOpen((value) => !value)}
                controls={filtersId}
                activeCount={filter.activeCount}
              />
            }
          />

          {/* A partir de `xl`: popover logo abaixo da faixa de dias. */}
          {isXl && filtersOpen && <GenreFilterPopover id={filtersId} onClose={touring ? keepFilters : closeFilters} />}

          {/* Até 1279px: os filtros abrem num drawer que sobe de baixo. */}
          {!isXl && (
            <BottomSheet
              open={filtersOpen}
              id={filtersId}
              label={t.filters.title}
              onClose={closeSheet}
              footer={
                <Button {...track('filters.done')} className="w-full" onClick={closeSheet}>
                  {t.filters.done(feedCount)}
                </Button>
              }
            >
              <GenreFilter plain />
            </BottomSheet>
          )}
        </div>

        {shortcuts && <SidebarPortal>{shortcuts}</SidebarPortal>}
        <SidebarPortal position="bottom">
          <LocationControl />
        </SidebarPortal>

        {/* Celular e tablet: distâncias no topo da lista (no desktop, no rodapé da sidebar). */}
        {!isXl && <LocationControl compact />}
        <OfflineBanner startDate={startDate} />
        <ChangesBanner startDate={startDate} onOpenEvent={openFromList} />
        <EventFeed startDate={startDate} filter={filter} onOpenEvent={openFromList} />

        {/* Botão flutuante no canto da lista: exporta o dia em foco ou a semana a partir dele, com os filtros. */}
        {/* Escondido com os filtros abertos: no desktop ficava por cima do preço, no painel. */}
        {!embedded && !filtersOpen && <WeekShotButton start={activeDay} genres={genres} matches={filter.matches} pinned={touring} />}
      </div>

      {/* A partir de `md` (tablet): coluna do mapa. A partir de `xl`, ela divide o espaço com os detalhes
          quando um evento está aberto; no tablet, os detalhes abrem no drawer e o mapa fica sozinho (a
          altura desconta a barra inferior, 4rem, que só some no `xl`). */}
      <aside
        aria-label={t.nav.mapColumn}
        className="sticky top-20 hidden h-[calc(100dvh-11rem-env(safe-area-inset-bottom))] min-w-64 flex-1 flex-col gap-4 md:flex xl:h-[calc(100dvh-7rem)] xl:w-90 xl:flex-none 2xl:w-120"
      >
        {isMd && (
          <>
            {/* Sem evento aberto, o mapa ocupa a coluna. Com evento aberto, a coluna se divide por
                flex-grow (base 0), na ordem visual também no HTML (leitura e Tab seguem a tela):
                - aberto pela lista: detalhes em cima (2/3) e mapa embaixo (1/3);
                - aberto pelo mapa ou por link: mapa em cima (2/5) e detalhes embaixo (3/5). */}
            {isXl && selectedSlug && fromList && !expanded && (
              <EventDetailsPanel key="details" {...panelProps} className="grow-2 basis-0" />
            )}
            <MapPanel
              key="map"
              startDate={startDate}
              day={activeDay}
              filter={filter}
              onShowOutside={showOutside}
              onOpenEvent={openFromMap}
              className={!isXl || !selectedSlug ? 'flex-1' : fromList ? 'grow basis-0' : 'grow-2 basis-0'}
            />
            {isXl && selectedSlug && !fromList && !expanded && (
              <EventDetailsPanel key="details" {...panelProps} className="grow-3 basis-0" />
            )}
          </>
        )}
      </aside>

      {/* Abaixo de `xl`: detalhes como página num drawer. A partir de `xl`, só quando expandidos. */}
      {selectedSlug && (!isXl || expanded) && (
        <EventDetailsDrawer {...detailsProps} onCollapse={isXl ? () => setExpanded(false) : undefined} />
      )}
    </div>
  )
}
