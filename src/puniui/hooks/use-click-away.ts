import { type RefObject, useEffect, useRef } from 'react'

export type ClickAwayEvent = 'pointerdown' | 'pointerup' | 'click'

/**
 * Calls `onClickAway` when a press starts (or ends, with `event`) outside `ref`. Presses inside any of `ignore` (e.g.
 * the button that toggles the element) do not count.
 */
export function useClickAway(
  ref: RefObject<Element | null>,
  onClickAway: (event: Event) => void,
  {
    enabled = true,
    event = 'pointerdown',
    ignore = [],
  }: { enabled?: boolean; event?: ClickAwayEvent; ignore?: readonly (Element | null)[] } = {},
) {
  // Always the latest callback and ignored elements, without re-adding the listener.
  const latest = useRef({ onClickAway, ignore })
  latest.current = { onClickAway, ignore }

  useEffect(() => {
    if (!enabled) return
    const listener = (e: Event) => {
      const target = e.target as Node | null
      if (!target || !target.isConnected) return
      if (ref.current?.contains(target)) return
      if (latest.current.ignore.some((element) => element?.contains(target))) return
      latest.current.onClickAway(e)
    }
    document.addEventListener(event, listener)
    return () => document.removeEventListener(event, listener)
  }, [ref, enabled, event])
}
