import { type CSSProperties, type ReactNode, type Ref, useCallback, useLayoutEffect, useState } from 'react'
import { cn } from '../../lib/utils'
import { Portal } from './portal'
import { usePresence } from '../../hooks/use-presence'

export type Side = 'top' | 'bottom' | 'left' | 'right'
export type Placement = Side | `${Side}-start` | `${Side}-end`

/** Space kept between the floating element and the edges of the screen. */
const EDGE = 8

const opposite: Record<Side, Side> = { top: 'bottom', bottom: 'top', left: 'right', right: 'left' }

/**
 * Where to put a floating box of `size` next to `anchor` (both in viewport pixels): on the asked side, or on the
 * opposite one when it does not fit there and fits there; then moved back inside the screen.
 */
export function computePosition(
  anchor: DOMRect,
  size: { width: number; height: number },
  placement: Placement,
  offset: number,
  flip = true,
) {
  const [askedSide, align = 'center'] = placement.split('-') as [Side, 'start' | 'end' | undefined]
  const room: Record<Side, number> = {
    top: anchor.top - offset - EDGE,
    bottom: window.innerHeight - anchor.bottom - offset - EDGE,
    left: anchor.left - offset - EDGE,
    right: window.innerWidth - anchor.right - offset - EDGE,
  }
  const needed = (side: Side) => (side === 'top' || side === 'bottom' ? size.height : size.width)
  const side =
    flip && room[askedSide] < needed(askedSide) && room[opposite[askedSide]] >= needed(opposite[askedSide])
      ? opposite[askedSide]
      : askedSide

  let top: number
  let left: number
  if (side === 'top' || side === 'bottom') {
    top = side === 'bottom' ? anchor.bottom + offset : anchor.top - offset - size.height
    left = align === 'start' ? anchor.left : align === 'end' ? anchor.right - size.width : anchor.left + anchor.width / 2 - size.width / 2
  } else {
    left = side === 'right' ? anchor.right + offset : anchor.left - offset - size.width
    top = align === 'start' ? anchor.top : align === 'end' ? anchor.bottom - size.height : anchor.top + anchor.height / 2 - size.height / 2
  }
  left = Math.max(EDGE, Math.min(left, window.innerWidth - size.width - EDGE))
  top = Math.max(EDGE, Math.min(top, window.innerHeight - size.height - EDGE))
  return { top, left, side }
}

/**
 * Keeps `floating` next to `anchor` while open: on scroll (of any parent), on resize, and when either changes size.
 * Returns a callback ref for the floating element, its style (`position: fixed`) and the side it ended on.
 */
export function useAnchorPosition(anchor: Element | null, active: boolean, placement: Placement, offset: number, flip = true) {
  const [floating, setFloating] = useState<HTMLElement | null>(null)
  const [position, setPosition] = useState<{ top: number; left: number; side: Side } | null>(null)

  const update = useCallback(() => {
    if (!anchor || !floating) return
    setPosition(
      computePosition(
        anchor.getBoundingClientRect(),
        { width: floating.offsetWidth, height: floating.offsetHeight },
        placement,
        offset,
        flip,
      ),
    )
  }, [anchor, floating, placement, offset, flip])

  useLayoutEffect(() => {
    if (!active) return
    update()
    window.addEventListener('scroll', update, true)
    window.addEventListener('resize', update)
    const observer = new ResizeObserver(update)
    if (anchor) observer.observe(anchor)
    if (floating) observer.observe(floating)
    return () => {
      window.removeEventListener('scroll', update, true)
      window.removeEventListener('resize', update)
      observer.disconnect()
    }
  }, [active, update, anchor, floating])

  // Hidden until measured, so it does not flash in the corner.
  const style: CSSProperties = position
    ? { position: 'fixed', top: position.top, left: position.left }
    : { position: 'fixed', top: 0, left: 0, visibility: 'hidden' }
  return { ref: setFloating, style, side: position?.side ?? (placement.split('-')[0] as Side) }
}

/** Initial nudge of the enter animation: from the anchor's side. */
const enterFrom: Record<Side, string> = {
  bottom: '-translate-y-1',
  top: 'translate-y-1',
  left: 'translate-x-1',
  right: '-translate-x-1',
}

export type PopperProps = {
  open: boolean
  /** The element it floats next to. */
  anchorEl: Element | null
  /** Side and alignment, e.g. `bottom-start`. It moves to the opposite side when there is no room. */
  placement?: Placement
  /** Gap to the anchor, in px. */
  offset?: number
  /** Stays on the asked side even without room. */
  disableFlip?: boolean
  /** Renders in place instead of at the end of `<body>`. */
  disablePortal?: boolean
  /** Receives the side it ended on, e.g. to point an arrow. */
  children: ReactNode | ((side: Side) => ReactNode)
  id?: string
  role?: string
  /** Accessible name of the floating element, e.g. when `role` is `dialog`. */
  'aria-label'?: string
  className?: string
  ref?: Ref<HTMLDivElement>
}

/**
 * Floats its children next to an anchor element and keeps them there. Nothing else: no surface, no focus handling, no
 * closing on Esc or outside clicks (Popover adds those). Fades in and out.
 */
export function Popper({
  open,
  anchorEl,
  placement = 'bottom',
  offset = 8,
  disableFlip = false,
  disablePortal = false,
  children,
  id,
  role,
  'aria-label': ariaLabel,
  className,
  ref,
}: PopperProps) {
  const { mounted, shown } = usePresence(open, 150)
  const { ref: floatingRef, style, side } = useAnchorPosition(anchorEl, mounted, placement, offset, !disableFlip)
  if (!mounted || !anchorEl) return null
  return (
    // Inside a modal <dialog> the layer must stay in the dialog: the dialog is in the top layer, above the rest of
    // the page, and the page around it is inert.
    <Portal disablePortal={disablePortal} container={anchorEl.closest('dialog')}>
      <div
        ref={(node) => {
          floatingRef(node)
          if (typeof ref === 'function') ref(node)
          else if (ref) ref.current = node
        }}
        id={id}
        role={role}
        aria-label={ariaLabel}
        style={style}
        data-side={side}
        className={cn(
          'z-50 transition duration-150 ease-out motion-reduce:transition-none',
          shown ? 'translate-x-0 translate-y-0 opacity-100' : cn('opacity-0', enterFrom[side]),
          className,
        )}
      >
        {typeof children === 'function' ? children(side) : children}
      </div>
    </Portal>
  )
}
