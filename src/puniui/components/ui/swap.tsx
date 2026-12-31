import type { ReactNode } from 'react'
import { cn } from '../../lib/utils'

const effects = {
  rotate: { shown: 'scale-100 rotate-0', on: 'scale-50 -rotate-90', off: 'scale-50 rotate-90' },
  flip: {
    shown: 'transform-[perspective(12rem)_rotateY(0deg)]',
    on: 'transform-[perspective(12rem)_rotateY(180deg)]',
    off: 'transform-[perspective(12rem)_rotateY(-180deg)]',
  },
  fade: { shown: '', on: '', off: '' },
}

export type SwapProps = {
  /** Shows `on` instead of `off`. */
  active: boolean
  on: ReactNode
  off: ReactNode
  /** How one turns into the other. */
  effect?: keyof typeof effects
  className?: string
}

/**
 * Two things in the same place, usually icons, that turn into each other: menu and ✕, play and pause. Only the look:
 * put it inside the button that changes the state (e.g. as the `icon` of an IconButton). It is as big as the larger one.
 */
export function Swap({ active, on, off, effect = 'rotate', className }: SwapProps) {
  const layer = (side: 'on' | 'off', shown: boolean) => (
    <span
      // The hidden one is also out of reach for screen readers and the keyboard.
      inert={!shown}
      className={cn(
        'col-start-1 row-start-1 inline-flex items-center justify-center transition duration-300 ease-out motion-reduce:transition-none',
        shown ? cn('opacity-100', effects[effect].shown) : cn('opacity-0', effects[effect][side]),
      )}
    >
      {side === 'on' ? on : off}
    </span>
  )
  return (
    <span className={cn('inline-grid shrink-0 place-items-center', className)}>
      {layer('off', !active)}
      {layer('on', active)}
    </span>
  )
}
