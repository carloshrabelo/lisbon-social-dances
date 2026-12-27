import { type ReactNode, useCallback, useRef } from 'react'
import type { TrackId } from '../analytics/track'
import { CLICKABLE } from '../lib/trackLabels'
import { type TrackTag, useTrackTags } from '../lib/useTrackTags'

type Props = {
  /** Nome no catálogo (src/analytics/track.ts). */
  id: TrackId
  /** Valor fixo, ou calculado para cada clicável (ex.: a opção pelo rótulo, com `byLabel`). */
  value?: string | ((element: HTMLElement) => string | undefined)
  /** Clicáveis a marcar; por padrão todos (CLICKABLE). */
  selector?: string
  /** Outra marcação, para clicáveis que não são deste nome (ex.: o "Todos" de um ToggleGroup). */
  tag?: TrackTag
  children: ReactNode
}

/**
 * Marca com o mesmo nome de rastreamento os clicáveis de um componente da PuniUI que não recebe `data-track` por
 * props (Segmented, ToggleGroup, Tabs, Select, Switch, Checkbox, os pickers), incluindo o popup que ele abrir. Sem
 * caixa própria (display: contents).
 */
export function TrackArea({ id, value, selector = CLICKABLE, tag, children }: Props) {
  const ref = useRef<HTMLDivElement>(null)
  const tagElement = useCallback<TrackTag>(
    (element) => tag?.(element) ?? { id, value: typeof value === 'function' ? value(element) : value },
    [id, value, tag],
  )
  useTrackTags(ref, selector, tagElement)
  return (
    <div ref={ref} className="contents">
      {children}
    </div>
  )
}
