import { useMemo } from 'react'
import { classHint } from '../../domain/classes'
import type { DanceEvent } from '../../domain/event'
import { isFeatureEnabled } from '../../lib/featureFlags'

/** A aula certa do evento, com a flag ligada (senão `undefined`). */
export function useClassBefore(event: DanceEvent) {
  const hint = useMemo(() => classHint(event), [event])
  return isFeatureEnabled('classes') && hint?.certainty === 'yes' ? hint : undefined
}
