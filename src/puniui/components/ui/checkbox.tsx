import { cva } from 'class-variance-authority'
import { type ChangeEvent, type InputHTMLAttributes, type ReactNode, useEffect, useRef } from 'react'
import { cn } from '../../lib/utils'
import { colorVars } from './button'
import { CheckIcon, MinusIcon } from './icons'

export type ControlColor = keyof typeof colorVars
export type ControlSize = 'small' | 'medium' | 'large'

const box = cva('relative inline-flex shrink-0 items-center justify-center', {
  variants: {
    size: { small: 'size-5 [--icon:--spacing(3.5)]', medium: 'size-6 [--icon:--spacing(4)]', large: 'size-7 [--icon:--spacing(5)]' },
    color: colorVars,
  },
  defaultVariants: { size: 'medium', color: 'primary' },
})

/** Label next to a checkbox or radio: the whole row is clickable and at least 44px tall. */
export const controlLabel =
  'inline-flex min-h-11 cursor-pointer items-center gap-3 text-sm font-semibold has-disabled:cursor-not-allowed has-disabled:opacity-60'

export type CheckboxProps = Omit<InputHTMLAttributes<HTMLInputElement>, 'type' | 'size' | 'color' | 'onChange'> & {
  /** Text next to the checkbox. Clicking it also toggles the checkbox. */
  label?: ReactNode
  /** Neither checked nor unchecked, e.g. "select all" when only some items are selected. Shows a dash. */
  indeterminate?: boolean
  onChange?: (checked: boolean, event: ChangeEvent<HTMLInputElement>) => void
  color?: ControlColor
  size?: ControlSize
}

/** A native checkbox in the theme: 2px border, filled with the colour and a check when checked. */
export function Checkbox({ label, indeterminate = false, onChange, color, size, className, ...props }: CheckboxProps) {
  const ref = useRef<HTMLInputElement>(null)
  useEffect(() => {
    if (ref.current) ref.current.indeterminate = indeterminate
  }, [indeterminate])

  const control = (
    <span className={cn(box({ size, color }), label === undefined && className)}>
      <input
        ref={ref}
        type="checkbox"
        aria-checked={indeterminate ? 'mixed' : undefined}
        onChange={(event) => onChange?.(event.target.checked, event)}
        className={cn(
          'peer size-full cursor-pointer appearance-none rounded-lg border-2 border-input bg-card transition-colors hover:border-muted-foreground/50 disabled:cursor-not-allowed',
          'checked:border-[color:var(--btn)] checked:bg-[color:var(--btn)] indeterminate:border-[color:var(--btn)] indeterminate:bg-[color:var(--btn)]',
          'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring',
        )}
        {...props}
      />
      <CheckIcon className="pointer-events-none absolute size-(--icon) text-[color:var(--btn-fg)] opacity-0 peer-checked:opacity-100 peer-indeterminate:opacity-0" />
      <MinusIcon className="pointer-events-none absolute size-(--icon) text-[color:var(--btn-fg)] opacity-0 peer-indeterminate:opacity-100" />
    </span>
  )
  // Without a label, an invisible 40px hit area around the small box (the label element passes the tap to the input).
  if (label === undefined) return <label className="touch-target inline-flex align-middle">{control}</label>
  return (
    <label className={cn(controlLabel, className)}>
      {control}
      {label}
    </label>
  )
}
