import { ArrowCounterClockwiseIcon } from '@phosphor-icons/react'
import { useQuery } from '@tanstack/react-query'
import { type ReactNode, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { Button } from '../../../puniui/components/ui/button'
import { Card } from '../../../puniui/components/ui/card'
import { Switch } from '../../../puniui/components/ui/switch'
import { shiftMockEvents } from '../../../api/mockDates'
import { itemsInWindow } from '../../../api/eventsCache'
import { type DanceEvent, toDanceEvent } from '../../../domain/event'
import type { GCalEvent } from '../../../domain/gcal'
import { addDays, lisbonMidnight, todayIso } from '../../../lib/dates'
import { EventCard, EventCardSkeleton } from '../../../features/events/EventCard'
import { Select } from '../../../puniui/components/ui/select'
import { TrackedSegmented } from '../../../components/TrackedSegmented'
import { track } from '../../../analytics/track'
import { TrackArea } from '../../../components/TrackArea'

// Protótipo: o skeleton do card fica na tela e se ajusta ao tamanho do conteúdo que chega, em vez de
// ser trocado de uma vez. Três cards de alturas diferentes chegam juntos, depois de um carregamento.
//   - Troca direta: como o app faz hoje (a altura pula).
//   - Mede a altura: um wrapper com `transition: height` recebe a altura do conteúdo, medida com
//     ResizeObserver (o CSS sozinho não anima `height: auto` quando só o conteúdo muda).
//   - View Transition: cada card tem um `view-transition-name` e o navegador anima o tamanho de cada
//     um entre o skeleton e o card, com crossfade do conteúdo.

type Technique = 'swap' | 'measure' | 'vt'

/** Cards com skeleton antes do carregamento. */
const SLOTS = 3
/** Eventos a mais que entram depois do carregamento, sem skeleton antes (a lista cresce). */
const INJECTED = 3
const TOTAL = SLOTS + INJECTED
/** Carregamento simulado: os três cards chegam juntos depois disso. */
const LOAD_MS = 1000
const slotName = (index: number) => `proto-slot-${index}`

/** Curvas para comparar (animation-timing-function), da enfatizada às com rebote. */
const EASINGS = [
  { id: 'emphasized', label: 'Enfatizada', value: 'cubic-bezier(0.2, 0, 0, 1)' },
  { id: 'ease-out', label: 'ease-out', value: 'ease-out' },
  { id: 'ease-in-out', label: 'ease-in-out', value: 'ease-in-out' },
  { id: 'linear', label: 'Linear', value: 'linear' },
  { id: 'overshoot', label: 'Passa e volta', value: 'cubic-bezier(0.34, 1.56, 0.64, 1)' },
  {
    id: 'spring',
    label: 'Mola (agenda)',
    // A mola do tema (--ease-spring, em index.css), a que a agenda usa.
    value: 'var(--ease-spring)',
  },
] as const
type EasingId = (typeof EASINGS)[number]['id']
const DURATIONS = [200, 350, 500, 800] as const
type Duration = (typeof DURATIONS)[number]

/** Câmera lenta: quantas vezes mais devagar rodam as animações. */
const SLOW_FACTOR = 5

/**
 * Deixa mais devagar as animações que estão rodando (Web Animations API: vale para as transições do
 * CSS e os pseudo-elementos da View Transition).
 */
function slowDownRunning() {
  for (const animation of document.getAnimations()) {
    if (animation.playbackRate === 1) animation.playbackRate = 1 / SLOW_FACTOR
  }
}

const supportsViewTransitions = typeof document !== 'undefined' && 'startViewTransition' in document

/** O CSS de cada técnica (o que vale copiar). */
function techniqueCss(technique: Technique, easing: string, duration: number) {
  if (technique === 'swap') return '/* Nada: o skeleton é trocado pelo card de uma vez. */'
  if (technique === 'measure') return `transition: height ${duration}ms ${easing};\noverflow: hidden;`
  return `::view-transition-group(event-card) {
  animation-duration: ${duration}ms;
  animation-timing-function: ${easing};
  overflow: clip;
  border-radius: 16px;
}
::view-transition-old(event-card),
::view-transition-new(event-card) {
  height: auto;
  width: 100%;
  object-fit: none;
  object-position: top left;
}`
}

/** O CSS da View Transition aplicado a todos os cards. */
const viewTransitionCss = (easing: string, duration: number) =>
  Array.from({ length: TOTAL }, (_, index) => techniqueCss('vt', easing, duration).replaceAll('event-card', slotName(index))).join('\n')

/** Eventos do mock (src/mocks/events.json) com as datas perto de hoje, em qualquer ambiente. */
async function loadMockEvents(): Promise<DanceEvent[]> {
  const mock = await import('../../../mocks/events.json')
  const today = todayIso()
  const items = shiftMockEvents(mock.default.items as GCalEvent[], today)
  return itemsInWindow(items, lisbonMidnight(today), lisbonMidnight(addDays(today, 7)))
    .filter((item) => item.status !== 'cancelled')
    .map(toDanceEvent)
}

/** Eventos de alturas diferentes: título mais curto, título mais longo, os com mais estilos e o resto. */
function pickVaried(events: readonly DanceEvent[]): DanceEvent[] {
  const byTitle = [...events].sort((a, b) => a.title.length - b.title.length)
  const byGenres = [...events].sort((a, b) => b.genres.length - a.genres.length)
  const picked: DanceEvent[] = []
  for (const event of [byTitle[0], byTitle.at(-1), ...byGenres, ...events]) {
    if (event && !picked.includes(event)) picked.push(event)
    if (picked.length === TOTAL) break
  }
  return picked
}

export default function SkeletonResize() {
  const query = useQuery({ queryKey: ['lab-skeleton-resize-mock'], queryFn: loadMockEvents, staleTime: Infinity })
  const picked = useMemo(() => pickVaried(query.data ?? []), [query.data])
  const [technique, setTechnique] = useState<Technique>('measure')
  const [run, setRun] = useState(0)
  const [slow, setSlow] = useState(false)
  const [easingId, setEasingId] = useState<EasingId>('spring')
  const [duration, setDuration] = useState<Duration>(350)
  const easing = EASINGS.find((item) => item.id === easingId)!.value

  // Câmera lenta: cada transição do CSS que começa na página roda mais devagar (as da View Transition
  // são tratadas quando ela fica pronta, em Slots).
  useEffect(() => {
    if (!slow) return
    document.addEventListener('transitionrun', slowDownRunning, true)
    return () => document.removeEventListener('transitionrun', slowDownRunning, true)
  }, [slow])

  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <style>{viewTransitionCss(easing, duration)}</style>
      <p className="text-sm text-muted-foreground">
        Três skeletons viram cards do mock, de alturas diferentes, e mais três eventos entram na lista depois do carregamento.{' '}
        <strong>Troca direta</strong>: como o app faz hoje, a altura pula. <strong>Mede a altura</strong>: o mesmo contêiner cresce ou
        diminui até o tamanho do card (ResizeObserver + <code>transition: height</code>). <strong>View Transition</strong>: o navegador
        anima o tamanho do card e faz o crossfade do skeleton para o conteúdo.
        {!supportsViewTransitions && ' Este navegador não tem View Transitions: essa opção troca direto.'}
      </p>
      <div className="flex flex-wrap items-center gap-2">
        <TrackedSegmented
          trackId="design.option"
          label="Como o skeleton vira o card"
          className="flex flex-1"
          options={[
            { value: 'swap', label: 'Troca direta' },
            { value: 'measure', label: 'Mede a altura' },
            { value: 'vt', label: 'View Transition' },
          ]}
          value={technique}
          onChange={setTechnique}
        />
        <Button
          {...track('design.replay')}
          variant="secondary"
          onClick={() => setRun((value) => value + 1)}
          startIcon={<ArrowCounterClockwiseIcon className="size-5" aria-hidden="true" />}
        >
          Carregar de novo
        </Button>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <TrackArea id="design.option" value="easing">
          <Select
            label="Curva da animação"
            hideLabel
            value={easingId}
            onChange={setEasingId}
            className="w-auto min-w-56"
            options={EASINGS.map((item) => ({ value: item.id, label: `Curva: ${item.label}` }))}
          />
        </TrackArea>
        <TrackedSegmented
          trackId="design.option"
          label="Duração"
          options={DURATIONS.map((value) => ({ value: String(value), label: `${value}ms` }))}
          value={String(duration)}
          onChange={(value) => setDuration(Number(value) as Duration)}
        />
      </div>
      <details className="text-sm">
        <summary {...track('design.option', 'css')} className="cursor-pointer font-semibold">
          CSS da animação
        </summary>
        <pre className="mt-2 overflow-x-auto rounded-lg bg-muted p-3 text-xs">{techniqueCss(technique, easing, duration)}</pre>
      </details>
      <TrackArea id="design.option" value="slow">
        <Switch checked={slow} onChange={setSlow} label={`Câmera lenta (${SLOW_FACTOR}x mais devagar)`} />
      </TrackArea>

      {query.isError ? (
        <Card>Não deu para carregar o mock.</Card>
      ) : query.data && picked.length === 0 ? (
        <Card>Sem eventos do mock nos próximos 7 dias.</Card>
      ) : (
        // A chave recomeça o carregamento ao trocar a técnica, a duração, a câmera lenta ou em "Carregar de novo".
        <Slots
          key={`${technique}-${run}-${duration}-${slow}`}
          events={picked}
          technique={technique}
          easing={easing}
          duration={duration}
          slow={slow}
        />
      )}
    </div>
  )
}

/**
 * Os cards: três começam como skeleton e, no carregamento, viram cards junto com mais três que entram na
 * lista (como numa lista de verdade, que chega com mais itens do que os skeletons).
 */
function Slots({
  events,
  technique,
  easing,
  duration,
  slow,
}: {
  events: readonly DanceEvent[]
  technique: Technique
  easing: string
  duration: number
  slow: boolean
}) {
  const [loaded, setLoaded] = useState(false)
  const slots = useRef<(HTMLElement | null)[]>([])
  const ready = events.length > 0

  useEffect(() => {
    if (!ready) return
    const timer = setTimeout(() => {
      const load = () => setLoaded(true)
      if (technique !== 'vt' || !supportsViewTransitions) return load()
      // Os skeletons recebem nomes antes (o navegador anima cada um até o tamanho do seu card); os cards
      // que entram recebem depois, já na tela nova, e aparecem com fade.
      const name = () =>
        slots.current.forEach((slot, index) => {
          if (slot) slot.style.viewTransitionName = slotName(index)
        })
      name()
      const transition = document.startViewTransition(() => {
        flushSync(load)
        name()
      })
      if (slow) void transition.ready.then(slowDownRunning, () => {})
      void transition.finished.finally(() =>
        slots.current.forEach((slot) => {
          if (slot) slot.style.viewTransitionName = ''
        }),
      )
    }, LOAD_MS)
    return () => clearTimeout(timer)
  }, [ready, technique, slow])

  return (
    // Sem space-y: o espaço entre os cards fica dentro de cada um (pb-3), para crescer junto com o card
    // que entra em vez de aparecer de uma vez.
    <ul aria-busy={!loaded}>
      {SLOT_KEYS.slice(0, loaded ? TOTAL : SLOTS).map((key, index) => {
        const event = events[index]
        const content = event && loaded ? <EventCard event={event} onOpen={() => {}} /> : <EventCardSkeleton />
        return (
          <li
            key={key}
            ref={(element) => {
              slots.current[index] = element
            }}
          >
            {technique === 'measure' ? (
              // Os que entram depois do carregamento começam com altura 0 e crescem até o card.
              <AutoHeight easing={easing} duration={duration} fromZero={index >= SLOTS}>
                <div className="pb-3">{content}</div>
              </AutoHeight>
            ) : (
              <div className="pb-3">{content}</div>
            )}
          </li>
        )
      })}
    </ul>
  )
}

/** Posições fixas dos cards (o mesmo `li` fica na tela do skeleton ao conteúdo). */
const SLOT_KEYS = Array.from({ length: TOTAL }, (_, index) => slotName(index))

/**
 * Contêiner que anima a própria altura até a do conteúdo: mede o de dentro (ResizeObserver) e passa a
 * altura em pixels para o de fora, que tem `transition: height`.
 */
function AutoHeight({
  easing,
  duration,
  fromZero = false,
  children,
}: {
  easing: string
  duration: number
  /** Começa fechado (altura 0) e cresce até o conteúdo: para itens que entram na lista. */
  fromZero?: boolean
  children: ReactNode
}) {
  const inner = useRef<HTMLDivElement>(null)
  const [height, setHeight] = useState<number | undefined>(fromZero ? 0 : undefined)

  useLayoutEffect(() => {
    const element = inner.current
    if (!element) return
    const observer = new ResizeObserver(() => setHeight(element.offsetHeight))
    observer.observe(element)
    return () => observer.disconnect()
  }, [])

  return (
    <div style={{ height, overflow: 'hidden', transition: `height ${duration}ms ${easing}` }}>
      <div ref={inner}>{children}</div>
    </div>
  )
}
