import {
  type ComponentProps,
  createContext,
  type FocusEvent,
  type KeyboardEvent,
  type PointerEvent,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from 'react'
import { cn } from '../../lib/utils'
import { useAnchorPosition } from './popper'
import { topLayerReset, useTopLayer } from './portal'

/** True where the label already shows: a control with a tooltip of its own (IconButton, Fab…) does not show it again. */
export const InsideTooltip = createContext(false)

const bubbleLook =
  'pointer-events-none w-max max-w-[min(16rem,calc(100vw-2rem))] rounded-lg wrap-anywhere bg-foreground px-2 py-1 text-xs font-bold text-background'

export type TooltipProps = {
  /** Tooltip text. The element inside must already have the same text as its accessible name. */
  label: string
  children: ReactNode
  /** Side the tooltip opens on, and its horizontal alignment. It flips and shifts to stay on screen. */
  side?: 'top' | 'bottom'
  align?: 'start' | 'end'
  className?: string
}

/** Space kept between the tooltip and the edges of the screen. */
const MARGIN = 8

/**
 * Tooltip that shows right away on hover or keyboard focus (the native `title` is slow and easy to miss). It is only
 * visual (aria-hidden): the accessible name stays on the control itself. When it would leave the screen, it moves to
 * the other side and slides along the edge, keeping 8px from it.
 */
export function Tooltip({ label, children, side = 'top', align = 'end', className }: TooltipProps) {
  const bubbleRef = useRef<HTMLSpanElement>(null)

  // Measured each time it is about to show: the control may have moved since the last time.
  const fit = () => {
    const bubble = bubbleRef.current
    if (!bubble) return
    bubble.style.translate = ''
    bubble.dataset.side = side
    let rect = bubble.getBoundingClientRect()
    if (side === 'top' && rect.top < MARGIN) bubble.dataset.side = 'bottom'
    else if (side === 'bottom' && rect.bottom > window.innerHeight - MARGIN) bubble.dataset.side = 'top'
    rect = bubble.getBoundingClientRect()
    const right = document.documentElement.clientWidth - MARGIN
    const shift = rect.left < MARGIN ? MARGIN - rect.left : rect.right > right ? right - rect.right : 0
    if (shift) bubble.style.translate = `${shift}px 0`
  }

  // Also fitted before it ever shows, so a hidden tooltip near an edge never widens the page.
  useLayoutEffect(() => {
    fit()
    window.addEventListener('resize', fit)
    return () => window.removeEventListener('resize', fit)
    // fit only reads the ref and `side`.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [side, label])

  return (
    <span className={cn('group/tooltip relative inline-flex', className)} onPointerEnter={fit} onFocus={fit}>
      <InsideTooltip value={true}>{children}</InsideTooltip>
      <span
        ref={bubbleRef}
        aria-hidden="true"
        data-side={side}
        className={cn(
          bubbleLook,
          'absolute z-20 opacity-0 transition-opacity delay-150 group-focus-within/tooltip:opacity-100 group-hover/tooltip:opacity-100',
          'data-[side=bottom]:top-full data-[side=bottom]:mt-1 data-[side=top]:bottom-full data-[side=top]:mb-1',
          align === 'end' ? 'right-0' : 'left-0',
        )}
      >
        {label}
      </span>
    </span>
  )
}

/** How long the pointer rests on the control before its tooltip shows. Keyboard focus shows it at once. */
const HOVER_MS = 150

function LabelBubble({ label, anchor }: { label: string; anchor: Element }) {
  const elementRef = useRef<HTMLSpanElement | null>(null)
  useTopLayer(elementRef, true)
  const { ref: place, style } = useAnchorPosition(anchor, true, 'top', 6)
  const ref = useCallback(
    (node: HTMLSpanElement | null) => {
      elementRef.current = node
      place(node)
    },
    [place],
  )
  return (
    <span
      ref={ref}
      popover="manual"
      aria-hidden="true"
      data-tooltip=""
      style={style}
      className={cn(
        topLayerReset,
        bubbleLook,
        'text-center tracking-normal normal-case transition-opacity motion-reduce:transition-none starting:opacity-0',
      )}
    >
      {label}
    </span>
  )
}

type Handler = (event: never) => unknown

/**
 * The tooltip of a control that only shows an icon, without an element around it: spread the returned `props` on the
 * control (yours, with the tooltip's handlers added) and render `tooltip` inside it. It shows on hover and keyboard
 * focus, in the browser's top layer, so no scroll area cuts it and it stays above dialogs. Pressing the control or Esc
 * hides it. Like Tooltip, it is only visual. Without a `label` there is no tooltip.
 */
export function useLabelTooltip<P extends { disabled?: boolean }>(label: string | undefined, props: P, disabled = props.disabled) {
  const inside = useContext(InsideTooltip)
  const [anchor, setAnchor] = useState<Element | null>(null)
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)

  const hide = useCallback(() => {
    clearTimeout(timer.current)
    setAnchor(null)
  }, [])
  // A control disabled under the pointer may never tell that the pointer left.
  useEffect(() => hide, [hide, disabled])

  const show = (element: HTMLElement, delay: number) => {
    if (inside || label === undefined) return
    // Browsers without the Popover API get the native tooltip.
    if (typeof element.showPopover !== 'function') {
      element.title = label
      return
    }
    clearTimeout(timer.current)
    timer.current = setTimeout(() => setAnchor(element), delay)
  }

  const handlers: Record<string, Handler> = {
    // Not on touch, where a tap would leave it open.
    onPointerEnter: (event: PointerEvent<HTMLElement>) => event.pointerType !== 'touch' && show(event.currentTarget, HOVER_MS),
    onPointerLeave: hide,
    onPointerDown: hide,
    onFocus: (event: FocusEvent<HTMLElement>) => event.currentTarget.matches(':focus-visible') && show(event.currentTarget, 0),
    onBlur: hide,
    onKeyDown: (event: KeyboardEvent<HTMLElement>) => ['Escape', 'Enter', ' '].includes(event.key) && hide(),
  }
  // The control's own handlers run first.
  const own = props as Record<string, unknown>
  const merged = Object.entries(handlers).map(([name, handler]) => [
    name,
    (event: never) => {
      ;(own[name] as Handler | undefined)?.(event)
      handler(event)
    },
  ])
  return {
    props: { ...props, ...Object.fromEntries(merged) } as P,
    tooltip: anchor && label !== undefined && <LabelBubble label={label} anchor={anchor} />,
  }
}

export type LabelledButtonProps = ComponentProps<'button'> & {
  /** Accessible name, also shown in a tooltip. */
  label: string
}

/** A plain `<button>` that only shows an icon, named by its `label`: for the small buttons inside other components. */
export function LabelledButton({ label, children, ...own }: LabelledButtonProps) {
  const { props, tooltip } = useLabelTooltip(label, own)
  return (
    <button type="button" aria-label={label} {...props}>
      {children}
      {tooltip}
    </button>
  )
}
