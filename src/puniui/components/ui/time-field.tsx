import { type KeyboardEvent, type SVGProps, useEffect, useRef, useState } from 'react'
import { formatTime, type IsoTime, parseTime, timeParts, toIsoTime } from '../../lib/dates'
import { useClickAway } from '../../hooks/use-click-away'
import { cn } from '../../lib/utils'
import { Button, IconButton } from './button'
import { bareInput, Field, type FieldOwnProps, inputBoxVariants } from './field'

const ClockIcon = (props: SVGProps<SVGSVGElement>) => (
  <svg
    aria-hidden="true"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth={2}
    strokeLinecap="round"
    strokeLinejoin="round"
    {...props}
  >
    <circle cx="12" cy="12" r="9" />
    <path d="M12 7v5l3 2" />
  </svg>
)

export type TimeFieldProps = FieldOwnProps & {
  label: string
  /** `HH:mm` (or `HH:mm:ss` with `seconds`), 24-hour; null when empty. */
  value: IsoTime | null
  onChange: (value: IsoTime | null) => void
  /** Shows and picks the time on a 12-hour clock, with AM and PM. The value stays 24-hour. */
  hour12?: boolean
  /** Adds seconds. */
  seconds?: boolean
  /** Minutes offered in the picker: 1 (default), 5, 15… Typing still takes any minute. */
  minuteStep?: number
  /** Seconds offered in the picker. */
  secondStep?: number
  /**
   * Earliest time that can be picked, `HH:mm` (inclusive). With `max` earlier than `min` the range crosses midnight:
   * `min="22:00" max="02:00"` allows 22:00 to 02:00.
   */
  min?: IsoTime
  /** Latest time that can be picked, `HH:mm` (inclusive). */
  max?: IsoTime
  /** Message shown when the time is outside `min` and `max`, which also blocks form submission. */
  outOfRangeText?: (min: string, max: string) => string
  /** Locale of the time shown in the field. */
  locale?: string
  disabled?: boolean
  placeholder?: string
  /** Submits the 24-hour value with a form, in a hidden input. */
  name?: string
  size?: 'small' | 'medium'
  /** Name of the button that opens the picker. */
  openLabel?: string
  nowText?: string
  doneText?: string
  className?: string
}

type Column = { key: 'h' | 'm' | 's' | 'p'; label: string; options: { value: number; text: string }[] }

const toSeconds = (time: IsoTime) => {
  const [h, m, s] = timeParts(time)
  return h * 3600 + m * 60 + s
}

/** Whether a span of seconds of the day [from, to] has any second inside min–max (which may cross midnight). */
function overlaps(from: number, to: number, min: number, max: number) {
  return min <= max ? to >= min && from <= max : to >= min || from <= max
}

const range = (count: number, step = 1) => Array.from({ length: Math.ceil(count / step) }, (_, i) => i * step)
const two = (n: number) => String(n).padStart(2, '0')

/**
 * A time typed in a field ("9:30", "21:30", "9.30 pm"), or picked in columns of hours, minutes, seconds and AM/PM.
 * The text is read when the field loses focus or on Enter; something that is not a time puts back the last value.
 */
export function TimeField({
  label,
  hideLabel,
  helperText,
  error = false,
  required,
  fullWidth,
  value,
  onChange,
  hour12 = false,
  seconds = false,
  minuteStep = 1,
  secondStep = 1,
  min,
  max,
  outOfRangeText = (from, to) => `Choose a time between ${from} and ${to}.`,
  locale = 'en',
  disabled,
  placeholder,
  name,
  size = 'medium',
  openLabel = 'Choose a time',
  nowText = 'Now',
  doneText = 'OK',
  className,
}: TimeFieldProps) {
  const shown = value ? formatTime(value, locale, { hour12, seconds }) : ''
  const [draft, setDraft] = useState<string | null>(null)
  const [open, setOpen] = useState(false)
  const rootRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  const panelRef = useRef<HTMLDivElement>(null)

  // Seconds of the day of the limits; a missing limit is the start or the end of the day.
  const minS = min ? toSeconds(min) : 0
  const maxS = max ? toSeconds(max) : 86399
  const limited = min !== undefined || max !== undefined
  const allows = (from: number, to = from) => !limited || overlaps(from, to, minS, maxS)
  const outOfRange = value !== null && !allows(toSeconds(value))
  const rangeText = () =>
    outOfRangeText(formatTime(min ?? '00:00', locale, { hour12, seconds }), formatTime(max ?? '23:59', locale, { hour12, seconds }))

  // An out-of-range time blocks the form like a native constraint.
  useEffect(() => {
    inputRef.current?.setCustomValidity(outOfRange ? rangeText() : '')
  })

  const commit = () => {
    if (draft === null) return
    const text = draft.trim()
    setDraft(null)
    if (text === '') return onChange(null)
    const parsed = parseTime(text, seconds)
    if (parsed) onChange(parsed)
  }

  const close = (refocus: boolean) => {
    setOpen(false)
    if (refocus) inputRef.current?.focus()
  }

  // Esc and a press outside close the picker.
  useClickAway(rootRef, () => setOpen(false), { enabled: open })

  const [h, m, s] = value ? timeParts(value) : [-1, -1, -1]
  const columns: Column[] = [
    {
      key: 'h',
      label: 'Hours',
      options: hour12
        ? [12, ...range(11).map((n) => n + 1)].map((n) => ({ value: n % 12, text: String(n) }))
        : range(24).map((n) => ({ value: n, text: two(n) })),
    },
    { key: 'm', label: 'Minutes', options: range(60, minuteStep).map((n) => ({ value: n, text: two(n) })) },
    ...(seconds ? [{ key: 's' as const, label: 'Seconds', options: range(60, secondStep).map((n) => ({ value: n, text: two(n) })) }] : []),
    ...(hour12
      ? [
          {
            key: 'p' as const,
            label: 'AM or PM',
            options: [
              { value: 0, text: 'AM' },
              { value: 1, text: 'PM' },
            ],
          },
        ]
      : []),
  ]
  // Whether an option can be picked, given the parts already chosen: an hour or minute stays available while any
  // second inside it is in range.
  const [ch0, cm0] = value ? timeParts(value) : [-1, -1]
  const optionAllowed = (key: Column['key'], option: number) => {
    if (!limited) return true
    if (key === 'h') {
      const hour = hour12 ? option + (ch0 >= 12 ? 12 : 0) : option
      return allows(hour * 3600, hour * 3600 + 3599)
    }
    if (key === 'p') return allows(option * 43200, option * 43200 + 43199)
    if (ch0 === -1) return true
    if (key === 'm') return allows(ch0 * 3600 + option * 60, ch0 * 3600 + option * 60 + 59)
    return allows(ch0 * 3600 + cm0 * 60 + option)
  }

  /** The time itself when allowed, otherwise the closer limit (a picked hour keeps its place in the range). */
  const clamp = (time: IsoTime): IsoTime => {
    const t = toSeconds(time)
    if (allows(t)) return time
    const distance = (a: number, b: number) => Math.min(Math.abs(a - b), 86400 - Math.abs(a - b))
    return distance(t, minS) <= distance(t, maxS) ? (min ?? '00:00') : (max ?? '23:59')
  }

  const selectedIn = (key: Column['key']) =>
    key === 'h' ? (hour12 ? (h === -1 ? -1 : h % 12) : h) : key === 'm' ? m : key === 's' ? s : h === -1 ? -1 : h >= 12 ? 1 : 0

  const pick = (key: Column['key'], picked: number) => {
    const [ch, cm, cs] = value ? timeParts(value) : [0, 0, 0]
    const pm = ch >= 12
    const next =
      key === 'h'
        ? toIsoTime(hour12 ? picked + (pm ? 12 : 0) : picked, cm, seconds ? cs : undefined)
        : key === 'm'
          ? toIsoTime(ch, picked, seconds ? cs : undefined)
          : key === 's'
            ? toIsoTime(ch, cm, picked)
            : toIsoTime((ch % 12) + (picked === 1 ? 12 : 0), cm, seconds ? cs : undefined)
    onChange(clamp(next))
  }

  // On open, scroll each column to its selected option (inside the column, not the page).
  useEffect(() => {
    if (!open) return
    for (const list of panelRef.current?.querySelectorAll<HTMLElement>('[role=listbox]') ?? []) {
      const option = list.querySelector<HTMLElement>('[aria-selected=true]')
      if (option) list.scrollTop = option.offsetTop - list.clientHeight / 2 + option.clientHeight / 2
    }
  }, [open])

  const onOptionKey = (event: KeyboardEvent<HTMLElement>, column: number, index: number) => {
    const options = columns[column].options
    const lists = [...(panelRef.current?.querySelectorAll<HTMLElement>('[role=listbox]') ?? [])]
    const focusOption = (list: HTMLElement | undefined, at: number) => {
      const option = list?.querySelectorAll<HTMLElement>('[role=option]')[at]
      option?.focus()
      option?.scrollIntoView({ block: 'nearest' })
    }
    // Moves to the nearest option that can be picked, in the direction of travel; stays put when there is none.
    const move = (to: number, step: 1 | -1) => {
      event.preventDefault()
      let at = Math.max(0, Math.min(options.length - 1, to))
      while (at >= 0 && at < options.length && !optionAllowed(columns[column].key, options[at].value)) at += step
      if (at < 0 || at >= options.length) return
      pick(columns[column].key, options[at].value)
      focusOption(lists[column], at)
    }
    if (event.key === 'ArrowDown') move(index + 1, 1)
    else if (event.key === 'ArrowUp') move(index - 1, -1)
    else if (event.key === 'Home') move(0, 1)
    else if (event.key === 'End') move(options.length - 1, -1)
    else if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') {
      event.preventDefault()
      const target = lists[column + (event.key === 'ArrowRight' ? 1 : -1)]
      const selected = target?.querySelector<HTMLElement>('[aria-selected=true]') ?? target?.querySelector<HTMLElement>('[role=option]')
      selected?.focus()
    } else if (event.key === ' ') {
      event.preventDefault()
      if (optionAllowed(columns[column].key, options[index].value)) pick(columns[column].key, options[index].value)
    } else if (event.key === 'Enter' || event.key === 'Escape') {
      event.preventDefault()
      close(true)
    }
  }

  return (
    <Field
      label={label}
      hideLabel={hideLabel}
      helperText={outOfRange ? rangeText() : helperText}
      error={error || outOfRange}
      required={required}
      fullWidth={fullWidth}
      className={className}
    >
      {({ id, describedBy }) => (
        <div ref={rootRef} className="relative">
          <div className={cn(inputBoxVariants({ size, error }), 'pr-1')}>
            <input
              ref={inputRef}
              id={id}
              type="text"
              inputMode="text"
              autoComplete="off"
              disabled={disabled}
              required={required}
              placeholder={placeholder ?? (hour12 ? '9:30 PM' : '21:30')}
              aria-invalid={error || outOfRange || undefined}
              aria-describedby={describedBy}
              value={draft ?? shown}
              onChange={(event) => setDraft(event.target.value)}
              onBlur={commit}
              onKeyDown={(event) => {
                if (event.key === 'Enter') commit()
                if (event.key === 'ArrowDown' && event.altKey) setOpen(true)
              }}
              className={cn(bareInput, 'tabular-nums')}
            />
            {/* The form gets the 24-hour value, not the text shown. */}
            {name && <input type="hidden" name={name} value={value ?? ''} />}
            <IconButton
              size="small"
              label={openLabel}
              icon={<ClockIcon className="size-5" />}
              disabled={disabled}
              aria-haspopup="dialog"
              aria-expanded={open}
              onClick={() => setOpen((current) => !current)}
            />
          </div>
          {open && (
            <div
              ref={panelRef}
              role="dialog"
              aria-label={openLabel}
              onKeyDown={(event) => {
                if (event.key === 'Escape') {
                  event.stopPropagation()
                  close(true)
                }
              }}
              className="absolute top-full left-0 z-30 mt-2 rounded-2xl border-2 border-b-4 border-border bg-popover p-2 text-popover-foreground shadow-md"
            >
              <div className="flex gap-1">
                {columns.map((column, columnIndex) => {
                  const selected = selectedIn(column.key)
                  const focusAt = Math.max(
                    0,
                    column.options.findIndex((option) => option.value === selected),
                  )
                  return (
                    <div
                      key={column.key}
                      role="listbox"
                      aria-label={column.label}
                      className="flex max-h-56 w-14 flex-col gap-0.5 overflow-y-auto overscroll-contain [scrollbar-width:thin]"
                    >
                      {column.options.map((option, index) => {
                        const isSelected = option.value === selected
                        const allowed = optionAllowed(column.key, option.value)
                        return (
                          <div
                            key={option.value}
                            role="option"
                            aria-selected={isSelected}
                            aria-disabled={!allowed || undefined}
                            tabIndex={index === focusAt ? 0 : -1}
                            onClick={() => allowed && pick(column.key, option.value)}
                            onKeyDown={(event) => onOptionKey(event, columnIndex, index)}
                            className={cn(
                              'flex h-9 shrink-0 cursor-pointer items-center justify-center rounded-xl text-sm font-bold tabular-nums transition-colors outline-none focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring',
                              isSelected
                                ? 'bg-primary text-primary-foreground'
                                : allowed
                                  ? 'hover:bg-accent'
                                  : 'cursor-not-allowed opacity-40',
                            )}
                          >
                            {option.text}
                          </div>
                        )
                      })}
                    </div>
                  )
                })}
              </div>
              <div className="mt-2 flex items-center justify-between gap-2 border-t-2 border-border pt-2">
                <Button
                  size="small"
                  variant="ghost"
                  disabled={(() => {
                    const now = new Date()
                    return !allows(now.getHours() * 3600 + now.getMinutes() * 60)
                  })()}
                  onClick={() => {
                    const now = new Date()
                    onChange(toIsoTime(now.getHours(), now.getMinutes(), seconds ? now.getSeconds() : undefined))
                  }}
                >
                  {nowText}
                </Button>
                <Button size="small" onClick={() => close(true)}>
                  {doneText}
                </Button>
              </div>
            </div>
          )}
        </div>
      )}
    </Field>
  )
}
