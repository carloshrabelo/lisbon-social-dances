import { type ReactNode, useLayoutEffect, useRef } from 'react'
import { cn } from '../../lib/utils'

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
      {children}
      <span
        ref={bubbleRef}
        aria-hidden="true"
        data-side={side}
        className={cn(
          'pointer-events-none absolute z-20 w-max max-w-[min(16rem,calc(100vw-2rem))] rounded-lg bg-foreground px-2 py-1 text-xs font-bold text-background opacity-0 transition-opacity delay-150 group-focus-within/tooltip:opacity-100 group-hover/tooltip:opacity-100',
          'data-[side=bottom]:top-full data-[side=bottom]:mt-1 data-[side=top]:bottom-full data-[side=top]:mb-1',
          align === 'end' ? 'right-0' : 'left-0',
        )}
      >
        {label}
      </span>
    </span>
  )
}
