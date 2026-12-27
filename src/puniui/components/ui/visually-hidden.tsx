import type { ElementType, HTMLAttributes } from 'react'
import { cn } from '../../lib/utils'

export type VisuallyHiddenProps = HTMLAttributes<HTMLElement> & {
  /** The element to render: `span` by default; `a` for a skip link (pass `href`). */
  as?: ElementType
  /** Shows the content while it has the keyboard focus, as a pill at the top left: for skip links. */
  focusable?: boolean
  href?: string
}

/**
 * Content for screen readers only: it is read but takes no room on screen, e.g. the name of an icon-only control or
 * extra context for a link. With `focusable`, it appears while it has focus, which makes a "Skip to content" link.
 */
export function VisuallyHidden({ as: Component = 'span', focusable = false, className, ...props }: VisuallyHiddenProps) {
  return (
    <Component
      {...props}
      className={cn(
        'sr-only',
        focusable &&
          'focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-xl focus:border-2 focus:border-b-4 focus:border-primary-shadow focus:bg-primary focus:px-4 focus:py-2 focus:font-bold focus:text-primary-foreground focus:no-underline focus:outline-2 focus:outline-offset-2 focus:outline-ring',
        className,
      )}
    />
  )
}
