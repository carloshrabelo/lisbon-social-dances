import { memo } from 'react'
import { Link } from 'react-router'
import { CalendarPlusIcon, ClockIcon, MapPinIcon, TicketIcon } from '@phosphor-icons/react'
import { Card } from '../../puniui/components/ui/card'
import { Chip } from '../../puniui/components/ui/chip'
import { ClassChip } from './ClassChip'
import { useIncludedClass } from './useIncludedClass'
import { compactChipProps, genreChipProps, OTHER_COLOR_CLASSES } from '../../components/ui/genreColors'
import { Skeleton } from '../../puniui/components/ui/skeleton'
import { Tooltip } from '../../puniui/components/ui/tooltip'
import type { DanceEvent } from '../../domain/event'
import { compactGenres } from '../../domain/compactGenres'
import { visibleGenres } from '../../domain/genres'
import { EventDistance } from '../location/EventDistance'
import { eventFocus, useEventFocus } from './eventFocusStore'
import { EventStatusBadge } from './EventStatusBadge'
import { eventTiming } from './timing'
import { useNow } from '../../hooks/useNow'
import { CardPrice, NoPriceChips } from '../price/PriceChips'
import { formatTimeRange } from './format'
import { useI18n } from '../../i18n/useI18n'
import { slugify } from '../../domain/slug'
import { pageSlugOf } from '../../domain/series'
import { useLocalizedPath } from '../../i18n/useLocalizedPath'
import { eventUrl } from '../../seo/useDocumentHead'
import { detectPlatform } from '../location/navigationLink'
import { trackEvent } from '../tracking/trackedEvents'
import { downloadIcs, googleCalendarUrl } from './calendarLinks'
import { track } from '../../analytics/track'
import { eventPath } from './useSelectedEvent'

const ICON_LINK =
  'relative z-10 inline-flex size-11 shrink-0 items-center justify-center rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary'

type Props = {
  event: DanceEvent
  onOpen: (slug: string) => void
  /**
   * Card do carrossel do mapa, onde todos têm a altura do maior: título em no máximo 2 linhas, com reticências, e os
   * estilos agrupados (SBK, Latinas).
   */
  compact?: boolean
}

/**
 * O card inteiro abre os detalhes (o link é o título, esticado sobre o card). É um link de verdade para a página do
 * evento: abre em outra aba (Ctrl/Cmd ou botão do meio), pode ser copiado e leva os buscadores até ela.
 * O link do calendário fica por cima e continua clicável.
 * Seleção e hover vêm do eventFocusStore (fonte única, compartilhada com o mapa).
 */
export const EventCard = memo(function EventCard({ event, onOpen, compact = false }: Props) {
  const { t, locale } = useI18n()
  const localized = useLocalizedPath()
  // Só este card re-renderiza quando a seleção ou o hover dele mudam.
  const selected = useEventFocus((state) => state.selectedSlug === event.slug)
  const highlighted = useEventFocus((state) => state.hover?.source === 'map' && state.hover.ids.includes(event.id))
  const hover = () => eventFocus.hover([event.id], 'list')
  const unhover = () => eventFocus.unhover('list')
  const timing = eventTiming(event, useNow())
  const includedClass = useIncludedClass(event)
  // "Agora" antes do título (o encerrado e o cancelado/adiado ficam com as tags, embaixo).
  const live = !event.status && timing === 'live' && (
    <EventStatusBadge status="live" small className="relative -top-0.5 mr-2 align-middle" />
  )

  return (
    <Card
      as="article"
      data-event={event.slug}
      onMouseEnter={hover}
      onMouseLeave={unhover}
      onFocus={hover}
      onBlur={unhover}
      className={`relative isolate flex flex-col gap-3 transition-colors hover:border-muted-foreground/40 ${
        selected || highlighted ? 'ring-2 ring-primary' : ''
      } ${event.status === 'cancelled' ? 'opacity-75' : timing === 'ended' ? 'grayscale' : ''}`}
    >
      {/* Cabeçalho: o título usa a largura toda e só a 1ª linha desvia do botão do calendário (um
          espaço flutuante dentro do título reserva o lugar; o botão fica por cima, absoluto no canto).
          Sem line-clamp na lista: o overflow:hidden dele faria o título inteiro desviar do espaço. No mapa
          (`compact`), 2 linhas com reticências. */}
      <header>
        <h3 className="text-lg font-semibold">
          <Link
            {...track('event.open', event.slug)}
            to={localized(eventPath(pageSlugOf(event)))}
            aria-current={selected || undefined}
            draggable={false}
            onClick={(click) => {
              // Outra aba, janela ou download: é com o navegador.
              if (click.metaKey || click.ctrlKey || click.shiftKey || click.altKey) return
              // Clique comum: abre os detalhes sobre a agenda, com os filtros e a rolagem como estão.
              click.preventDefault()
              onOpen(event.slug)
            }}
            className={`block w-full cursor-pointer text-left outline-none after:absolute after:inset-0 after:rounded-xl focus-visible:after:outline-2 focus-visible:after:outline-offset-2 focus-visible:after:outline-primary ${
              event.status === 'cancelled' ? 'line-through decoration-2' : ''
            }`}
          >
            {compact ? (
              // Com reticências o espaço flutuante não funciona (o bloco cortado desvia dele por inteiro):
              // as 2 linhas deixam o lugar do ícone (pr-6) e o título completo fica no `title`.
              <span title={event.title} className="line-clamp-2 pr-6 break-words">
                {live}
                {event.title}
              </span>
            ) : (
              <>
                {/* Reserva só o lugar do ícone (20px + 4px), na 1ª linha (28px de altura); com a tag de aula ao lado
                    do ícone, uma cópia invisível dela reserva também a largura da tag. */}
                <span aria-hidden="true" className="invisible float-right ml-1 flex h-7 items-center gap-2">
                  {includedClass && <ClassChip event={event} />}
                  <span className="w-5" />
                </span>
                {live}
                {event.title}
              </>
            )}
          </Link>
        </h3>
        {/* No canto do card (relativo ao article, não ao header, para o título continuar esticado sobre
            o card todo). O ícone (20px) fica alinhado à borda do conteúdo e centrado na 1ª linha; a área
            de toque de 44px sobra para o padding do card: top-2 = 16 + 14 − 22; right-1 = 16 − 12. */}
        <div className="absolute top-2 right-1 z-10 flex items-center gap-2">
          {/* "Aula incluída" ao lado do calendário (no carrossel do mapa, com as tags). */}
          {!compact && <ClassChip event={event} />}
          {/* Tooltip visível: o ícone sozinho não é óbvio para todo mundo. */}
          <Tooltip label={t.event.addToCalendar} className="z-10">
            {/* Google Agenda já preenchido; no iPhone, baixa o .ics (Calendário do iOS). */}
            <a
              href={googleCalendarUrl(event, eventUrl(event.slug))}
              target="_blank"
              rel="noopener noreferrer"
              {...track('event.card-add-to-calendar', event.slug)}
              aria-label={t.event.addToCalendarFor(event.title)}
              className={ICON_LINK}
              onClick={(click) => {
                trackEvent(event)
                if (detectPlatform() === 'ios') {
                  click.preventDefault()
                  downloadIcs(event, eventUrl(event.slug), slugify(event.title) || 'evento')
                }
              }}
            >
              <CalendarPlusIcon className="size-5" aria-hidden="true" />
            </a>
          </Tooltip>
        </div>
      </header>

      {/* Conteúdo: largura toda do card (o calendário não ocupa mais uma coluna). */}
      <div className="space-y-1.5">
        {event.venue && (
          // Nome do local quebra em mais linhas quando é longo (sem reticências); o ícone fica na primeira.
          <p className="flex items-start gap-2 text-[15px] text-muted-foreground sm:text-sm">
            <MapPinIcon className="mt-px size-5 shrink-0" aria-hidden="true" />
            <span className="min-w-0 break-words">{event.venue.name}</span>
          </p>
        )}
        {/* Horário e preço na mesma linha, o preço à direita; preço longo quebra para a linha de baixo
            (e fica à esquerda). */}
        <p className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 text-[15px] text-muted-foreground sm:text-sm">
          <span className="flex items-center gap-2 tabular-nums">
            <ClockIcon className="size-5 shrink-0" aria-hidden="true" />
            <span className="sr-only">{t.event.time}: </span>
            {formatTimeRange(event, locale)}
          </span>
          <span className="flex min-w-0 items-center gap-2">
            <TicketIcon className="size-5 shrink-0" aria-hidden="true" />
            <span className="sr-only">{t.event.price}: </span>
            {event.price ? <CardPrice price={event.price} locale={locale} /> : <NoPriceChips hasDescription={!!event.description} />}
          </span>
        </p>
      </div>

      {/* mt-auto: as tags ficam sempre embaixo, mesmo num card esticado (grid da lista e do mapa). */}
      <div className="mt-auto flex items-center gap-2">
        <div className="flex min-w-0 flex-1 flex-wrap gap-2">
          {event.status ? <EventStatusBadge status={event.status} /> : timing === 'ended' && <EventStatusBadge status="ended" />}
          {event.genres.length > 0
            ? compact
              ? compactGenres(event.genres).map((tag) => <Chip key={tag} {...compactChipProps(tag)} />)
              : visibleGenres(event.genres).map((genre) => <Chip key={genre} {...genreChipProps(genre)} />)
            : event.rawTag && <Chip colorClassName={OTHER_COLOR_CLASSES}>{event.rawTag}</Chip>}
          {compact && <ClassChip event={event} />}
        </div>
        <EventDistance venue={event.venue} />
      </div>
    </Card>
  )
})

/**
 * Mesmas seções e dimensões do EventCard: título com o ícone do calendário no canto, local, horário com o
 * preço à direita (os ícones de local, horário e preço são os de verdade, só o texto pulsa) (a pílula do preço tem h-7, por isso a linha é mais alta) e as tags embaixo.
 */
export function EventCardSkeleton({ className = '' }: { className?: string }) {
  return (
    <Card data-card-skeleton className={`flex flex-col gap-3 ${className}`}>
      <div className="flex h-7 items-center justify-between gap-4">
        <Skeleton className="h-6 w-3/4" />
        <Skeleton className="size-5 shrink-0 rounded-md" />
      </div>
      <div className="space-y-1.5">
        {/* A linha do local tem a altura da do card: a linha do texto (15px no celular, 14px a partir de sm) ou o ícone com mt-px. */}
        <div className="flex min-h-lh items-center gap-2 text-[15px] text-muted-foreground sm:text-sm">
          <MapPinIcon className="mt-px size-5 shrink-0" aria-hidden="true" />
          <Skeleton className="h-4 w-1/2" />
        </div>
        <div className="flex items-center justify-between gap-4">
          <div className="flex flex-1 items-center gap-2 text-muted-foreground">
            <ClockIcon className="size-5 shrink-0" aria-hidden="true" />
            <Skeleton className="h-4 w-24" />
          </div>
          <div className="flex items-center gap-2 text-muted-foreground">
            <TicketIcon className="size-5 shrink-0" aria-hidden="true" />
            <Skeleton className="h-7 w-16 rounded-xl" />
          </div>
        </div>
      </div>
      <div className="flex gap-2">
        <Skeleton className="h-7 w-16 rounded-xl" />
        <Skeleton className="h-7 w-20 rounded-xl" />
        <Skeleton className="h-7 w-14 rounded-xl" />
      </div>
    </Card>
  )
}
