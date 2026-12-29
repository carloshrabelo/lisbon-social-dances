import { useCallback, useEffect, useState } from 'react'
import { reportAction } from '../../analytics/track'
import { todayIso } from '../../lib/dates'
import { readText, writeText } from '../../lib/storage'
import { shouldShowTour, TOUR_DONE, TOUR_KEY } from './tourWindow'

/** Espera a agenda montar antes de abrir. */
const START_MS = 800
/** Uma vez por carregamento: voltar do mapa para a agenda não recomeça o tour. */
let shown = false

/** Abre o tour das novidades sozinho, no período dele, se `enabled`. `step` é null com o tour fechado. */
export function useFilterTour(enabled: boolean) {
  const [step, setStep] = useState<number | null>(null)
  useEffect(() => {
    if (!enabled || shown || !shouldShowTour(todayIso(), readText(TOUR_KEY))) return
    const timer = window.setTimeout(() => {
      shown = true
      setStep(0)
      reportAction('tour.start')
    }, START_MS)
    return () => window.clearTimeout(timer)
  }, [enabled])

  /** `finished`: foi até o último passo; senão, fechou antes. */
  const end = useCallback(
    (finished: boolean) => {
      if (step === null) return
      if (finished) reportAction('tour.finish')
      else reportAction('tour.close', step + 1)
      setStep(null)
      writeText(TOUR_KEY, TOUR_DONE)
    },
    [step],
  )
  return { step, setStep, end }
}
