import type { ReactNode } from 'react'
import { cn } from '../../lib/utils'

const colors = {
  primary: 'bg-primary',
  success: 'bg-success',
  error: 'bg-destructive',
  warning: 'bg-warning',
  info: 'bg-info',
}

export type ProgressBarProps = {
  /** Progress from 0 to `max`. Leave it out for an indeterminate bar (work in progress, size unknown). */
  value?: number
  max?: number
  /** Accessible name. Also shown above the bar with `showLabel`. */
  label: string
  showLabel?: boolean
  /** Shows the percentage above the bar. */
  showValue?: boolean
  /** Text read by screen readers instead of the number, e.g. "12 of 28". */
  valueText?: string
  color?: keyof typeof colors
  /** Splits the bar into this many segments, e.g. 4 for the steps of a form. Needs `value`. */
  steps?: number
  className?: string
}

/** Horizontal progress bar (role="progressbar"), continuous or in `steps`. */
export function ProgressBar({
  value,
  max = 100,
  label,
  showLabel = false,
  showValue = false,
  valueText,
  color = 'primary',
  steps,
  className,
}: ProgressBarProps) {
  const determinate = value !== undefined
  const percent = determinate && max > 0 ? Math.min(100, Math.max(0, Math.round((value / max) * 100))) : 0
  return (
    <div className={cn('space-y-1', className)}>
      {(showLabel || (showValue && determinate)) && (
        <div className="flex justify-between gap-2 text-xs text-muted-foreground">
          <span>{showLabel && label}</span>
          {showValue && determinate && <span className="tabular-nums">{percent}%</span>}
        </div>
      )}
      <div
        role="progressbar"
        aria-label={label}
        aria-valuemin={determinate ? 0 : undefined}
        aria-valuemax={determinate ? max : undefined}
        aria-valuenow={determinate ? value : undefined}
        aria-valuetext={determinate ? valueText : undefined}
        className={cn('h-2', steps && determinate ? 'flex gap-1' : 'overflow-hidden rounded-full bg-muted')}
      >
        {steps && determinate ? (
          // One segment per step, filled while the progress has reached it.
          Array.from({ length: steps }, (_, index) => (
            <div
              key={index}
              className={cn(
                'h-full flex-1 rounded-full transition-colors duration-300 motion-reduce:transition-none',
                (index + 1) / steps <= percent / 100 + 1e-9 ? colors[color] : 'bg-muted',
              )}
            />
          ))
        ) : (
          <div
            className={cn(
              'h-full rounded-full',
              colors[color],
              determinate
                ? 'transition-[width] duration-500'
                : 'w-2/5 animate-progress-indeterminate motion-reduce:w-full motion-reduce:animate-none motion-reduce:opacity-50',
            )}
            style={determinate ? { width: `${percent}%` } : undefined}
          />
        )}
      </div>
    </div>
  )
}

const strokes = {
  primary: 'stroke-primary',
  success: 'stroke-success',
  error: 'stroke-destructive',
  warning: 'stroke-warning',
  info: 'stroke-info',
}

const circleSizes = { small: 32, medium: 56, large: 96 }

export type ProgressCircleProps = {
  /** Progress from 0 to `max`. Leave it out for an indeterminate ring. */
  value?: number
  max?: number
  /** Accessible name. */
  label: string
  /** Shows the percentage in the middle (or `children`, e.g. "12/28"). Not on `small`. */
  showValue?: boolean
  valueText?: string
  color?: keyof typeof strokes
  size?: keyof typeof circleSizes
  /** Width of the ring, in px. */
  thickness?: number
  /** Replaces the percentage in the middle. */
  children?: ReactNode
  className?: string
}

/**
 * Circular progress (role="progressbar"): a ring that fills clockwise from the top, with the percentage in the middle.
 * Without `value` an arc turns, and stands still with reduced motion.
 */
export function ProgressCircle({
  value,
  max = 100,
  label,
  showValue = false,
  valueText,
  color = 'primary',
  size = 'medium',
  thickness,
  children,
  className,
}: ProgressCircleProps) {
  const determinate = value !== undefined
  const percent = determinate && max > 0 ? Math.min(100, Math.max(0, Math.round((value / max) * 100))) : 0
  const pixels = circleSizes[size]
  const stroke = thickness ?? (size === 'small' ? 4 : size === 'medium' ? 6 : 9)
  const radius = (pixels - stroke) / 2
  const length = 2 * Math.PI * radius
  const center = (showValue || children) && size !== 'small'
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={determinate ? 0 : undefined}
      aria-valuemax={determinate ? max : undefined}
      aria-valuenow={determinate ? value : undefined}
      aria-valuetext={determinate ? valueText : undefined}
      className={cn('relative inline-flex shrink-0 items-center justify-center', className)}
      style={{ width: pixels, height: pixels }}
    >
      <svg
        aria-hidden="true"
        viewBox={`0 0 ${pixels} ${pixels}`}
        className={cn('size-full -rotate-90', !determinate && 'animate-spin motion-reduce:animate-none')}
      >
        <circle cx={pixels / 2} cy={pixels / 2} r={radius} fill="none" strokeWidth={stroke} className="stroke-muted" />
        <circle
          cx={pixels / 2}
          cy={pixels / 2}
          r={radius}
          fill="none"
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={length}
          // Indeterminate: a quarter of the ring, turning.
          strokeDashoffset={determinate ? length * (1 - percent / 100) : length * 0.75}
          className={cn(strokes[color], determinate && 'transition-[stroke-dashoffset] duration-500 motion-reduce:transition-none')}
        />
      </svg>
      {center && (
        <span aria-hidden="true" className={cn('absolute font-bold tabular-nums', size === 'large' ? 'text-xl' : 'text-xs')}>
          {children ?? (determinate ? `${percent}%` : null)}
        </span>
      )}
    </div>
  )
}
