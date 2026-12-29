import { useCallback, useEffect, useState } from 'react'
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
    }, START_MS)
    return () => window.clearTimeout(timer)
  }, [enabled])

  const end = useCallback(() => {
    setStep(null)
    writeText(TOUR_KEY, TOUR_DONE)
  }, [])
  return { step, setStep, end }
}
