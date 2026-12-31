import { type ReactNode } from 'react'
import { usePresence } from '../../hooks/use-presence'
import { cn } from '../../lib/utils'
import { Modal, type ModalCloseReason, type ModalProps } from './modal'

export type BottomSheetProps = Pick<ModalProps, 'id' | 'finalFocus'> & {
  open: boolean
  /** Asked to close (Esc or a click on the backdrop). Set `open` to false to close. */
  onClose: (reason: ModalCloseReason) => void
  /** Accessible name of the sheet. */
  label: string
  children?: ReactNode
  /** Bottom bar, which stays in view while the content scrolls. */
  footer?: ReactNode
  /** A click on the backdrop does not close it, e.g. a form with unsaved changes. */
  disableBackdropClick?: boolean
  className?: string
}

/**
 * The phone sheet: a panel as tall as its content that slides up from the bottom, with a handle and no header. It is a
 * Modal, like Drawer: the focus stays inside, Esc and a click on the backdrop close it, and the page behind does not
 * scroll.
 */
export function BottomSheet({
  id,
  open,
  onClose,
  label,
  children,
  footer,
  disableBackdropClick = false,
  finalFocus,
  className,
}: BottomSheetProps) {
  // Same timing as the Modal, which fades the backdrop while the panel slides.
  const { shown } = usePresence(open, 200)
  return (
    <Modal
      id={id}
      open={open}
      onClose={onClose}
      label={label}
      disableBackdropClick={disableBackdropClick}
      finalFocus={finalFocus}
      // Only the panel moves; `overflow-visible` keeps the hidden panel from scrolling into place (see Drawer).
      className="mx-0 mt-auto mb-0 w-full max-w-none scale-none overflow-visible p-0 opacity-100"
    >
      <div
        className={cn(
          'mx-auto flex max-h-[85dvh] w-full flex-col rounded-t-2xl bg-card pb-[env(safe-area-inset-bottom)] text-card-foreground shadow-xl transition-transform duration-200 ease-out motion-reduce:transition-none md:max-w-2xl',
          // translate-none, not translate-y-0: a translate makes the panel the box that fixed layers inside it are placed in.
          shown ? 'translate-none' : 'translate-y-full',
          className,
        )}
      >
        {/* Visual drag handle. */}
        <div aria-hidden="true" className="flex shrink-0 justify-center pt-2 pb-1">
          <span className="h-1 w-10 rounded-full bg-border" />
        </div>
        {/* relative: absolute content (sr-only text, for one) scrolls and is clipped here, instead of making the panel scroll. */}
        <div className="relative min-h-0 flex-1 overflow-y-auto px-4 pb-4">{children}</div>
        {footer && <div className="shrink-0 border-t border-border px-4 py-3">{footer}</div>}
      </div>
    </Modal>
  )
}
