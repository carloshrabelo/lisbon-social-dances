import { cn } from '../../lib/utils'

const sizes = { small: 'size-4', medium: 'size-5', large: 'size-8' }
const colors = {
  inherit: '',
  primary: 'text-primary-ink',
  success: 'text-success-ink',
  error: 'text-destructive-ink',
  warning: 'text-warning-ink',
  info: 'text-info-ink',
}

export type SpinnerProps = {
  size?: keyof typeof sizes
  /** Defaults to the current text colour. */
  color?: keyof typeof colors
  /** Text shown next to the spinner, and announced to screen readers. */
  label?: string
  className?: string
}

/**
 * Spinning ring for work in progress. It stands still with reduced motion. With `label`, it shows the text next to it
 * inside a `role="status"`; without one, it is decorative (put it in something that already says it is loading).
 */
export function Spinner({ size = 'medium', color = 'inherit', label, className }: SpinnerProps) {
  const ring = (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      fill="none"
      className={cn('shrink-0 animate-spin motion-reduce:animate-none', sizes[size], colors[color], !label && className)}
    >
      <circle cx="12" cy="12" r="9" stroke="currentColor" strokeOpacity="0.25" strokeWidth="3" />
      <path d="M21 12a9 9 0 0 0-9-9" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
    </svg>
  )
  if (!label) return ring
  return (
    <span role="status" className={cn('inline-flex items-center gap-1.5', className)}>
      {ring}
      {label}
    </span>
  )
}
