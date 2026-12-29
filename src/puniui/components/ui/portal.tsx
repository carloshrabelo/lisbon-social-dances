import { type ReactNode, type RefObject, useEffect, useLayoutEffect, useState } from 'react'
import { createPortal } from 'react-dom'

export type PortalProps = {
  children: ReactNode
  /** Where to render the children. Defaults to `document.body`. */
  container?: Element | null
  /** Renders the children in place instead, e.g. inside a scroll area. */
  disablePortal?: boolean
}

/**
 * Renders its children elsewhere in the DOM (at the end of `<body>` by default), so a floating layer escapes the
 * `overflow` and `z-index` of its parents. React events and context still flow as if it were in place. Nothing renders
 * on the server or in the first client render, so the markup matches.
 */
export function Portal({ children, container, disablePortal = false }: PortalProps) {
  const [ready, setReady] = useState(false)
  useEffect(() => setReady(true), [])
  if (disablePortal) return <>{children}</>
  if (!ready) return null
  return createPortal(children, container ?? document.body)
}

/**
 * Puts a `popover="manual"` element in the browser's top layer while `active`, so it shows above an open modal
 * `<dialog>`. The top layer stacks in the order things were shown: a change of `raiseKey` shows it again, on top of a
 * dialog opened after it.
 */
export function useTopLayer(ref: RefObject<HTMLElement | null>, active: boolean, raiseKey?: unknown) {
  useLayoutEffect(() => {
    const element = ref.current
    if (!active || !element || typeof element.showPopover !== 'function') return
    if (element.matches(':popover-open')) element.hidePopover()
    element.showPopover()
    return () => {
      if (element.isConnected && element.matches(':popover-open')) element.hidePopover()
    }
  }, [ref, active, raiseKey])
}

/**
 * The `popover` attribute for useTopLayer: only where the Popover API exists, since without `showPopover` the element
 * would stay hidden. Portals render on the client only, so it never differs from the server markup.
 */
export const topLayerPopover =
  typeof HTMLElement !== 'undefined' && 'showPopover' in HTMLElement.prototype ? ('manual' as const) : undefined

/** Classes that undo the browser's popover box, so the element is placed only by its own classes. */
export const topLayerReset = 'inset-auto m-0 overflow-visible border-0 bg-transparent p-0 text-inherit'
