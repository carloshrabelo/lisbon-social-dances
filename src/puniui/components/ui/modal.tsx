import { type ReactNode, type RefObject, useEffect, useRef } from 'react'
import { cn } from '../../lib/utils'
import { usePresence } from '../../hooks/use-presence'
import { useScrollLock } from '../../hooks/use-scroll-lock'

export type ModalCloseReason = 'escapeKeyDown' | 'backdropClick'

export type ModalProps = {
  /** Id of the `<dialog>`, e.g. for the `aria-controls` of the button that opens it. */
  id?: string
  open: boolean
  /** Asked to close (Esc or a click on the backdrop). Set `open` to false to close. */
  onClose?: (reason: ModalCloseReason) => void
  /** Accessible name, or the id of the element that names it. */
  label?: string
  labelledBy?: string
  describedBy?: string
  /** A click on the backdrop does not ask to close. */
  disableBackdropClick?: boolean
  role?: 'dialog' | 'alertdialog'
  /** Element that gets the focus when it closes. The one that had it before opening by default. */
  finalFocus?: RefObject<HTMLElement | null>
  children: ReactNode
  /** Classes of the `<dialog>`, which centers the children by default. */
  className?: string
}

/** Duration of the open and close transitions. */
const TRANSITION_MS = 200

/**
 * The base of every modal layer: a native `<dialog>` opened with `showModal()`, so the page behind cannot be reached
 * (focus, clicks, screen readers), a dimmed backdrop, Esc, and focus back where it was on close. It locks the page
 * scroll and fades in and out. It has no surface of its own: Dialog and BottomSheet add one.
 */
export function Modal({
  id,
  open,
  onClose,
  label,
  labelledBy,
  describedBy,
  disableBackdropClick = false,
  role,
  finalFocus,
  children,
  className,
}: ModalProps) {
  const { mounted, shown } = usePresence(open, TRANSITION_MS)
  const dialogRef = useRef<HTMLDialogElement>(null)
  useScrollLock(mounted)
  // Always the latest props, without opening the dialog again.
  const latest = useRef({ open, onClose, finalFocus })
  latest.current = { open, onClose, finalFocus }

  useEffect(() => {
    const dialog = dialogRef.current
    if (!mounted || !dialog) return
    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null
    if (!dialog.open) dialog.showModal()
    // The browser can close the <dialog> without a `cancel` event: Chrome on Android does it on the back gesture when
    // there was no tap since it opened. Ask the owner to close too, and open it again if the owner keeps it.
    let frame = 0
    const onBrowserClose = () => {
      if (!latest.current.open) return
      latest.current.onClose?.('escapeKeyDown')
      frame = requestAnimationFrame(() => {
        if (latest.current.open && !dialog.open) dialog.showModal()
      })
    }
    dialog.addEventListener('close', onBrowserClose)
    return () => {
      cancelAnimationFrame(frame)
      dialog.removeEventListener('close', onBrowserClose)
      dialog.close()
      // The <dialog> has already left the page here, so the browser cannot put the focus back by itself.
      const target = latest.current.finalFocus?.current ?? opener
      if (target?.isConnected) target.focus()
    }
  }, [mounted])

  if (!mounted) return null
  return (
    <dialog
      ref={dialogRef}
      id={id}
      role={role === 'alertdialog' ? 'alertdialog' : undefined}
      aria-label={label}
      aria-labelledby={labelledBy}
      aria-describedby={describedBy}
      onCancel={(event) => {
        // React bubbles a nested <dialog>'s cancel up to this one: only its own Esc closes this dialog.
        if (event.target !== event.currentTarget) return
        event.preventDefault() // Esc: the owner decides, and the close is animated.
        onClose?.('escapeKeyDown')
      }}
      // A click on the <dialog> itself (outside its content) is a click on the backdrop.
      onClick={(event) => {
        if (event.target === event.currentTarget && !disableBackdropClick) onClose?.('backdropClick')
      }}
      className={cn(
        'm-auto max-h-none max-w-none bg-transparent p-4 text-foreground transition duration-200 ease-out backdrop:bg-black/50 backdrop:transition-opacity backdrop:duration-200 motion-reduce:transition-none',
        // scale-none, not scale-100: any scale makes the dialog the box that fixed layers inside it (Popper) are placed in.
        // Closing, it takes no more clicks: a second tap must not pick something else.
        shown ? 'scale-none opacity-100 backdrop:opacity-100' : 'pointer-events-none scale-95 opacity-0 backdrop:opacity-0',
        className,
      )}
    >
      {children}
    </dialog>
  )
}
