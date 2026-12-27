import { type RefObject, useLayoutEffect } from 'react'
import { track, type TrackId } from '../analytics/track'

/** O rastreamento (data-track) de um elemento, ou nada para deixá-lo sem. */
export type TrackTag = (element: HTMLElement) => { id: TrackId; value?: string } | undefined

/**
 * Marca com `data-track` (src/analytics/track.ts) os elementos clicáveis de um componente da PuniUI, que não
 * recebe esses atributos por props. Remarca quando o conteúdo muda (troca de mês, de opção…) ou quando um elemento
 * abre ou fecha (aria-expanded).
 */
export function useTrackTags(ref: RefObject<HTMLElement | null>, selector: string, tag: TrackTag) {
  useLayoutEffect(() => {
    const root = ref.current
    if (!root) return
    const apply = () => {
      for (const element of root.querySelectorAll<HTMLElement>(selector)) {
        const found = tag(element)
        if (!found) continue
        const attributes = track(found.id, found.value)
        if (element.dataset.track !== attributes['data-track']) element.dataset.track = attributes['data-track']
        const value = 'data-track-value' in attributes ? attributes['data-track-value'] : undefined
        if (value !== undefined && element.dataset.trackValue !== value) element.dataset.trackValue = value
      }
    }
    apply()
    const observer = new MutationObserver(apply)
    // Também quando um estado muda (aberto/fechado): o rastreamento pode depender dele.
    observer.observe(root, { childList: true, subtree: true, attributes: true, attributeFilter: ['aria-expanded'] })
    return () => observer.disconnect()
  }, [ref, selector, tag])
}
