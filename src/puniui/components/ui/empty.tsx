import type { ReactNode } from 'react'
import { cn } from '../../lib/utils'

/** An open, empty box: the default picture. */
function EmptyBox({ className }: { className?: string }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 120 80" fill="none" className={className}>
      <ellipse cx="60" cy="70" rx="44" ry="6" className="fill-muted" />
      <path d="M24 34l12-18h48l12 18" className="stroke-border" strokeWidth="3" strokeLinejoin="round" />
      <path
        d="M24 34h24a12 12 0 0024 0h24v26a6 6 0 01-6 6H30a6 6 0 01-6-6z"
        className="fill-card stroke-border"
        strokeWidth="3"
        strokeLinejoin="round"
      />
      <path d="M46 8l4 6M74 8l-4 6M60 4v8" className="stroke-primary/40" strokeWidth="3" strokeLinecap="round" />
    </svg>
  )
}

/** A small tray: the quiet picture, for lists, selects and tables. */
function EmptyTray({ className }: { className?: string }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 64 40" fill="none" className={className}>
      <path d="M8 20l8-12h32l8 12v10a4 4 0 01-4 4H12a4 4 0 01-4-4z" className="stroke-border" strokeWidth="2.5" strokeLinejoin="round" />
      <path d="M8 20h14a10 6 0 0020 0h14" className="stroke-border" strokeWidth="2.5" strokeLinejoin="round" />
    </svg>
  )
}

export type EmptyProps = {
  /** `default`: a larger illustration, for whole pages and cards. `simple`: a small tray, for lists and fields. Your own node, or `false` for none. */
  image?: 'default' | 'simple' | (string & {}) | Exclude<ReactNode, string>
  /** The message. Say what is missing and, if you can, how to get some. */
  description?: ReactNode
  /** An action under the message, e.g. a button that creates the first item. */
  children?: ReactNode
  size?: 'small' | 'medium'
  className?: string
}

/** What to show where there is no data: a picture, a short message and maybe an action. */
export function Empty({ image = 'default', description = 'No data', children, size = 'medium', className }: EmptyProps) {
  const small = size === 'small' || image === 'simple'
  const picture =
    image === 'default' ? (
      <EmptyBox className={small ? 'h-12' : 'h-20'} />
    ) : image === 'simple' ? (
      <EmptyTray className="h-10" />
    ) : (
      image || null
    )
  return (
    <div className={cn('flex flex-col items-center text-center', small ? 'gap-2 py-4' : 'gap-3 py-8', className)}>
      {picture}
      {description !== null && description !== false && (
        <div className={cn('text-muted-foreground', small ? 'text-sm' : 'text-base')}>{description}</div>
      )}
      {children && <div className="mt-1 flex flex-wrap justify-center gap-2">{children}</div>}
    </div>
  )
}
