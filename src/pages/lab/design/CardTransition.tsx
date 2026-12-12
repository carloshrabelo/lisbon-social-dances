import { ArrowCounterClockwiseIcon, CaretLeftIcon } from '@phosphor-icons/react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useCallback, useEffect, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { Card } from '../../../components/ui/Card'
import { Button, IconButton } from '../../../components/ui/Button'
import { Segmented } from '../../../components/ui/Segmented'
import { Switch } from '../../../components/ui/Switch'
import { shiftMockEvents } from '../../../api/mockDates'
import { itemsInWindow } from '../../../api/eventsCache'
import { type DanceEvent, toDanceEvent } from '../../../domain/event'
import type { GCalEvent } from '../../../domain/gcal'
import { addDays, lisbonMidnight, todayIso } from '../../../lib/dates'
import { EventCard, EventCardSkeleton } from '../../../features/events/EventCard'
import { EventDetails } from '../../../features/events/EventDetails'
import { BackToLab } from '../components/BackToLab'

// Protótipo: abrir os detalhes do evento com transição de elemento compartilhado (View Transitions API)
// em vez do drawer entrando pela direita. O card e a tela de detalhes recebem o mesmo
// `view-transition-name`, e os pedaços marcados com `data-vt` (título, local, horário, preço, estilos,
// no EventCard e no EventDetails) também: o navegador anima posição e tamanho entre os dois. Sem
// suporte (Firefox antigo), abre direto, sem animação.

type Mode = 'slide' | 'morph' | 'parts'

/** Pedaços pareados em cada modo: "Card se abre" só leva o título; "Card continua" leva todos. */
const PARTS: Record<Exclude<Mode, 'slide'>, readonly string[]> = {
  morph: ['title'],
  parts: ['title', 'venue', 'time', 'price', 'genres'],
}
const ALL_PARTS = PARTS.parts
const CARD = 'proto-event-card'
const partName = (part: string) => `proto-part-${part}`
/** Câmera lenta: quantas vezes mais devagar rodam as animações (View Transition, "Atual" e o fade da lista). */
const SLOW_FACTOR = 5

/**
 * Deixa mais devagar as animações que estão rodando (Web Animations API: vale para as do CSS, as
 * transições e os pseudo-elementos da View Transition, em qualquer navegador que tenha a API).
 */
function slowDownRunning() {
  for (const animation of document.getAnimations()) {
    if (animation.playbackRate === 1) animation.playbackRate = 1 / SLOW_FACTOR
  }
}

/** A View Transition cria as animações dos pseudo-elementos quando fica pronta. */
const slowDownTransition = (transition: ViewTransition) => void transition.ready.then(slowDownRunning, () => {})

const supportsViewTransitions = typeof document !== 'undefined' && 'startViewTransition' in document

/** Atraso de rede simulado: o skeleton aparece ao abrir a página e a cada "Resetar". */
const LOAD_MS = 1200
const QUERY_KEY = ['lab-card-transition-mock']

/** Eventos do mock (src/mocks/events.json) com as datas perto de hoje, em qualquer ambiente: os próximos 8. */
async function loadMockEvents(): Promise<DanceEvent[]> {
  await new Promise((resolve) => setTimeout(resolve, LOAD_MS))
  const mock = await import('../../../mocks/events.json')
  const today = todayIso()
  const items = shiftMockEvents(mock.default.items as GCalEvent[], today)
  return itemsInWindow(items, lisbonMidnight(today), lisbonMidnight(addDays(today, 7)))
    .filter((item) => item.status !== 'cancelled')
    .map(toDanceEvent)
    .sort((a, b) => a.start.getTime() - b.start.getTime())
    .slice(0, 8)
}

/** Curvas para comparar (animation-timing-function), da usada no app às com rebote. */
const EASINGS = [
  { id: 'emphasized', label: 'Enfatizada (atual)', value: 'cubic-bezier(0.2, 0, 0, 1)' },
  { id: 'ease-out', label: 'ease-out', value: 'ease-out' },
  { id: 'ease-in-out', label: 'ease-in-out', value: 'ease-in-out' },
  { id: 'linear', label: 'Linear', value: 'linear' },
  { id: 'overshoot', label: 'Passa e volta', value: 'cubic-bezier(0.34, 1.56, 0.64, 1)' },
  {
    id: 'spring',
    label: 'Mola',
    // Mola amostrada com linear(): passa do ponto, volta e assenta.
    value:
      'linear(0, 0.009, 0.035 2.1%, 0.141, 0.281 6.7%, 0.723 12.9%, 0.938 16.7%, 1.017, 1.077, 1.121, 1.149 24.3%, 1.159, 1.163, 1.161, 1.154 29.9%, 1.129 32.8%, 1.051 39.6%, 1.017 43.1%, 0.991, 0.977 51%, 0.974 53.8%, 0.975 57.1%, 0.997 69.8%, 1.003 76.9%, 1)',
  },
] as const
type EasingId = (typeof EASINGS)[number]['id']
const DURATIONS = [200, 350, 500, 800] as const
type Duration = (typeof DURATIONS)[number]

/**
 * O card: o grupo anima posição e tamanho (com os cantos do card) e recorta as fotos de antes e depois,
 * que ficam no tamanho natural, presas no canto de cima (sem esticar o texto); o resto do conteúdo troca
 * com um crossfade. Os pedaços só se movem, também sem esticar.
 */
const PART_GROUPS = ALL_PARTS.map((part) => `::view-transition-group(${partName(part)})`).join(',\n')
const PART_IMAGES = ALL_PARTS.map((part) => `::view-transition-old(${partName(part)}),\n::view-transition-new(${partName(part)})`).join(
  ',\n',
)
/** O trecho que muda com as escolhas da página (e que vale copiar). */
const motionCss = (easing: string, duration: number) => `::view-transition-group(${CARD}),
${PART_GROUPS} {
  animation-duration: ${duration}ms;
  animation-timing-function: ${easing};
}`

/** O crossfade do "Card se abre" acompanha a duração (proporções dos 350ms originais). */
const transitionCss = (easing: string, duration: number) => `
${motionCss(easing, duration)}
::view-transition-group(${CARD}) {
  overflow: clip;
  border-radius: 16px;
  background-color: var(--bg);
}
::view-transition-old(${CARD}),
::view-transition-new(${CARD}) {
  height: auto;
  width: 100%;
  object-fit: none;
  object-position: top left;
}
::view-transition-old(${CARD}) { animation: ${Math.round(duration * 0.57)}ms ease-out both proto-fade-out; }
::view-transition-new(${CARD}) {
  animation: ${Math.round(duration * 0.71)}ms ease-in ${Math.round(duration * 0.14)}ms both proto-fade-in;
}
${PART_IMAGES} {
  height: 100%;
  width: auto;
  object-fit: none;
  object-position: top left;
}
/* "Card continua", sem fade nenhum: os pedaços só se movem (a foto nova, opaca, no lugar da antiga
   desde o início) e o conteúdo do outro lado aparece revelado pela moldura que cresce (ou encolhe). */
${ALL_PARTS.map((part) => `:root[data-proto-mode='parts']::view-transition-old(${partName(part)})`).join(',\n')} {
  display: none;
}
${ALL_PARTS.map((part) => `:root[data-proto-mode='parts']::view-transition-new(${partName(part)})`).join(',\n')} {
  animation: none;
}
:root[data-proto-mode='parts']::view-transition-old(${CARD}) {
  display: none;
}
:root[data-proto-mode='parts']::view-transition-new(${CARD}) {
  animation: none;
}
@keyframes proto-fade-out { to { opacity: 0; } }
@keyframes proto-fade-in { from { opacity: 0; } }
`

const setName = (element: Element | null | undefined, name: string) => {
  if (element instanceof HTMLElement) element.style.viewTransitionName = name
}

/** Dá (ou tira) os nomes da transição a um card ou à tela de detalhes: a moldura e os pedaços do modo. */
function nameAll(root: Element | null | undefined, parts: readonly string[], on: boolean) {
  if (!root) return
  setName(root, on ? CARD : '')
  for (const element of root.querySelectorAll('[data-vt]')) {
    const part = (element as HTMLElement).dataset.vt ?? ''
    setName(element, on && parts.includes(part) ? partName(part) : '')
  }
}

const detailsScreen = () => document.querySelector('[data-proto-details]')

/** O modo vai no <html> durante a transição: o CSS de cada modo escolhe como os pseudo-elementos animam. */
function markMode(transition: ViewTransition, mode: Mode) {
  const root = document.documentElement
  root.dataset.protoMode = mode
  void transition.finished.finally(() => delete root.dataset.protoMode)
}

export default function CardTransition() {
  const queryClient = useQueryClient()
  const query = useQuery({ queryKey: QUERY_KEY, queryFn: loadMockEvents, staleTime: Infinity })
  const events = query.data ?? []
  const [mode, setMode] = useState<Mode>('morph')
  const [openSlug, setOpenSlug] = useState<string | null>(null)
  const [slow, setSlow] = useState(false)
  const [easingId, setEasingId] = useState<EasingId>('emphasized')
  const [duration, setDuration] = useState<Duration>(350)
  const easing = EASINGS.find((item) => item.id === easingId)!.value
  const top = useRef<HTMLDivElement>(null)
  const cards = useRef(new Map<string, HTMLElement>())

  // Câmera lenta: cada animação ou transição do CSS que começa na página roda mais devagar (as da View
  // Transition são tratadas em `open`/`close`, quando ela fica pronta).
  useEffect(() => {
    if (!slow) return
    document.addEventListener('animationstart', slowDownRunning, true)
    document.addEventListener('transitionrun', slowDownRunning, true)
    return () => {
      document.removeEventListener('animationstart', slowDownRunning, true)
      document.removeEventListener('transitionrun', slowDownRunning, true)
    }
  }, [slow])

  const opened = events.find((event) => event.slug === openSlug)

  const open = (slug: string) => {
    if (mode === 'slide' || !supportsViewTransitions) return setOpenSlug(slug)
    const parts = PARTS[mode]
    const card = cards.current.get(slug)
    nameAll(card, parts, true)
    const transition = document.startViewTransition(() => {
      // Os nomes passam do card para a tela de detalhes no mesmo quadro em que ela aparece.
      nameAll(card, parts, false)
      flushSync(() => setOpenSlug(slug))
      nameAll(detailsScreen(), parts, true)
    })
    markMode(transition, mode)
    if (slow) slowDownTransition(transition)
    void transition.finished.catch(() => {})
  }

  const close = useCallback(() => {
    if (!openSlug) return
    if (mode === 'slide' || !supportsViewTransitions) return setOpenSlug(null)
    const parts = PARTS[mode]
    const card = cards.current.get(openSlug)
    const transition = document.startViewTransition(() => {
      flushSync(() => setOpenSlug(null))
      nameAll(card, parts, true)
    })
    markMode(transition, mode)
    if (slow) slowDownTransition(transition)
    void transition.finished.finally(() => nameAll(card, parts, false))
  }, [mode, openSlug, slow])

  /**
   * Simula o carregamento de novo: fecha os detalhes sem animação, limpa os nomes, descarta os eventos
   * (a lista volta ao skeleton até o mock "chegar") e sobe a página. Roda sozinho ao
   * trocar de animação, para comparar as duas a partir do mesmo ponto.
   */
  const reset = (nextMode: Mode = mode) => {
    for (const card of cards.current.values()) nameAll(card, ALL_PARTS, false)
    flushSync(() => {
      setOpenSlug(null)
      setMode(nextMode)
    })
    void queryClient.resetQueries({ queryKey: QUERY_KEY })
    top.current?.scrollIntoView({ block: 'start' })
  }

  return (
    <div ref={top} className="mx-auto max-w-3xl scroll-mt-20 space-y-4">
      <style>{transitionCss(easing, duration)}</style>
      <BackToLab />
      <p className="text-sm text-fg-muted">
        Eventos do mock (src/mocks/events.json), com as datas perto de hoje. Toque num card para abrir os detalhes. <strong>Atual</strong>:
        a tela de detalhes entra pela direita, como o drawer do app. <strong>Card se abre</strong>: o card cresce até virar a tela de
        detalhes, o título desliza até o header e o resto do conteúdo troca com um crossfade. <strong>Card continua</strong>: o card cresce
        e o título, o local, o horário, o preço e os estilos deslizam até o lugar deles nos detalhes; o resto aparece conforme o card se
        expande, sem fade (View Transitions API). Voltar faz o caminho inverso.
        {!supportsViewTransitions && ' Este navegador não tem View Transitions: as opções abrem sem animação.'}
      </p>
      <div className="flex flex-wrap items-center gap-2">
        <Segmented
          label="Transição"
          className="flex flex-1"
          options={[
            { value: 'slide', label: 'Atual' },
            { value: 'morph', label: 'Card se abre' },
            { value: 'parts', label: 'Card continua' },
          ]}
          value={mode}
          onChange={reset}
        />
        <Button variant="secondary" onClick={() => reset()} disabled={query.isFetching}>
          <ArrowCounterClockwiseIcon className="size-5" aria-hidden="true" />
          Resetar
        </Button>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <select
          value={easingId}
          onChange={(change) => setEasingId(change.target.value as EasingId)}
          aria-label="Curva da animação"
          className="h-11 rounded-lg border-2 border-border bg-surface px-3 text-sm font-semibold"
        >
          {EASINGS.map((item) => (
            <option key={item.id} value={item.id}>
              Curva: {item.label}
            </option>
          ))}
        </select>
        <Segmented
          label="Duração"
          options={DURATIONS.map((value) => ({ value: String(value), label: `${value}ms` }))}
          value={String(duration)}
          onChange={(value) => setDuration(Number(value) as Duration)}
        />
      </div>
      <details className="text-sm">
        <summary className="cursor-pointer font-semibold">CSS da animação</summary>
        <pre className="mt-2 overflow-x-auto rounded-lg bg-surface-muted p-3 text-xs">
          {mode === 'slide'
            ? `transition: transform ${duration}ms ${easing};`
            : motionCss(easing, duration).replaceAll(CARD, 'event-card').replaceAll('proto-part-', 'event-')}
        </pre>
      </details>
      <Switch checked={slow} onChange={setSlow} label={`Câmera lenta (${SLOW_FACTOR}x mais devagar)`} />

      {query.isPending ? (
        <div aria-busy="true" className="space-y-3">
          <span className="sr-only">Carregando eventos…</span>
          {[0, 1, 2, 3].map((index) => (
            <EventCardSkeleton key={index} />
          ))}
        </div>
      ) : events.length === 0 ? (
        <Card>Sem eventos do mock nos próximos 7 dias.</Card>
      ) : (
        <ul className="space-y-3">
          {events.map((event) => (
            <li
              key={event.slug}
              // O card aberto sai da lista (vira a tela de detalhes) e volta para o lugar ao fechar.
              className={mode !== 'slide' && event.slug === openSlug ? 'invisible' : undefined}
              ref={(element) => {
                if (element) cards.current.set(event.slug, element)
                else cards.current.delete(event.slug)
              }}
            >
              <EventCard event={event} onOpen={open} />
            </li>
          ))}
        </ul>
      )}

      {opened && <DetailsScreen event={opened} mode={mode} easing={easing} duration={duration} onClose={close} />}
    </div>
  )
}

/** Tela de detalhes em tela cheia, como o drawer do celular (header com voltar + título). */
function DetailsScreen({
  event,
  mode,
  easing,
  duration,
  onClose,
}: {
  event: DanceEvent
  mode: Mode
  easing: string
  duration: number
  onClose: () => void
}) {
  const slide = mode === 'slide' || !supportsViewTransitions

  useEffect(() => {
    const onKey = (key: KeyboardEvent) => key.key === 'Escape' && onClose()
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [onClose])

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="proto-details-title"
      data-proto-details
      style={slide ? { transitionDuration: `${duration}ms`, transitionTimingFunction: easing } : undefined}
      className={`fixed inset-0 z-50 overflow-y-auto bg-bg text-fg ${slide ? 'transition-transform starting:translate-x-full' : ''}`}
    >
      <header className="sticky top-0 z-10 border-b-2 border-border bg-header pt-[env(safe-area-inset-top)] text-header-fg">
        <div className="flex min-h-14 items-center gap-2 px-2 py-1 md:px-4">
          <IconButton
            label="Voltar"
            icon={<CaretLeftIcon className="size-6" aria-hidden="true" weight="bold" />}
            onClick={onClose}
            className="shrink-0 text-header-fg hover:bg-white/10 hover:text-header-fg"
          />
          <h2 id="proto-details-title" data-vt="title" className="line-clamp-2 min-w-0 flex-1 text-lg leading-snug font-semibold">
            {event.title}
          </h2>
        </div>
      </header>
      <div className="mx-auto flex min-h-[calc(100dvh-3.5rem-env(safe-area-inset-top))] max-w-3xl flex-col px-4 pt-4">
        <EventDetails event={event} showTitle={false} />
      </div>
    </div>
  )
}
