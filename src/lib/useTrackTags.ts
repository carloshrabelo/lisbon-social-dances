import { type RefObject, useLayoutEffect } from 'react'
import { track, type TrackId } from '../analytics/track'

/** O rastreamento (data-track) de um elemento, ou nada para deixá-lo sem. */
export type TrackTag = (element: HTMLElement) => { id: TrackId; value?: string } | undefined

/** Marca (ou remarca) um elemento com o rastreamento; tira o valor antigo quando o novo não tem. */
export function applyTrackTag(element: HTMLElement, found: { id: TrackId; value?: string }) {
  const attributes = track(found.id, found.value)
  if (element.dataset.track !== attributes['data-track']) element.dataset.track = attributes['data-track']
  const value = 'data-track-value' in attributes ? attributes['data-track-value'] : undefined
  if (value === undefined) delete element.dataset.trackValue
  else if (element.dataset.trackValue !== value) element.dataset.trackValue = value
}

/**
 * Marca com `data-track` (src/analytics/track.ts) os elementos clicáveis de um componente da PuniUI, que não
 * recebe esses atributos por props. Remarca quando o conteúdo muda (troca de mês, de opção…) ou quando um estado
 * muda (aria-expanded, aria-label). Popups abertos fora do componente (o calendário de um DatePicker vai para um
 * portal) entram pelo `aria-controls` do botão que os abriu.
 */
export function useTrackTags(ref: RefObject<HTMLElement | null>, selector: string, tag: TrackTag) {
  useLayoutEffect(() => {
    const root = ref.current
    if (!root) return
    const followed = new Set<HTMLElement>()
    const tagWithin = (scope: HTMLElement) => {
      for (const element of scope.querySelectorAll<HTMLElement>(selector)) {
        const found = tag(element)
        if (found) applyTrackTag(element, found)
      }
    }
    const observer = new MutationObserver(() => apply())
    // O popup do Popper entra no body depois do aria-expanded: enquanto falta, observa o body.
    const waitPopup = new MutationObserver(() => apply())
    const observe = (node: HTMLElement) =>
      observer.observe(node, { childList: true, subtree: true, attributes: true, attributeFilter: ['aria-expanded', 'aria-label'] })
    function apply() {
      tagWithin(root!)
      let missing = false
      for (const opener of root!.querySelectorAll<HTMLElement>('[aria-controls][aria-expanded="true"]')) {
        const popup = document.getElementById(opener.getAttribute('aria-controls') ?? '')
        if (!popup) missing = true
        if (!popup || root!.contains(popup)) continue
        tagWithin(popup)
        if (!followed.has(popup)) {
          followed.add(popup)
          observe(popup)
        }
      }
      if (missing) waitPopup.observe(document.body, { childList: true, subtree: true })
      else waitPopup.disconnect()
    }
    apply()
    observe(root)
    return () => {
      observer.disconnect()
      waitPopup.disconnect()
    }
  }, [ref, selector, tag])
}
