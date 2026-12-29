import { ArrowsInSimpleIcon, ArrowsOutSimpleIcon, CaretLeftIcon, CalendarXIcon } from '@phosphor-icons/react'
import { type ReactNode, type RefObject, useEffect, useId, useLayoutEffect, useRef, useState } from 'react'
import { IconButton } from '../../puniui/components/ui/button'
import { Card } from '../../puniui/components/ui/card'
import { Skeleton } from '../../puniui/components/ui/skeleton'
import type { IsoDate } from '../../lib/dates'
import type { DanceEvent } from '../../domain/event'
import { useModalTransition } from '../../puniui/hooks/use-modal-transition'
import { EventDetails, EventDetailsSkeleton } from './EventDetails'
import { useEventBySlug } from './useEventBySlug'
import { useI18n } from '../../i18n/useI18n'
import { track } from '../../analytics/track'

type ViewProps = { startDate: IsoDate; slug: string; onClose: () => void }

/** Evento aberto: undefined enquanto carrega, null se não existe nas datas carregadas. */
type MaybeEvent = DanceEvent | null | undefined

/**
 * Evento aberto e se ele deve entrar com fade: só quando o skeleton apareceu antes (skeleton then
 * reveal). Com os dados já no HTML, no aparelho ou no cache, aparece direto, sem animação.
 */
function useOpenedEvent(startDate: IsoDate, slug: string): { event: MaybeEvent; reveal: boolean } {
  const event = useEventBySlug(startDate, slug)
  const [reveal, setReveal] = useState(event === undefined)
  if (event === undefined && !reveal) setReveal(true)
  return { event, reveal }
}

function DetailsBody({ event, reveal }: { event: MaybeEvent; reveal: boolean }) {
  const { t } = useI18n()
  if (event === undefined) return <EventDetailsSkeleton />
  if (event === null) {
    return (
      <div className="flex flex-col items-center gap-2 py-12 text-center text-muted-foreground">
        <CalendarXIcon className="size-12" aria-hidden="true" />
        <p className="text-sm">{t.event.notFound}</p>
      </div>
    )
  }
  // O título fica no header fixo (drawer ou painel), não no corpo.
  return <EventDetails event={event} showTitle={false} reveal={reveal} />
}

/**
 * Título do evento no header fixo dos detalhes (é o <h1> da página: recebe o foco ao abrir). Carregando:
 * barra de skeleton; evento inexistente: "não encontrado".
 */
function HeaderTitle({ event, reveal, id, className }: { event: MaybeEvent; reveal: boolean; id: string; className: string }) {
  const { t } = useI18n()
  return (
    <h1 id={id} tabIndex={-1} className={`min-w-0 flex-1 font-semibold break-words outline-none ${className}`}>
      {event === undefined ? (
        <>
          <span className="sr-only">{t.event.loading}</span>
          <Skeleton className="h-6 w-3/4" />
        </>
      ) : event === null ? (
        t.event.notFound
      ) : (
        <span className={reveal ? 'motion-safe:animate-fade-in' : undefined}>{event.title}</span>
      )}
    </h1>
  )
}

/**
 * Altura do header fixo em `--details-sticky-top`, no contêiner que rola (o pai do header: o card do
 * painel ou o dialog do drawer): a linha de "Abrir no mapa" (EventDetails) gruda logo abaixo do título,
 * que pode ter 1, 2 ou mais linhas. `offset` desconta o padding do contêiner (o header do painel gruda
 * 16px acima, sobre o padding).
 */
function useStickyHeaderHeight(header: RefObject<HTMLElement | null>, offset = 0) {
  useLayoutEffect(() => {
    const element = header.current
    const container = element?.parentElement
    if (!element || !container) return
    const update = () => container.style.setProperty('--details-sticky-top', `${element.offsetHeight + offset}px`)
    update()
    const observer = new ResizeObserver(update)
    observer.observe(element)
    return () => observer.disconnect()
  }, [header, offset])
}

/** A partir de `xl`: os detalhes ocupam a coluna do mapa. Voltar, título e expandir fixos no topo. */
export function EventDetailsPanel({
  startDate,
  slug,
  onClose,
  onExpand,
  className = 'flex-1',
}: ViewProps & { onExpand: () => void; className?: string }) {
  const headingId = useId()
  const { t } = useI18n()
  const { event, reveal } = useOpenedEvent(startDate, slug)
  const headerRef = useRef<HTMLDivElement>(null)
  useStickyHeaderHeight(headerRef, -16)

  // Leva o foco para o título ao abrir/trocar de evento.
  useEffect(() => {
    document.getElementById(headingId)?.focus({ preventScroll: true })
    // oxlint-disable-next-line react/exhaustive-effect-dependencies -- gatilho: trocar de evento leva o foco de novo para o título
  }, [slug, headingId])

  return (
    <Card
      variant="card"
      as="section"
      aria-labelledby={headingId}
      // flex-col: o corpo (flex-1) ocupa a altura toda e empurra "Adicionar à agenda" para o rodapé.
      className={`flex min-h-0 flex-col overflow-x-hidden overflow-y-auto pb-0 ${className}`}
      onKeyDown={(keyEvent) => {
        if (keyEvent.key === 'Escape') onClose()
      }}
    >
      {/* -top-4 e -mt-4/pt-4: gruda na borda do card, cobrindo o padding (por onde o texto apareceria). */}
      <div ref={headerRef} className="sticky -top-4 z-10 -mx-4 -mt-4 flex items-start gap-2 bg-card px-4 pt-4 pb-2">
        <IconButton
          {...track('event.close')}
          label={t.event.back}
          icon={<CaretLeftIcon className="size-6" aria-hidden="true" weight="bold" />}
          onClick={onClose}
          className="-ml-2 shrink-0"
        />
        <HeaderTitle event={event} reveal={reveal} id={headingId} className="pt-1.5 text-xl" />
        <IconButton
          {...track('event.expand', 'expand')}
          label={t.event.expandDetails}
          icon={<ArrowsOutSimpleIcon className="size-5" aria-hidden="true" weight="bold" />}
          onClick={onExpand}
        />
      </div>
      <DetailsBody event={event} reveal={reveal} />
    </Card>
  )
}

/**
 * Detalhes na tela toda, num drawer que entra pela direita, como uma página: abaixo de `xl`, sempre; a partir de `xl`,
 * quando o painel é expandido. Com `onCollapse`, um botão os reduz de volta ao painel.
 */
export function EventDetailsDrawer({ startDate, slug, onClose, onCollapse }: ViewProps & { onCollapse?: () => void }) {
  const { t } = useI18n()
  const headingId = useId()
  const { event, reveal } = useOpenedEvent(startDate, slug)
  const dialogRef = useRef<HTMLDialogElement>(null)
  const headerRef = useRef<HTMLElement>(null)
  useStickyHeaderHeight(headerRef)
  // Entra e sai pela direita, como uma página.
  // Reduzir sai com a mesma animação, mas o evento continua aberto (no painel).
  const collapsing = useRef(false)
  const { visible, requestClose } = useModalTransition(dialogRef, () => (collapsing.current && onCollapse ? onCollapse() : onClose()))

  useEffect(() => {
    document.getElementById(headingId)?.focus({ preventScroll: true })
  }, [headingId])

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={headingId}
      // Esc: fecha com animação; quem fecha de fato é a URL (onClose).
      onCancel={(cancelEvent) => {
        cancelEvent.preventDefault()
        requestClose()
      }}
      className={`fixed inset-0 m-0 h-dvh max-h-none w-full max-w-none overflow-y-auto bg-background p-0 text-foreground transition-transform duration-300 ease-out backdrop:bg-black/40 backdrop:transition-opacity backdrop:duration-300 ${
        visible ? 'translate-x-0 backdrop:opacity-100' : 'translate-x-full backdrop:opacity-0'
      }`}
    >
      <DrawerHeader ref={headerRef} onClose={requestClose}>
        <HeaderTitle event={event} reveal={reveal} id={headingId} className="line-clamp-2 text-lg leading-snug" />
        {onCollapse && (
          <IconButton
            {...track('event.expand', 'collapse')}
            label={t.event.collapseDetails}
            icon={<ArrowsInSimpleIcon className="size-5" aria-hidden="true" weight="bold" />}
            onClick={() => {
              collapsing.current = true
              requestClose()
            }}
            className="shrink-0 text-header-fg hover:bg-white/10 hover:text-header-fg xl:justify-self-end"
          />
        )}
      </DrawerHeader>
      {/* A partir de `xl`, a coluna tem o fundo do card, como o painel (e as barras fixas de EventDetails). */}
      <div className="mx-auto flex min-h-[calc(100dvh-3.5rem-env(safe-area-inset-top))] max-w-3xl flex-col border-border px-4 pt-4 xl:border-x-2 xl:bg-card">
        <DetailsBody event={event} reveal={reveal} />
      </div>
    </dialog>
  )
}

/** Header do drawer: voltar + título do evento (até 2 linhas), fixo no topo. */
function DrawerHeader({ ref, onClose, children }: { ref: RefObject<HTMLElement | null>; onClose: () => void; children: ReactNode }) {
  const { t } = useI18n()
  return (
    <header ref={ref} className="sticky top-0 z-10 border-b-2 border-border bg-header pt-[env(safe-area-inset-top)] text-header-fg">
      {/* A partir de `xl`, o título alinha com o texto da coluna (max-w-3xl menos borda e px-4); os botões ficam nas bordas. */}
      <div className="flex min-h-14 items-center gap-2 px-2 py-1 md:px-4 xl:grid xl:grid-cols-[1fr_minmax(0,45.75rem)_1fr] xl:gap-0">
        <IconButton
          {...track('event.close')}
          label={t.event.back}
          icon={<CaretLeftIcon className="size-6" aria-hidden="true" weight="bold" />}
          onClick={onClose}
          className="shrink-0 text-header-fg hover:bg-white/10 hover:text-header-fg"
        />
        {children}
      </div>
    </header>
  )
}
