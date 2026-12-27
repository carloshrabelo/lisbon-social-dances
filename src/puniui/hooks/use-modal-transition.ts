import { type RefObject, useCallback, useEffect, useRef, useState } from 'react'

/** Duration of the enter and exit animations (matches the components' `duration-300`). */
const MODAL_TRANSITION_MS = 300

/**
 * Opens a <dialog> as a modal with enter and exit animations.
 * - Enter: the dialog mounts "closed" (off screen) and becomes `visible` on the next frame.
 * - Exit: `requestClose` sets `visible = false`, waits for the transition and only then calls `onClose`, which
 *   should unmount the component.
 * It also locks page scrolling while the modal is open. With reduced motion, closing is immediate.
 */
export function useModalTransition(dialogRef: RefObject<HTMLDialogElement | null>, onClose: () => void) {
  const [visible, setVisible] = useState(false)
  const closing = useRef(false)
  // Always the latest onClose, without re-running the open effect.
  const onCloseRef = useRef(onClose)
  useEffect(() => {
    onCloseRef.current = onClose
  }, [onClose])

  useEffect(() => {
    const dialog = dialogRef.current
    if (!dialog) return
    if (!dialog.open) dialog.showModal()
    const root = document.documentElement
    const previous = root.style.overflow
    root.style.overflow = 'hidden'
    // Two frames: the first paints the initial state, the second starts the transition.
    let frame = requestAnimationFrame(() => {
      frame = requestAnimationFrame(() => setVisible(true))
    })
    // The browser can close the <dialog> by itself without a `cancel` event: Chrome on Android closes it on the back
    // gesture when there was no tap since it opened. Tell the owner, or it would think the modal is still open.
    const onBrowserClose = () => {
      if (closing.current) return
      closing.current = true
      onCloseRef.current()
    }
    dialog.addEventListener('close', onBrowserClose)
    return () => {
      cancelAnimationFrame(frame)
      dialog.removeEventListener('close', onBrowserClose)
      root.style.overflow = previous
    }
  }, [dialogRef])

  const requestClose = useCallback(() => {
    if (closing.current) return
    closing.current = true
    setVisible(false)
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    window.setTimeout(() => onCloseRef.current(), reduced ? 0 : MODAL_TRANSITION_MS)
  }, [])

  return { visible, requestClose }
}
