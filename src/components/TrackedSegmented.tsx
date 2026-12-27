import { useLayoutEffect, useRef } from 'react'
import type { TrackId } from '../analytics/track'
import { Segmented, type SegmentedProps } from '../puniui/components/ui/segmented'

/**
 * Segmented da PuniUI com rastreamento de clique: cada opção ganha `data-track` e `data-track-value` (src/analytics/track.ts),
 * que o componente da PuniUI não recebe por props.
 */
export function TrackedSegmented<T extends string>({ trackId, ...props }: SegmentedProps<T> & { trackId: TrackId }) {
  const ref = useRef<HTMLDivElement>(null)
  const { options } = props
  useLayoutEffect(() => {
    ref.current?.querySelectorAll<HTMLElement>('[role="radio"]').forEach((button, index) => {
      button.dataset.track = trackId
      const value = options[index]?.value
      if (value !== undefined) button.dataset.trackValue = value
    })
  }, [trackId, options])
  return (
    <div ref={ref} className="contents">
      <Segmented {...props} />
    </div>
  )
}
