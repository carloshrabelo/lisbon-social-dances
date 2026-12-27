import type { ReactNode } from 'react'
import { cn } from '../../lib/utils'
import { focusRing } from './button'

export type SwitchProps = {
  checked: boolean
  onChange: (checked: boolean) => void
  /** Text next to the switch, inside a <label>: clicking it also toggles the switch. */
  label?: ReactNode
  /** Or the id of an element that names the switch, when the text is elsewhere (aria-labelledby). */
  labelledBy?: string
  describedBy?: string
  disabled?: boolean
  className?: string
}

/** On/off control (role="switch"): primary track when on, with a sliding knob. */
export function Switch({ checked, onChange, label, labelledBy, describedBy, disabled, className }: SwitchProps) {
  const control = (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-labelledby={labelledBy}
      aria-describedby={describedBy}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={cn(
        'touch-target h-7 w-12 shrink-0 cursor-pointer rounded-full border-2 transition-colors disabled:cursor-not-allowed disabled:opacity-60 motion-reduce:transition-none',
        focusRing,
        checked ? 'border-primary bg-primary' : 'border-border bg-muted',
        label === undefined && className,
      )}
    >
      <span
        aria-hidden="true"
        className={cn(
          'absolute top-0.5 left-0.5 size-5 rounded-full bg-white shadow transition-transform motion-reduce:transition-none',
          checked && 'translate-x-5',
        )}
      />
    </button>
  )
  if (label === undefined) return control
  return (
    <label className={cn('inline-flex min-h-11 cursor-pointer items-center gap-3 text-sm font-medium', className)}>
      {control}
      {label}
    </label>
  )
}
