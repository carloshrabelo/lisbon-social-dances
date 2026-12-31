import { cva } from 'class-variance-authority'
import { type ReactNode, useId } from 'react'
import { cn } from '../../lib/utils'

// Only a disabled control dims the box: a disabled <option> inside a select must not.
/**
 * Classes of the box around a text input: 36 or 44px tall, a 2px border that turns primary while the input has focus,
 * and red with `error`. Inputs inside it are transparent and borderless.
 */
export const inputBoxVariants = cva(
  'relative flex w-full items-center gap-2 rounded-xl border-2 bg-card text-card-foreground transition-colors has-[:is(input,select,textarea):disabled]:cursor-not-allowed has-[:is(input,select,textarea):disabled]:opacity-60',
  {
    variants: {
      size: { small: 'min-h-9 px-2.5 text-sm', medium: 'min-h-11 px-3' },
      error: {
        true: 'border-destructive focus-within:border-destructive',
        false: 'border-input focus-within:border-primary hover:border-muted-foreground/40 focus-within:hover:border-primary',
      },
    },
    defaultVariants: { size: 'medium', error: false },
  },
)

/** Classes of the native input inside an input box. */
export const bareInput =
  'h-full min-w-0 flex-1 bg-transparent py-2 outline-none placeholder:text-muted-foreground disabled:cursor-not-allowed'

export type FieldOwnProps = {
  /** Name of the field, shown above it. */
  label?: ReactNode
  /** Keeps the label for screen readers only. */
  hideLabel?: boolean
  /** Text under the field: a hint, or the error message with `error`. */
  helperText?: ReactNode
  /** Red border and helper text. Also sets `aria-invalid`. */
  error?: boolean
  /** Marks the label with an asterisk (the input also gets `required`). */
  required?: boolean
  /** Takes the whole width of its container. By default the field is at most 320px wide. */
  fullWidth?: boolean
}

export type FieldProps = FieldOwnProps & {
  id?: string
  className?: string
  /** At the end of the line under the control, across from the helper text, e.g. a character count. */
  helperEnd?: ReactNode
  /** Renders the control, with the ids that connect it to the label and helper text. */
  children: (ids: { id: string; labelId: string; describedBy: string | undefined }) => ReactNode
}

/** Label, control and helper text, connected for screen readers. The base of every text-like input. */
export function Field({
  label,
  hideLabel,
  helperText,
  error,
  required,
  fullWidth,
  helperEnd,
  id: givenId,
  className,
  children,
}: FieldProps) {
  const autoId = useId()
  const id = givenId ?? autoId
  const labelId = `${id}-label`
  const helperId = `${id}-helper`
  const helper = helperText && (
    <p id={helperId} className={cn('m-0 text-xs', error ? 'font-bold text-destructive-ink' : 'text-muted-foreground')}>
      {helperText}
    </p>
  )
  return (
    <div className={cn('flex flex-col gap-1.5', fullWidth ? 'w-full' : 'w-full max-w-xs', className)}>
      {label !== undefined && (
        <label id={labelId} htmlFor={id} className={cn('text-sm font-bold', hideLabel && 'sr-only')}>
          {label}
          {required && (
            <span aria-hidden="true" className="ml-0.5 text-destructive-ink">
              *
            </span>
          )}
        </label>
      )}
      {children({ id, labelId, describedBy: helperText ? helperId : undefined })}
      {helperEnd ? (
        <div className="flex items-start justify-between gap-3">
          {helper || <span />}
          {helperEnd}
        </div>
      ) : (
        helper
      )}
    </div>
  )
}
