import { type ReactNode, useRef } from 'react'
import { useModalTransition } from '../../hooks/use-modal-transition'
import { cn } from '../../lib/utils'

export type BottomSheetProps = {
  id?: string
  /** Accessible name of the sheet. */
  label: string
  /** Called after the closing animation. Unmount the sheet here. */
  onClose: () => void
  children: ReactNode
  /** Fixed footer. Receives `close`, which closes with the animation. */
  footer?: (close: () => void) => ReactNode
  className?: string
}

/**
 * Panel that slides up from the bottom, in a modal <dialog>: focus stays inside, Esc and a click on the dimmed
 * backdrop close it, and the page behind does not scroll. Render it to open it; unmount it in `onClose`.
 */
export function BottomSheet({ id, label, onClose, children, footer, className }: BottomSheetProps) {
  const dialogRef = useRef<HTMLDialogElement>(null)
  const { visible, requestClose } = useModalTransition(dialogRef, onClose)

  return (
    <dialog
      ref={dialogRef}
      id={id}
      aria-label={label}
      onCancel={(event) => {
        event.preventDefault() // Esc: close with the animation
        requestClose()
      }}
      // A click on the <dialog> itself (not its content) is a click on the backdrop.
      onClick={(event) => {
        if (event.target === event.currentTarget) requestClose()
      }}
      className={cn(
        'fixed inset-x-0 top-auto bottom-0 m-0 flex max-h-[85dvh] w-full max-w-none flex-col rounded-t-2xl bg-card p-0 pb-[env(safe-area-inset-bottom)] text-card-foreground shadow-xl transition-transform duration-300 ease-out backdrop:bg-black/40 backdrop:transition-opacity backdrop:duration-300 md:mx-auto md:max-w-2xl',
        // translate-none, not translate-y-0: a translate makes the dialog the box that fixed layers inside it are placed in.
        visible ? 'translate-none backdrop:opacity-100' : 'translate-y-full backdrop:opacity-0',
        className,
      )}
    >
      {/* Visual drag handle. */}
      <div aria-hidden="true" className="flex shrink-0 justify-center pt-2 pb-1">
        <span className="h-1 w-10 rounded-full bg-border" />
      </div>
      {/* relative: absolute content (sr-only text, for one) scrolls and is clipped here, instead of making the dialog scroll. */}
      <div className="relative min-h-0 flex-1 overflow-y-auto px-4 pb-4">{children}</div>
      {footer && <div className="shrink-0 border-t border-border px-4 py-3">{footer(requestClose)}</div>}
    </dialog>
  )
}
