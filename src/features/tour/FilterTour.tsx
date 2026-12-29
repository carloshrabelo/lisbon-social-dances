import { useCallback, useEffect, useMemo, useRef } from 'react'
import { useI18n } from '../../i18n/useI18n'
import { type TrackTag, useTrackTags } from '../../lib/useTrackTags'
import { Tour, type TourStep } from '../../puniui/components/ui/tour'

/** A partir deste passo, o tour mostra os blocos do painel de filtros, que precisa estar aberto. */
const PANEL_STEP = 3
/** O drawer dos filtros sobe em 300 ms: só depois disso o alvo está no lugar final. */
const SHEET_MS = 350

type Props = {
  step: number
  /** id do painel de filtros (o aria-controls do botão). */
  filtersId: string
  /** Os filtros abrem num drawer (celular e tablet), com animação. */
  sheet: boolean
  onStep: (step: number) => void
  /** Abre ou fecha o painel de filtros. */
  onPanel: (open: boolean) => void
  onClose: (finished: boolean) => void
}

const block = (name: string) => () => document.querySelector<HTMLElement>(`[data-tour="${name}"]`)

/** Uma tag "Aula incluída" que já está na tela; sem nenhuma, o passo aparece no centro (sem rolar a lista). */
function visibleClassTag() {
  const tags = [...document.querySelectorAll<HTMLElement>('[data-tour="class"]')]
  return (
    tags.find((tag) => {
      const { top, bottom } = tag.getBoundingClientRect()
      return !tag.closest('[aria-hidden="true"]') && top > 0 && bottom > top && bottom < window.innerHeight
    }) ?? null
  )
}

/** Tour das novidades: a tag "Aula incluída" nos cards, exportar a semana, o botão de filtros e os blocos novos do painel. */
export function FilterTour({ step, filtersId, sheet, onStep, onPanel, onClose }: Props) {
  const { t } = useI18n()
  const steps = useMemo<TourStep[]>(
    () => [
      { target: visibleClassTag, ...t.tour.classTag },
      { target: () => document.querySelector<HTMLElement>('[data-track="export.open"]'), ...t.tour.exportWeek, placement: 'top' },
      { target: () => document.querySelector<HTMLElement>(`[aria-controls="${CSS.escape(filtersId)}"]`), ...t.tour.intro },
      { target: block('when'), ...t.tour.when, placement: 'top' },
      { target: block('price'), ...t.tour.price, placement: 'top' },
      { target: block('area'), ...t.tour.area, placement: 'top' },
      { target: block('distance'), ...t.tour.outside, placement: 'top' },
    ],
    [t, filtersId],
  )

  const timer = useRef(0)
  useEffect(() => () => window.clearTimeout(timer.current), [])
  const go = (next: number) => {
    window.clearTimeout(timer.current)
    const opening = next >= PANEL_STEP && step < PANEL_STEP
    onPanel(next >= PANEL_STEP)
    if (opening && sheet) timer.current = window.setTimeout(() => onStep(next), SHEET_MS)
    else onStep(next)
  }

  // O Tour da PuniUI não recebe `data-track` e fica num portal (no body ou no drawer).
  const body = useRef(document.body)
  const tag = useCallback<TrackTag>(
    (element) => {
      const value = String(step + 1)
      if (element.hasAttribute('data-tour-primary')) return step === steps.length - 1 ? { id: 'tour.finish' } : { id: 'tour.next', value }
      return { id: element.getAttribute('aria-label') === t.tour.close ? 'tour.close' : 'tour.back', value }
    },
    [step, steps, t],
  )
  useTrackTags(body, '.filter-tour button', tag)

  return (
    <Tour
      open
      current={step}
      onChange={go}
      onClose={(reason) => onClose(reason === 'finish')}
      steps={steps}
      nextText={t.tour.next}
      prevText={t.tour.back}
      finishText={t.tour.finish}
      closeLabel={t.tour.close}
      stepLabel={t.tour.step}
      className="filter-tour"
    />
  )
}
