import { type ReactNode, useEffect, useState } from 'react'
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
