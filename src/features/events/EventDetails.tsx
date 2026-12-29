import {
  BellRingingIcon,
  CalendarPlusIcon,
  CaretUpIcon,
  ClockIcon,
  CopyIcon,
  GoogleLogoIcon,
  MapPinIcon,
  NavigationArrowIcon,
  PencilSimpleIcon,
  TicketIcon,
} from '@phosphor-icons/react'
import { type ReactNode, useEffect, useId, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router'
import { Chip } from '../../puniui/components/ui/chip'
import { eventTiming } from './timing'
import { useNow } from '../../hooks/useNow'
import { ClassChip } from './ClassChip'
import { genreChipProps, OTHER_COLOR_CLASSES } from '../../components/ui/genreColors'
import { Skeleton } from '../../puniui/components/ui/skeleton'
import { lisbonDate } from '../../lib/dates'
import type { DanceEvent } from '../../domain/event'
import { visibleGenres } from '../../domain/genres'
import { renderDescription } from './description'
import { EventDistance } from '../location/EventDistance'
import { navigationLink } from '../location/navigationLink'
import { useGeocodedVenue } from '../location/useGeocodedEvents'
import { EventStatusBadge } from './EventStatusBadge'
import { VenueName } from '../content/VenueName'
import { formatDayHeading, formatTimeRange } from './format'
import { CalendarDownloadIcon } from '../../components/icons/CalendarDownloadIcon'
import { NoPriceChips, PriceChips } from '../price/PriceChips'
import { ShareButton } from './ShareButton'
import { useI18n } from '../../i18n/useI18n'
import { Button, buttonVariants } from '../../puniui/components/ui/button'
import { slugify } from '../../domain/slug'
import { eventUrl } from '../../seo/useDocumentHead'
import { untrackEvent, useIsTracked, trackEvent } from '../tracking/trackedEvents'
import { downloadIcs, googleCalendarUrl } from './calendarLinks'
import { track } from '../../analytics/track'
import { type TrackTag, useTrackTags } from '../../lib/useTrackTags'
import { FEATURE_FLAG_SURFACE, isFeatureEnabled } from '../../lib/featureFlags'
import { cn } from '../../puniui/lib/utils'

/**
 * Conteúdo dos detalhes: usado no painel da coluna do mapa (`xl+`) e no drawer (abaixo de `xl`), que
 * mostram o título no header fixo deles (`showTitle={false}`); com o título, em /review/no-price.
 */
export function EventDetails({
  event,
  headingId,
  showTitle = true,
  reveal = false,
}: {
  event: DanceEvent
  headingId?: string
  showTitle?: boolean
  /** Entra com fade: só quando substitui o skeleton (ver useOpenedEvent em SelectedEventView). */
  reveal?: boolean
}) {
  const { t, locale } = useI18n()
  const tracked = useIsTracked(event.id)
  // O link fixo de uma série sem próxima edição mostra a última, que já passou.
  const ended = eventTiming(event, useNow()) === 'ended'
  const instagramPost = t.event.instagramPost
  const html = useMemo(
    () => (event.description ? renderDescription(event.description, { instagramPost }) : ''),
    [event.description, instagramPost],
  )
  // App de navegação do aparelho (Android: seletor de apps; iOS: Apple Maps; desktop: Google Maps).
  // Local fora do venues.json: busca as coordenadas para a rota abrir no ponto certo.
  const venue = useGeocodedVenue(event.venue)
  const directions = venue ? navigationLink(venue) : undefined

  return (
    // Reveal: entra com fade no lugar do skeleton (EventDetailsSkeleton tem o mesmo layout).
    <div className={`flex flex-1 flex-col gap-4 ${reveal ? 'motion-safe:animate-fade-in' : ''}`}>
      <div className="space-y-2">
        {showTitle && (
          <h2 id={headingId} tabIndex={-1} className="text-2xl font-semibold outline-none">
            {event.title}
          </h2>
        )}
        <div className="flex flex-wrap gap-2">
          {event.status ? <EventStatusBadge status={event.status} /> : ended && <EventStatusBadge status="ended" />}
          {event.genres.length > 0
            ? visibleGenres(event.genres).map((genre) => <Chip key={genre} {...genreChipProps(genre)} />)
            : event.rawTag && <Chip colorClassName={OTHER_COLOR_CLASSES}>{event.rawTag}</Chip>}
          <ClassChip event={event} />
        </div>
      </div>

      <dl className="space-y-2 text-sm">
        <Row icon={<ClockIcon className="size-5" aria-hidden="true" />} label={t.event.when}>
          <span className="block">{formatDayHeading(lisbonDate(event.start), locale)}</span>
          <span className="block text-muted-foreground tabular-nums">{formatTimeRange(event, locale)}</span>
        </Row>
        {event.venue && (
          <Row icon={<MapPinIcon className="size-5" aria-hidden="true" />} label={t.event.where}>
            <span className="flex items-baseline justify-between gap-2">
              <VenueName venue={event.venue} />
              <EventDistance venue={event.venue} />
            </span>
            {event.venue.address && <span className="block break-words text-muted-foreground">{event.venue.address}</span>}
          </Row>
        )}
        {/* Chips do preço têm 28px: o ícone centraliza nessa primeira linha (e não na de texto, 20px). */}
        <Row icon={<TicketIcon className="size-5" aria-hidden="true" />} label={t.event.price} line="h-7">
          {event.price ? (
            <PriceChips price={event.price} variant="auto" locale={locale} />
          ) : (
            <NoPriceChips hasDescription={!!event.description} />
          )}
        </Row>
      </dl>

      {/* Divisor entre as informações e a descrição, com "Abrir no mapa" à direita, centralizado na linha.
          Fixo logo abaixo do header com o título (drawer ou painel) enquanto a descrição rola: a altura
          do header vem em --details-sticky-top (SelectedEventView), pois o título pode ter várias
          linhas. Fundo igual ao de cada um (drawer bg-background, painel bg-card) e largura total
          (-mx-4 px-4) para a descrição passar por baixo; embaixo, um degradê da mesma cor (24px) faz o
          texto sumir aos poucos em vez de cortar seco. -mt-3: o gap-4 + o py-2 davam 24px acima do botão;
          ficam 12px (a margem não muda a posição quando gruda, então o respiro sob o header continua). */}
      {(directions || html) && (
        <div className="sticky top-[var(--details-sticky-top,0px)] z-[5] -mx-4 -mt-3 flex items-center gap-3 bg-background px-4 py-2 after:pointer-events-none after:absolute after:inset-x-0 after:top-full after:h-6 after:bg-linear-to-b after:from-background after:to-transparent xl:bg-card xl:after:from-card">
          <hr aria-hidden="true" className="h-0 flex-1 border-0 border-t-2 border-border" />
          {directions && (
            <a
              {...track('event.open-in-maps', event.slug)}
              href={directions.href}
              {...(directions.external ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
              className={cn(buttonVariants({ variant: 'secondary' }), 'shrink-0')}
            >
              <NavigationArrowIcon className="size-4" aria-hidden="true" />
              {t.event.openInMaps}
            </a>
          )}
        </div>
      )}

      {/* De ponta a ponta (-mx-4 cobre o padding do painel), sem raio. O GCalendar (link externo) por último, no
          azul do Google.
          Só com a flag ff:editor (dev ou ?editor): abre o evento direto no Google Agenda, edita (/edit/<id>: o
          formulário com os dados do evento, que leva ao Google Agenda) ou duplica (o /new abre com os dados deste evento). Amarelo pontilhado e borda tracejada: avisa que é
          recurso de flag, não do app público. */}
      {isFeatureEnabled('editor') && (
        <section
          aria-label={t.event.editInCalendar}
          className={`${FEATURE_FLAG_SURFACE} -mx-4 flex gap-2 rounded-none border-x-0 px-4 py-3`}
        >
          <Link
            {...track('event.edit', event.slug)}
            to={`/edit/${encodeURIComponent(event.id)}`}
            className={cn(buttonVariants({ variant: 'secondary' }), 'min-w-0 flex-1 whitespace-nowrap')}
          >
            <PencilSimpleIcon className="size-4 shrink-0" aria-hidden="true" />
            {t.event.edit}
          </Link>
          <Link
            {...track('event.duplicate', event.slug)}
            to="/new"
            state={{ duplicateOf: event }}
            className={cn(buttonVariants({ variant: 'secondary' }), 'min-w-0 flex-1 whitespace-nowrap')}
          >
            <CopyIcon className="size-4 shrink-0" aria-hidden="true" />
            {t.event.duplicate}
          </Link>
          {event.calendarUrl && (
            <a
              {...track('event.open-google-calendar', event.slug)}
              href={event.calendarUrl}
              target="_blank"
              rel="noopener noreferrer"
              className={cn(
                buttonVariants({ variant: 'secondary' }),
                'min-w-0 flex-1 whitespace-nowrap text-[#1a73e8]! dark:text-[#8ab4f8]!',
              )}
            >
              {/* "G" colado ao texto: o ícone faz as vezes da letra (GCalendar). */}
              <span className="inline-flex items-center">
                <GoogleLogoIcon weight="bold" className="size-[1.1em] shrink-0" aria-label="Google" />
                {t.event.openInCalendar}
              </span>
            </a>
          )}
        </section>
      )}

      {/* Acompanhar mudanças: aparece depois de adicionar à agenda. */}
      {tracked && (
        <p className="flex flex-wrap items-center gap-x-2 text-sm text-muted-foreground">
          <BellRingingIcon className="size-4 shrink-0" aria-hidden="true" />
          {t.tracking.tracked}
          <button
            type="button"
            {...track('event.untrack', event.slug)}
            onClick={() => untrackEvent(event.id)}
            className="min-h-11 cursor-pointer font-bold text-primary-ink underline-offset-2 hover:underline"
          >
            {t.tracking.stop}
          </button>
        </p>
      )}

      {html && <Description html={html} />}

      <ActionsBar event={event} />
    </div>
  )
}

/**
 * Ações fixas no rodapé dos detalhes (sempre à vista, mesmo com descrição longa): "Adicionar à agenda"
 * abre as opções (Google Agenda ou .ics para Apple/Outlook) e o compartilhar fica ao lado, só ícone.
 */
function ActionsBar({ event }: { event: DanceEvent }) {
  const { t } = useI18n()
  const [open, setOpen] = useState(false)
  const barRef = useRef<HTMLDivElement>(null)
  const menuId = useId()

  useEffect(() => {
    if (!open) return
    const onPointer = (pointer: PointerEvent) => {
      if (!barRef.current?.contains(pointer.target as Node)) setOpen(false)
    }
    const onKey = (key: KeyboardEvent) => {
      if (key.key === 'Escape') {
        key.stopPropagation()
        setOpen(false)
      }
    }
    document.addEventListener('pointerdown', onPointer)
    document.addEventListener('keydown', onKey, true)
    return () => {
      document.removeEventListener('pointerdown', onPointer)
      document.removeEventListener('keydown', onKey, true)
    }
  }, [open])

  return (
    <div
      ref={barRef}
      className="sticky bottom-0 z-10 -mx-4 mt-auto border-t-2 border-border bg-card px-4 pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))]"
    >
      {open && (
        <div
          id={menuId}
          className="absolute inset-x-4 bottom-full mb-2 grid gap-2 rounded-2xl border-2 border-b-4 border-border bg-card p-2 shadow-md"
        >
          <a
            {...track('event.add-google', event.slug)}
            href={googleCalendarUrl(event, eventUrl(event.slug))}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => {
              trackEvent(event)
              setOpen(false)
            }}
            className={cn(buttonVariants(), 'w-full')}
          >
            <CalendarPlusIcon className="size-5" aria-hidden="true" />
            {t.tracking.googleCalendar}
          </a>
          <Button
            {...track('event.add-ics', event.slug)}
            variant="secondary"
            className="w-full"
            onClick={() => {
              trackEvent(event)
              downloadIcs(event, eventUrl(event.slug), slugify(event.title) || 'evento')
              setOpen(false)
            }}
            startIcon={<CalendarDownloadIcon className="size-5" />}
          >
            {t.tracking.icsCalendar}
          </Button>
        </div>
      )}
      <div className="flex gap-2">
        <Button
          {...track('event.add-to-calendar', event.slug)}
          className="flex-1"
          aria-expanded={open}
          aria-controls={menuId}
          onClick={() => setOpen((value) => !value)}
          startIcon={<CalendarPlusIcon className="size-5" aria-hidden="true" />}
          endIcon={<CaretUpIcon className={`size-4 transition-transform ${open ? '' : 'rotate-180'}`} aria-hidden="true" />}
        >
          {t.event.addToCalendar}
        </Button>
        <ShareButton event={event} iconOnly />
      </div>
    </div>
  )
}

/** Links da descrição: o tipo do link, nunca a URL (pode ser o perfil de uma pessoa). */
const descriptionLinkTag: TrackTag = (element) => {
  const href = element.getAttribute('href') ?? ''
  const kind = /instagram\.com\/(p|reel)\//.test(href)
    ? 'instagram-post'
    : /instagram\.com/.test(href)
      ? 'instagram'
      : /facebook\.com|fb\.me/.test(href)
        ? 'facebook'
        : 'link'
  return { id: 'event.description-link', value: kind }
}

/** Descrição completa, sem recolher. Links e palavras longas quebram em vez de alargar o painel. */
function Description({ html }: { html: string }) {
  const { t } = useI18n()
  const ref = useRef<HTMLDivElement>(null)
  useTrackTags(ref, 'a[href]', descriptionLinkTag)
  return (
    <section aria-label={t.event.description}>
      <div
        ref={ref}
        className="text-[15px] [overflow-wrap:anywhere] text-foreground [&_a]:text-(--primary-ink) [&_a]:underline"
        // Sanitizado em renderDescription (DOMPurify).
        dangerouslySetInnerHTML={{ __html: html }}
      />
    </section>
  )
}

/**
 * Linha de informação: ícone (20px) à esquerda, centralizado na primeira linha do conteúdo. `line` é a
 * altura dessa primeira linha: h-5 para texto `text-sm` (20px), h-7 para chips (28px). Com o conteúdo
 * em várias linhas, o ícone continua na primeira.
 */
function Row({ icon, label, line = 'h-5', children }: { icon: ReactNode; label: string; line?: 'h-5' | 'h-7'; children: ReactNode }) {
  return (
    <div className="flex gap-2">
      <dt className={`flex shrink-0 items-center text-muted-foreground ${line}`}>
        {icon}
        <span className="sr-only">{label}</span>
      </dt>
      <dd className="min-w-0 flex-1">{children}</dd>
    </div>
  )
}

/**
 * Enquanto os eventos carregam (ex.: link direto para /event/<slug>/). Skeleton then reveal: mesmo
 * layout e alturas dos detalhes (chips, Quando/Onde/Preço, divisor com "Abrir no mapa", descrição e a
 * barra de "Adicionar à agenda" no rodapé), então o conteúdo entra com fade no lugar sem nada pular.
 */
export function EventDetailsSkeleton() {
  const { t } = useI18n()
  return (
    <div aria-busy="true" className="flex flex-1 flex-col gap-4">
      <span className="sr-only">{t.event.loading}</span>
      <div className="flex gap-2">
        <Skeleton className="h-7 w-16 rounded-xl" />
        <Skeleton className="h-7 w-20 rounded-xl" />
      </div>

      <div className="space-y-2">
        <SkeletonRow lines={['w-32', 'w-24']} />
        <SkeletonRow lines={['w-3/4', 'w-1/2']} />
        <div className="flex gap-2">
          <Skeleton className="size-5 shrink-0 self-center rounded-full" />
          <Skeleton className="h-7 w-24 rounded-xl" />
        </div>
      </div>

      {/* Divisor com "Abrir no mapa" (h-9), com o mesmo -mt-3/py-2 da linha real. */}
      <div className="-mt-3 flex items-center gap-3 py-2">
        <hr aria-hidden="true" className="h-0 flex-1 border-0 border-t-2 border-border" />
        <Skeleton className="h-9 w-36 rounded-2xl" />
      </div>

      <div className="space-y-2">
        <Skeleton className="h-4 w-full" />
        <Skeleton className="h-4 w-11/12" />
        <Skeleton className="h-4 w-full" />
        <Skeleton className="h-4 w-2/3" />
      </div>

      <div className="sticky bottom-0 -mx-4 mt-auto border-t-2 border-border bg-card px-4 pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))]">
        <div className="flex gap-2">
          <Skeleton className="h-11 flex-1 rounded-2xl" />
          <Skeleton className="size-11 rounded-2xl" />
        </div>
      </div>
    </div>
  )
}

/** Linha de Quando/Onde: ícone de 20px e duas linhas de texto `text-sm` (20px cada). */
function SkeletonRow({ lines }: { lines: [string, string] }) {
  return (
    <div className="flex gap-2">
      <Skeleton className="size-5 shrink-0 rounded-full" />
      <div className="min-w-0 flex-1 space-y-1 py-0.5">
        {lines.map((width) => (
          <Skeleton key={width} className={`h-4 ${width}`} />
        ))}
      </div>
    </div>
  )
}
