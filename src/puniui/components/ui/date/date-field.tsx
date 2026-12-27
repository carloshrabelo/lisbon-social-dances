import { type ReactNode } from 'react'
import { formatShortDate, type IsoDate } from '../../../lib/dates'
import { cn } from '../../../lib/utils'
import { DatePicker } from './date-picker'
import { type FieldOwnProps } from '../field'
import { type PickerOptions } from './picker-popup'

export type DateFieldProps = PickerOptions &
  FieldOwnProps & {
    label: ReactNode
    value: IsoDate
    onChange: (value: IsoDate) => void
    disabled?: boolean
    /** Submits the value with a form, in a hidden input. */
    name?: string
    size?: 'small' | 'medium'
    className?: string
  }

/**
 * A date in a button that looks like a field ("Wed, 12/16/2026") and opens the calendar. A `DatePicker` with
 * `trigger="button"`, kept for its simpler `value` and `onChange`.
 */
export function DateField({
  value,
  onChange,
  locale = 'en',
  weekStartsOn = 1,
  today,
  previousMonthLabel,
  nextMonthLabel,
  ...field
}: DateFieldProps) {
  return (
    <DatePicker
      {...field}
      trigger="button"
      value={value}
      onChange={(next) => next && onChange(next)}
      locale={locale}
      firstWeekday={weekStartsOn}
      today={today}
      previousMonthLabel={previousMonthLabel}
      nextMonthLabel={nextMonthLabel}
      dateFormat={formatShortDate}
    />
  )
}

export type RangeFieldsProps = PickerOptions & {
  from: IsoDate
  setFrom: (value: IsoDate) => void
  to: IsoDate
  setTo: (value: IsoDate) => void
  fromLabel?: string
  toLabel?: string
  className?: string
}

/** "From" and "To" date fields for a period. */
export function RangeFields({ from, setFrom, to, setTo, fromLabel = 'From', toLabel = 'To', className, ...options }: RangeFieldsProps) {
  return (
    <div className={cn('flex flex-wrap items-start gap-3', className)}>
      <DateField label={fromLabel} value={from} onChange={setFrom} className="w-auto min-w-44" {...options} />
      <DateField label={toLabel} value={to} onChange={setTo} className="w-auto min-w-44" {...options} />
    </div>
  )
}
