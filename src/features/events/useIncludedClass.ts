import { useMemo } from 'react'
import { classHint } from '../../domain/classes'
import type { DanceEvent } from '../../domain/event'

/** A aula certa do evento (os casos duvidosos ficam de fora). */
export function useIncludedClass(event: DanceEvent) {
  const hint = useMemo(() => classHint(event), [event])
  return hint?.certainty === 'yes' ? hint : undefined
}
