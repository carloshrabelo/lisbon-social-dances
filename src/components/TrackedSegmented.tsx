import { useCallback, useRef } from 'react'
import type { TrackId } from '../analytics/track'
import { type TrackTag, useTrackTags } from '../lib/useTrackTags'
import { Segmented, type SegmentedProps } from '../puniui/components/ui/segmented'

/** Segmented da PuniUI com o rastreamento de clique de cada opção (`data-track`, com o valor da opção). */
export function TrackedSegmented<T extends string>({ trackId, ...props }: SegmentedProps<T> & { trackId: TrackId }) {
  const ref = useRef<HTMLDivElement>(null)
  const { options } = props
  const tag = useCallback<TrackTag>(
    (element) => {
      const index = [...(element.parentElement?.querySelectorAll('[role="radio"]') ?? [])].indexOf(element)
      return { id: trackId, value: options[index]?.value }
    },
    [trackId, options],
  )
  useTrackTags(ref, '[role="radio"]', tag)
  return (
    <div ref={ref} className="contents">
      <Segmented {...props} />
    </div>
  )
}
