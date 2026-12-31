import type { HTMLAttributes, ReactNode } from 'react'
import { cn } from '../../lib/utils'

export type AppBarProps = HTMLAttributes<HTMLElement> & {
  /** Stays at the top of the screen while the page scrolls (default). */
  sticky?: boolean
}

/** Top bar of the app: 56px tall, with a 2px bottom border and room for the iPhone notch. Lay out its content as children. */
export function AppBar({ sticky = true, className, children, ...props }: AppBarProps) {
  return (
    <header
      className={cn(
        // 56px for the content, plus the border and the notch.
        'z-10 flex h-[calc(3.5rem+2px+env(safe-area-inset-top))] shrink-0 items-center gap-2 border-b-2 border-border bg-card px-4 pt-[env(safe-area-inset-top)] text-card-foreground md:px-6 xl:px-8',
        sticky && 'sticky top-0',
        className,
      )}
      {...props}
    >
      {children}
    </header>
  )
}

/** Title of the app bar: the app name, and optionally the current page after a dot. */
export function AppBarTitle({ title, page, className }: { title: ReactNode; page?: string; className?: string }) {
  return (
    <h1 className={cn('m-0 flex min-w-0 flex-1 items-center gap-2 font-display text-xl font-bold md:text-2xl', className)}>
      <span className="shrink-0">{title}</span>
      {page && (
        <>
          {/* Below `sm` there is no room: the page name is only read by screen readers. */}
          <span aria-hidden="true" className="hidden text-lg opacity-60 sm:inline">
            ·
          </span>
          <span className="sr-only sm:not-sr-only sm:truncate sm:text-lg sm:font-semibold sm:opacity-80 md:text-xl">{page}</span>
        </>
      )}
    </h1>
  )
}
