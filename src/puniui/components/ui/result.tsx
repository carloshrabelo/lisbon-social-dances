import type { HTMLAttributes, ReactNode } from 'react'
import { cn } from '../../lib/utils'

export type ResultStatus = 'success' | 'error' | 'info' | 'warning' | '403' | '404' | '500'

const svg = {
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 2.25,
  strokeLinecap: 'round',
  strokeLinejoin: 'round',
} as const

// A status icon on a tinted circle with a 3D base, in the status colour.
const icons: Record<'success' | 'error' | 'info' | 'warning', { badge: string; icon: ReactNode }> = {
  success: {
    badge: 'bg-success text-success-foreground shadow-[0_6px_0_var(--success-shadow)]',
    icon: <path d="M7 12.5l3.25 3.25L17 9" />,
  },
  error: {
    badge: 'bg-destructive text-destructive-foreground shadow-[0_6px_0_var(--destructive-shadow)]',
    icon: <path d="M8 8l8 8M16 8l-8 8" />,
  },
  info: {
    badge: 'bg-info text-info-foreground shadow-[0_6px_0_var(--info-shadow)]',
    icon: <path d="M12 11v6M12 7v.25" />,
  },
  warning: {
    badge: 'bg-warning text-warning-foreground shadow-[0_6px_0_var(--warning-shadow)]',
    icon: <path d="M12 7v6M12 17v.25" />,
  },
}

/** The code in big rounded digits, with a small figure: a lock (403), a magnifier (404) or a plug (500). */
function CodeIllustration({ code }: { code: '403' | '404' | '500' }) {
  const figure = {
    '403': (
      <>
        <rect x="7" y="11" width="10" height="8" rx="2" />
        <path d="M9 11V8.5a3 3 0 016 0V11" />
      </>
    ),
    '404': (
      <>
        <circle cx="11" cy="11" r="5" />
        <path d="M15 15l4 4" />
      </>
    ),
    '500': (
      <>
        <path d="M9 3v4M15 3v4M7 7h10v3a5 5 0 01-10 0V7zM12 15v6" />
      </>
    ),
  }[code]
  return (
    <div aria-hidden="true" className="relative flex items-center justify-center">
      <span className="font-display text-8xl leading-none font-bold tracking-tight text-primary-ink/20">{code}</span>
      <span className="absolute flex size-16 items-center justify-center rounded-full border-2 border-b-4 border-border bg-card text-primary-ink">
        <svg {...svg} className="size-8">
          {figure}
        </svg>
      </span>
    </div>
  )
}

export type ResultProps = Omit<HTMLAttributes<HTMLDivElement>, 'title'> & {
  status?: ResultStatus
  title: ReactNode
  /** A line under the title: what happened and what to do next. */
  subtitle?: ReactNode
  /** Replaces the status icon or illustration. */
  icon?: ReactNode
  /** Buttons under the text, e.g. "Back to the agenda". */
  extra?: ReactNode
  /** The title's element, so it fits the page outline. */
  titleAs?: 'h1' | 'h2' | 'h3'
}

/**
 * The outcome of a task or the state of a page, centred: an icon for success, error, info or warning, or an
 * illustration for the 403, 404 and 500 pages, then a title, a subtitle and actions. Children go below, e.g. details
 * of an error.
 */
export function Result({
  status = 'info',
  title,
  subtitle,
  icon,
  extra,
  titleAs: Title = 'h2',
  children,
  className,
  ...props
}: ResultProps) {
  const visual =
    icon ??
    (status === '403' || status === '404' || status === '500' ? (
      <CodeIllustration code={status} />
    ) : (
      <span aria-hidden="true" className={cn('flex size-20 items-center justify-center rounded-full', icons[status].badge)}>
        <svg {...svg} strokeWidth={3} className="size-10">
          {icons[status].icon}
        </svg>
      </span>
    ))
  return (
    <div className={cn('flex flex-col items-center px-4 py-8 text-center', className)} {...props}>
      <div className="mb-6">{visual}</div>
      <Title className="m-0 text-2xl font-bold">{title}</Title>
      {subtitle && <p className="m-0 mt-2 max-w-md text-muted-foreground">{subtitle}</p>}
      {extra && <div className="mt-6 flex flex-wrap items-center justify-center gap-3">{extra}</div>}
      {children && <div className="mt-6 w-full max-w-md text-left">{children}</div>}
    </div>
  )
}
