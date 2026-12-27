import { type ReactNode, type RefObject, useCallback, useRef, useState } from 'react'
import { useMediaQuery } from '../../../hooks/use-media-query'
import { type IsoDate } from '../../../lib/dates'
import { useClickAway } from '../../../hooks/use-click-away'
import { useHotkey } from '../../../hooks/use-hotkey'
import { cn } from '../../../lib/utils'
import { BottomSheet } from '../bottom-sheet'
import { CalendarPicker, type CalendarPickerProps } from './calendar'
import { DATE_POPOVER_QUERY } from './date-picker'
import { Field, type FieldOwnProps, inputBoxVariants } from '../field'
import { CalendarIcon } from '../icons'

export type PickerOptions = Pick<CalendarPickerProps, 'locale' | 'weekStartsOn' | 'today' | 'previousMonthLabel' | 'nextMonthLabel'>

export type PickerPopupProps = {
  onClose: () => void
  /** Element holding the button that opened it and the popover (positioned `relative`). A click outside it closes. */
  containerRef: RefObject<HTMLElement | null>
  /** Accessible name of the popover or bottom sheet. */
  label?: string
  popoverClassName?: string
  children: ReactNode
}

/**
 * The layer of the period pickers: a popover under the button from 576px up (Esc or a click outside closes it), and a
 * bottom sheet below that.
 */
export function PickerPopup({ onClose, containerRef, label = 'Choose', popoverClassName, children }: PickerPopupProps) {
  const isXl = useMediaQuery(DATE_POPOVER_QUERY)

  useClickAway(containerRef, onClose, { enabled: isXl })

  useHotkey('escape', onClose, { enabled: isXl, enableInFields: true, preventDefault: false })

  if (isXl)
    return (
      <div
        role="dialog"
        aria-label={label}
        className={cn(
          'absolute top-full left-0 z-30 mt-2 w-80 max-w-[calc(100vw-1rem)] rounded-2xl border-2 border-b-4 border-border bg-popover p-3 text-popover-foreground shadow-md',
          popoverClassName,
        )}
      >
        {children}
      </div>
    )
  return (
    <BottomSheet label={label} onClose={onClose}>
      <div className="flex justify-center pt-2">{children}</div>
    </BottomSheet>
  )
}

export type DatePickerPopupProps = PickerOptions & {
  value: IsoDate
  onSelect: (day: IsoDate) => void
  onClose: () => void
  containerRef: RefObject<HTMLElement | null>
  label?: string
  popoverClassName?: string
}

/** A calendar in a PickerPopup. Picking a day closes it. */
export function DatePickerPopup({
  value,
  onSelect,
  onClose,
  containerRef,
  label = 'Choose a date',
  popoverClassName,
  ...options
}: DatePickerPopupProps) {
  const pick = (day: IsoDate) => {
    onSelect(day)
    onClose()
  }
  return (
    <PickerPopup onClose={onClose} containerRef={containerRef} label={label} popoverClassName={popoverClassName}>
      <CalendarPicker value={value} onSelect={pick} {...options} />
    </PickerPopup>
  )
}

export type TriggerFieldProps = FieldOwnProps & {
  label: ReactNode
  /** Text on the button. */
  display: ReactNode
  disabled?: boolean
  /** Submits the value with a form, in a hidden input. */
  name?: string
  value: string
  size?: 'small' | 'medium'
  className?: string
  /** Renders the popup; call `close` after a pick. */
  renderPopup: (close: () => void, containerRef: RefObject<HTMLDivElement | null>) => ReactNode
}

/** A button that looks like a field, with the label and helper text of Field, and opens a picker. */
export function TriggerField({
  label,
  hideLabel,
  helperText,
  error = false,
  required,
  fullWidth,
  display,
  disabled,
  name,
  value,
  size = 'medium',
  className,
  renderPopup,
}: TriggerFieldProps) {
  const [open, setOpen] = useState(false)
  const containerRef = useRef<HTMLDivElement>(null)
  const close = useCallback(() => setOpen(false), [])
  return (
    <Field
      label={label}
      hideLabel={hideLabel}
      helperText={helperText}
      error={error}
      required={required}
      fullWidth={fullWidth}
      className={className}
    >
      {({ id, labelId, describedBy }) => (
        <div ref={containerRef} className="relative">
          <button
            id={id}
            type="button"
            disabled={disabled}
            aria-haspopup="dialog"
            aria-expanded={open}
            aria-labelledby={`${labelId} ${id}`}
            aria-describedby={describedBy}
            onClick={() => setOpen((current) => !current)}
            className={cn(
              inputBoxVariants({ size, error }),
              'cursor-pointer text-left tabular-nums outline-none disabled:cursor-not-allowed disabled:opacity-60',
              open && !error && 'border-primary',
            )}
          >
            <CalendarIcon aria-hidden="true" className="size-5 shrink-0 text-muted-foreground" />
            <span className="min-w-0 flex-1 truncate">{display}</span>
          </button>
          {name && <input type="hidden" name={name} value={value} />}
          {open && renderPopup(close, containerRef)}
        </div>
      )}
    </Field>
  )
}

export const popupName = (label: ReactNode, fallback: string) => (typeof label === 'string' ? label : fallback)
