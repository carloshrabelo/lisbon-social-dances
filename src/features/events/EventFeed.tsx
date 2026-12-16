import { CalendarXIcon, MagnifyingGlassIcon, WarningCircleIcon } from '@phosphor-icons/react'
import { QueryErrorResetBoundary, useSuspenseInfiniteQuery } from '@tanstack/react-query'
import { Fragment, Suspense, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { ErrorBoundary } from '../../components/ErrorBoundary'
import { Button } from '../../puniui/components/ui/button'
import { Empty } from '../../puniui/components/ui/empty'
import { Skeleton } from '../../puniui/components/ui/skeleton'
import { addDays, agendaToday, type IsoDate } from '../../lib/dates'
import type { Locale } from '../../i18n/locale'
import type { Messages } from '../../i18n/messages'
import { type DanceEventsPage, eventsInfiniteQueryOptions, flattenEvents } from '../../api/queries'
import type { DanceEvent } from '../../domain/event'
import { EventCard, EventCardSkeleton } from './EventCard'
import { GrowIn } from './GrowIn'
import { lastSearchedDay, shouldPauseFilteredSearch } from './filteredSearch'
import type { FeedFilter } from '../filters/useEventFilter'
import { formatDayHeading, formatDayInSentence } from './format'
import { useI18n } from '../../i18n/useI18n'
import { track } from '../../analytics/track'
import { genreLabel } from '../genres/genreLabel'
import { groupByDay } from './groupByDay'

// 2 colunas só a partir de `2xl`: entre 1280 e 1535px, com a sidebar e o mapa, cada card teria ~260px.
const GRID = 'grid grid-cols-1 gap-3 2xl:grid-cols-2 2xl:gap-4'

/**
 * Skeletons que acabaram de estar na tela: altura de um card e quantos se viam. Os cards que chegam no
 * lugar deles crescem dessa altura até a sua (GrowIn); `serial` muda a cada skeleton mostrado.
 */
type SkeletonShown = { height: number; count: number; serial: number }

/** Mede os skeletons de card visíveis dentro de `grid`. */
function useMeasureSkeletons(onShown: (grid: HTMLElement) => void) {
  const grid = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    if (grid.current) onShown(grid.current)
  }, [onShown])
  return grid
}

/** Feed de eventos agrupado por dia, com skeleton, erro isolado e scroll infinito. */
type FeedProps = {
  startDate: IsoDate
  /** Filtro da agenda (estilos e os outros filtros). */
  filter: FeedFilter
  onOpenEvent: (id: string) => void
}

export function EventFeed(props: FeedProps) {
  const [skeleton, setSkeleton] = useState<SkeletonShown | null>(null)
  const onSkeletonShown = useCallback((grid: HTMLElement) => {
    const cards = [...grid.querySelectorAll<HTMLElement>('[data-card-skeleton]')].filter((card) => card.getClientRects().length > 0)
    if (cards.length === 0) return
    setSkeleton((previous) => ({ height: cards[0].offsetHeight, count: cards.length, serial: (previous?.serial ?? 0) + 1 }))
  }, [])
  return (
    <QueryErrorResetBoundary>
      {({ reset }) => (
        <ErrorBoundary onReset={reset} fallback={({ reset }) => <FeedError onRetry={reset} />}>
          <Suspense fallback={<EventFeedSkeleton onShown={onSkeletonShown} />}>
            <EventFeedContent {...props} skeleton={skeleton} onSkeletonShown={onSkeletonShown} />
          </Suspense>
        </ErrorBoundary>
      )}
    </QueryErrorResetBoundary>
  )
}

const NO_GROWTH: ReadonlyMap<string, number> = new Map()

/**
 * De que altura cada card que chegou começa (GrowIn): os primeiros, no lugar dos skeletons, da altura
 * deles; os seguintes, se foram acrescentados no fim da lista (próxima janela), do zero. Os de uma
 * primeira janela além dos skeletons aparecem direto: crescer empurraria o dia que a navegação procura.
 */
function growthFrom(arrived: readonly DanceEvent[], skeleton: SkeletonShown, appended: boolean): ReadonlyMap<string, number> {
  const from = new Map<string, number>()
  arrived.forEach((event, index) => {
    if (index < skeleton.count) from.set(event.id, skeleton.height)
    else if (appended) from.set(event.id, 0)
  })
  return from
}

/** `first`: início da primeira janela (a data do feed), para saber se mudou a data ou só chegou a próxima. */
type Growth = { serial: number; first: IsoDate | undefined; pages: number; from: ReadonlyMap<string, number> }

function EventFeedContent({
  startDate,
  filter,
  onOpenEvent,
  skeleton,
  onSkeletonShown,
}: FeedProps & { skeleton: SkeletonShown | null; onSkeletonShown: (grid: HTMLElement) => void }) {
  const { t, locale, orList } = useI18n()
  const today = agendaToday()
  const { genres, matches } = filter
  const genreNames = orList(genres.map((genre) => genreLabel(genre, t)))
  const { data, fetchNextPage, hasNextPage, isFetchingNextPage, isFetchNextPageError } = useSuspenseInfiniteQuery(
    eventsInfiniteQueryOptions(startDate),
  )

  const days = useMemo(() => {
    const rangeEnd = data.pages.at(-1)?.end ?? startDate
    const events = flattenEvents(data.pages).filter(matches)
    return groupByDay(events, startDate, rangeEnd)
  }, [data.pages, startDate, matches])

  // Skeleton then grow: só os cards que chegam depois de um skeleton crescem a partir dele. Com os dados
  // no HTML, no aparelho ou no cache, nenhum skeleton apareceu e os cards são desenhados direto.
  // Os eventos novos de `pages`, na ordem da tela (um evento que cruza a virada da janela vem nas duas e
  // já estava na tela).
  const inOrder = (pages: readonly DanceEventsPage[], before: readonly DanceEventsPage[] = []) => {
    const ids = (list: readonly DanceEventsPage[]) => new Set(list.flatMap((page) => page.events.map((event) => event.id)))
    const arrived = ids(pages)
    const shown = ids(before)
    return days.flatMap((day) => day.events).filter((event) => arrived.has(event.id) && !shown.has(event.id))
  }
  const [growth, setGrowth] = useState<Growth>(() => ({
    serial: skeleton?.serial ?? 0,
    first: data.pages[0]?.start,
    pages: data.pages.length,
    from: skeleton ? growthFrom(inOrder(data.pages), skeleton, false) : NO_GROWTH,
  }))
  const firstChanged = data.pages[0]?.start !== growth.first
  if (firstChanged || data.pages.length !== growth.pages) {
    // Chegou janela nova (outra data ou a próxima): cresce se um skeleton apareceu desde a última.
    const afterSkeleton = skeleton !== null && skeleton.serial !== growth.serial
    const before = firstChanged ? [] : data.pages.slice(0, growth.pages)
    setGrowth({
      serial: skeleton?.serial ?? 0,
      first: data.pages[0]?.start,
      pages: data.pages.length,
      from: afterSkeleton ? growthFrom(inOrder(data.pages.slice(before.length), before), skeleton, !firstChanged) : NO_GROWTH,
    })
  }
  // Passada a chegada, nada cresce de novo (um card que volta com o filtro aparece direto).
  useEffect(() => {
    if (growth.from.size === 0) return
    const timer = setTimeout(() => setGrowth((current) => ({ ...current, from: NO_GROWTH })), 1000)
    return () => clearTimeout(timer)
  }, [growth.from])

  // Com filtro ativo, a busca automática para depois de 3 janelas seguidas sem resultado.
  // "Buscar mais" libera mais 3 a partir dali; trocar o filtro recomeça a contagem.
  const filterKey = filter.key
  const [resume, setResume] = useState({ filterKey, fromPage: 0 })
  const fromPage = resume.filterKey === filterKey ? resume.fromPage : 0
  const paused = hasNextPage && shouldPauseFilteredSearch(data.pages, filter, fromPage)
  const searchMore = () => {
    setResume({ filterKey, fromPage: data.pages.length })
    void fetchNextPage()
  }

  // Sentinela ~600px antes do fim da lista: busca mais 2 semanas antes de o usuário chegar lá.
  // Se depois da busca ele continuar visível (poucos eventos), o observer dispara de novo.
  const sentinelRef = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const sentinel = sentinelRef.current
    if (!sentinel || !hasNextPage || isFetchingNextPage || isFetchNextPageError || paused) return
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) void fetchNextPage()
      },
      { rootMargin: '600px 0px' },
    )
    observer.observe(sentinel)
    return () => observer.disconnect()
  }, [hasNextPage, isFetchingNextPage, isFetchNextPageError, fetchNextPage, paused])

  return (
    <div className="space-y-6" aria-busy={isFetchingNextPage}>
      {days.length === 0 && !hasNextPage && (
        <Empty
          className="py-12"
          image={<CalendarXIcon className="size-16 text-primary-ink/70" aria-hidden="true" />}
          description={
            <p className="max-w-sm font-bold text-foreground">
              {filter.activeCount > genres.length
                ? t.feed.emptyForFilters
                : genres.length > 0
                  ? t.feed.emptyForGenres(genreNames)
                  : t.feed.emptyFromDate}
            </p>
          }
        />
      )}

      {/* Uma grade só: o cabeçalho do dia ocupa a linha inteira e os cards seguem em 2 colunas
          a partir de `xl`. `data-day` é usado pela navegação por dia (useDayNavigation). */}
      {days.length > 0 && (
        <div className={GRID}>
          {days.map(({ day, events }, index) => (
            <Fragment key={day}>
              <h2
                id={`day-${day}`}
                data-day={day}
                className={`sticky top-[calc(3.5rem+env(safe-area-inset-top)+var(--feed-sticky-height,0px))] z-[4] col-span-full -mx-1 bg-background px-1 py-1 text-base font-bold text-foreground ${index > 0 ? 'mt-3' : ''}`}
              >
                {dayLabel(day, today, t, locale)}
              </h2>
              {events.map((event) => (
                <GrowIn key={`${day}-${event.id}`} from={growth.from.get(event.id)}>
                  <EventCard event={event} onOpen={onOpenEvent} />
                </GrowIn>
              ))}
            </Fragment>
          ))}
        </div>
      )}

      {isFetchingNextPage && <NextPageSkeleton onShown={onSkeletonShown} />}

      <div ref={sentinelRef} />

      {isFetchNextPageError ? (
        <div className="flex flex-col items-center gap-2 text-center">
          <p className="text-sm text-muted-foreground">{t.feed.loadMoreError}</p>
          <Button {...track('feed.retry')} variant="secondary" onClick={() => void fetchNextPage()}>
            {t.feed.retry}
          </Button>
        </div>
      ) : paused && !isFetchingNextPage ? (
        <div role="status" className="flex flex-col items-center gap-3 py-6 text-center">
          <MagnifyingGlassIcon className="size-14 text-primary-ink/70" aria-hidden="true" />
          <p className="max-w-sm font-bold">
            {filter.activeCount > genres.length
              ? (days.length === 0 ? t.feed.pausedNoneFiltered : t.feed.pausedNoOtherFiltered)(
                  formatDayInSentence(lastSearchedDay(data.pages, startDate), locale),
                )
              : (days.length === 0 ? t.feed.pausedNone : t.feed.pausedNoOther)(
                  genreNames,
                  formatDayInSentence(lastSearchedDay(data.pages, startDate), locale),
                )}
          </p>
          <Button {...track('feed.search-more')} onClick={searchMore}>
            {t.feed.searchMore}
          </Button>
        </div>
      ) : hasNextPage ? (
        !isFetchingNextPage && (
          <div className="flex justify-center">
            <Button {...track('feed.load-more')} variant="secondary" onClick={() => void fetchNextPage()}>
              {t.feed.loadMore}
            </Button>
          </div>
        )
      ) : (
        days.length > 0 && <p className="text-center text-sm text-muted-foreground">{t.feed.noMore}</p>
      )}
    </div>
  )
}

/**
 * Título do dia: "Hoje · Quinta-feira, 19/11", "Amanhã · …" ou só a data. Fica fixo abaixo da faixa de
 * dias enquanto os eventos dele rolam (o próximo título cobre o anterior).
 */
function dayLabel(day: IsoDate, today: IsoDate, t: Messages, locale: Locale): string {
  const heading = formatDayHeading(day, locale)
  if (day === today) return `${t.dates.today} · ${heading}`
  if (day === addDays(today, 1)) return `${t.dates.tomorrow} · ${heading}`
  return heading
}

/**
 * Lugar do título do dia ("Sábado, 28/11") enquanto carrega: mesma caixa do título de verdade (linha inteira da
 * grade, `py-1` e linha de 24px), para nada pular quando os eventos chegam.
 */
function DayHeadingSkeleton({ className = '' }: { className?: string }) {
  return (
    <div aria-hidden="true" className={`col-span-full -mx-1 px-1 py-1 ${className}`}>
      <Skeleton className="h-6 w-44" />
    </div>
  )
}

/** Próxima janela carregando, no fim da lista: título do dia e 1 card (2 em 2 colunas). */
function NextPageSkeleton({ onShown }: { onShown: (grid: HTMLElement) => void }) {
  const { t } = useI18n()
  const grid = useMeasureSkeletons(onShown)
  return (
    <div ref={grid} className={GRID}>
      <span className="sr-only">{t.feed.loadingMore}</span>
      <DayHeadingSkeleton className="mt-3" />
      <EventCardSkeleton />
      <EventCardSkeleton className="hidden 2xl:flex" />
    </div>
  )
}

/** Primeiro carregamento: título do dia e 4 cards no mobile, 6 em 2 colunas a partir de `xl`. */
function EventFeedSkeleton({ onShown }: { onShown: (grid: HTMLElement) => void }) {
  const { t } = useI18n()
  const grid = useMeasureSkeletons(onShown)
  return (
    <div aria-busy="true" className="space-y-2">
      <span className="sr-only">{t.feed.loading}</span>
      <div ref={grid} className={GRID}>
        <DayHeadingSkeleton />
        {Array.from({ length: 6 }, (_, i) => (
          <EventCardSkeleton key={i} className={i >= 4 ? 'hidden 2xl:flex' : ''} />
        ))}
      </div>
    </div>
  )
}

function FeedError({ onRetry }: { onRetry: () => void }) {
  const { t } = useI18n()
  return (
    <div role="alert" className="flex flex-col items-center gap-3 py-12 text-center">
      <WarningCircleIcon className="size-16 text-primary-ink/70" aria-hidden="true" />
      <p className="font-bold">{t.feed.loadError}</p>
      <Button {...track('feed.retry')} onClick={onRetry}>
        {t.feed.retry}
      </Button>
    </div>
  )
}
