import { type KeyboardEvent, type ReactNode, useCallback, useEffect, useId, useRef, useState } from 'react'
import { useMediaQuery } from '../../../hooks/use-media-query'
import { useClickAway } from '../../../hooks/use-click-away'
import { dayOfWeek, formatNumericDate, type IsoDate, localeDateMask, localeDatePlaceholder, parseDate, todayIso } from '../../../lib/dates'
import { applyMaskedEdit } from '../../../lib/mask'
import { cn } from '../../../lib/utils'
import { Button, IconButton } from '../button'
import { bareInput, inputBoxVariants } from '../field'
import { CalendarIcon } from '../icons'
import { Calendar, type CalendarProps } from './calendar'
import {
  DATE_POPOVER_QUERY,
  type DatePickerProps,
  type DatePreset,
  nextTabbable,
  placements,
  PopupLayer,
  TABBABLE,
  toArray,
} from './date-picker'

type Side = 'start' | 'end'

export type DateRangePickerProps = Pick<
  DatePickerProps,
  | 'min'
  | 'max'
  | 'disableWeekdays'
  | 'disablePast'
  | 'disableFuture'
  | 'isDateDisabled'
  | 'firstWeekday'
  | 'locale'
  | 'presets'
  | 'placement'
  | 'size'
  | 'disabled'
  | 'today'
  | 'invalidDateMessage'
  | 'rangeEndMessage'
  | 'presetsLabel'
  | 'previousMonthLabel'
  | 'nextMonthLabel'
  | 'previousYearLabel'
  | 'nextYearLabel'
  | 'previousYearsLabel'
  | 'nextYearsLabel'
  | 'className'
> & {
  /** Name of the whole period, above both fields. Optional: each field has its own label. */
  label?: ReactNode
  startLabel?: string
  endLabel?: string
  /** First and last day, `YYYY-MM-DD`. Controlled with `onChange`. */
  value?: IsoDate[] | null
  /** The period at first, when `value` is not given. A form reset goes back to it. */
  defaultValue?: IsoDate[] | null
  /** Called with both days once the period is complete and in order, or with `[]` when both fields are emptied. */
  onChange?: (dates: IsoDate[]) => void
  /** Months side by side in the calendar. Below 576px the popup shows one. */
  monthsCount?: number
  /** Opens the calendar when a field gets the focus, not only from its button. */
  showOnFocus?: boolean
  /** Text under the fields. */
  helperText?: ReactNode
  error?: boolean
  required?: boolean
  /** Submit both days with a form, in hidden inputs. */
  startName?: string
  endName?: string
  /** Names of the calendar buttons of each field. */
  startCalendarLabel?: string
  endCalendarLabel?: string
  /** Shown when the last day comes before the first. */
  rangeOrderMessage?: string
}

/**
 * A period in two date fields, start and end, sharing one range calendar (two months by default): typed in the
 * locale's format or picked. With a complete period, the calendar opened from a field changes only that field's day.
 */
export function DateRangePicker({
  label,
  startLabel = 'Start date',
  endLabel = 'End date',
  value,
  defaultValue,
  onChange,
  monthsCount = 2,
  showOnFocus = false,
  helperText,
  error = false,
  required,
  startName,
  endName,
  min,
  max,
  disableWeekdays,
  disablePast = false,
  disableFuture = false,
  isDateDisabled,
  firstWeekday,
  locale = 'en',
  presets,
  placement = 'start',
  size = 'medium',
  disabled = false,
  today = todayIso(),
  invalidDateMessage = 'Enter a valid date available in the calendar.',
  rangeOrderMessage = 'The end date must be on or after the start date.',
  rangeEndMessage,
  presetsLabel = 'Shortcuts',
  startCalendarLabel = 'Choose the start date',
  endCalendarLabel = 'Choose the end date',
  previousMonthLabel,
  nextMonthLabel,
  previousYearLabel,
  nextYearLabel,
  previousYearsLabel,
  nextYearsLabel,
  className,
}: DateRangePickerProps) {
  const controlled = value !== undefined
  const initial = useRef(toArray(controlled ? value : defaultValue))
  const [own, setOwn] = useState<IsoDate[]>(initial.current)
  const dates = controlled ? toArray(value) : own
  const wide = useMediaQuery(DATE_POPOVER_QUERY)
  const groupRef = useRef<HTMLDivElement>(null)
  const popupRef = useRef<HTMLDivElement>(null)
  const inputRefs = { start: useRef<HTMLInputElement>(null), end: useRef<HTMLInputElement>(null) }
  const buttonRefs = { start: useRef<HTMLButtonElement>(null), end: useRef<HTMLButtonElement>(null) }
  const baseId = useId()
  const popupId = `${baseId}-popup`
  const labelId = `${baseId}-label`
  const helperId = `${baseId}-helper`

  const [open, setOpen] = useState(false)
  const [active, setActive] = useState<Side>('start')
  /** The start already picked while the calendar waits for the end. */
  const [draft, setDraft] = useState<IsoDate[] | null>(null)

  const isDisabled = useCallback(
    (day: IsoDate) =>
      (min !== undefined && day < min) ||
      (max !== undefined && day > max) ||
      (disablePast && day < today) ||
      (disableFuture && day > today) ||
      (disableWeekdays?.includes(dayOfWeek(day)) ?? false) ||
      (isDateDisabled?.(day) ?? false),
    [min, max, disablePast, disableFuture, today, disableWeekdays, isDateDisabled],
  )

  const commit = useCallback(
    (next: IsoDate[]) => {
      if (!controlled) setOwn(next)
      onChange?.(next)
    },
    [controlled, onChange],
  )

  // ---- Typed text ----
  const mask = localeDateMask(locale)
  const textOf = (day: IsoDate | undefined) => (day ? formatNumericDate(day, locale) : '')
  const [texts, setTexts] = useState({ start: textOf(dates[0]), end: textOf(dates[1]) })
  /** Typed days that are valid but don't make a complete period yet. */
  const [typed, setTyped] = useState<Record<Side, IsoDate | null>>({ start: dates[0] ?? null, end: dates[1] ?? null })
  const [invalid, setInvalid] = useState<Record<Side, boolean>>({ start: false, end: false })
  const [shown, setShown] = useState<Record<Side, boolean>>({ start: false, end: false })
  // The period changed from outside (calendar, preset, parent): rewrite both fields.
  const [textFor, setTextFor] = useState(dates.join())
  if (dates.join() !== textFor) {
    setTextFor(dates.join())
    setTexts({ start: textOf(dates[0]), end: textOf(dates[1]) })
    setTyped({ start: dates[0] ?? null, end: dates[1] ?? null })
    setInvalid({ start: false, end: false })
    setShown({ start: false, end: false })
  }

  const outOfOrder = typed.start !== null && typed.end !== null && typed.end < typed.start

  const onType = (side: Side, text: string, caret: number, deletingBackward: boolean) => {
    const edit = applyMaskedEdit(mask, texts[side], text, caret, deletingBackward)
    setTexts((current) => ({ ...current, [side]: edit.value }))
    const empty = edit.value.trim() === ''
    const day = empty ? null : parseDate(edit.value, locale)
    const ok = empty || (day !== null && !isDisabled(day))
    setInvalid((current) => ({ ...current, [side]: !ok }))
    if (ok) {
      setShown((current) => ({ ...current, [side]: false }))
      const next = { ...typed, [side]: day }
      setTyped(next)
      if (next.start && next.end && next.start <= next.end) {
        const period = [next.start, next.end]
        setTextFor(period.join())
        if (period.join() !== dates.join()) commit(period)
      } else if (!next.start && !next.end && dates.length > 0) {
        setTextFor('')
        commit([])
      }
    }
    requestAnimationFrame(() => inputRefs[side].current?.setSelectionRange(edit.caret, edit.caret))
  }

  // Blocks the form while a field is not a day, or the end comes first; the message shows once the field is left.
  useEffect(() => {
    inputRefs.start.current?.setCustomValidity(invalid.start ? invalidDateMessage : '')
    inputRefs.end.current?.setCustomValidity(invalid.end ? invalidDateMessage : outOfOrder ? rangeOrderMessage : '')
    // The refs are stable.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [invalid, outOfOrder, invalidDateMessage, rangeOrderMessage])

  // A form reset goes back to the first period.
  useEffect(() => {
    const form = groupRef.current?.closest('form')
    if (!form) return
    const onReset = () => {
      setTextFor(initial.current.join())
      setTexts({ start: textOf(initial.current[0]), end: textOf(initial.current[1]) })
      setTyped({ start: initial.current[0] ?? null, end: initial.current[1] ?? null })
      setInvalid({ start: false, end: false })
      setShown({ start: false, end: false })
      commit(initial.current)
    }
    form.addEventListener('reset', onReset)
    return () => form.removeEventListener('reset', onReset)
  })

  // ---- Popup ----
  const openFrom = (side: Side) => {
    setActive(side)
    // A complete period: the calendar changes only this field's day (`editing`). From the end field with only a start,
    // the next day picked is the end.
    const start = typed.start ?? dates[0]
    setDraft(dates.length < 2 && side === 'end' && start ? [start] : null)
    setOpen(true)
  }

  const close = useCallback(
    (returnFocus = true) => {
      setOpen(false)
      setDraft(null)
      if (returnFocus) requestAnimationFrame(() => buttonRefs[active].current?.focus())
    },
    // The refs are stable.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [active],
  )

  useClickAway(popupRef, () => close(false), { enabled: open && wide, ignore: [groupRef.current] })

  const onPopupKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === 'Escape') {
      event.preventDefault()
      close()
      return
    }
    if (event.key !== 'Tab' || !popupRef.current) return
    const focusables = [...popupRef.current.querySelectorAll<HTMLElement>(TABBABLE)]
    if (event.shiftKey && document.activeElement === focusables[0]) {
      event.preventDefault()
      close()
    } else if (!event.shiftKey && document.activeElement === focusables[focusables.length - 1]) {
      // Leaves the popup and goes on after the fields, as if the popup were in their place.
      event.preventDefault()
      const last = buttonRefs.end.current
      close(false)
      requestAnimationFrame(() => (last ? (nextTabbable(last) ?? last) : null)?.focus())
    }
  }

  /** The days on the wrong side of the other field's day can't be picked while one day is changed. */
  const isDisabledFor = (day: IsoDate) =>
    isDisabled(day) || (dates.length === 2 && !draft && (active === 'end' ? day < dates[0] : day > dates[1]))

  const onCalendarSelect: CalendarProps['onSelect'] = (next, complete) => {
    if (!complete) {
      setDraft(next)
      setActive('end')
      return
    }
    setDraft(null)
    commit([...next].sort())
    close()
  }

  const applyPreset = (preset: DatePreset) => {
    const picked = toArray(typeof preset.value === 'function' ? preset.value() : preset.value)
    setDraft(null)
    commit([picked[0], picked[picked.length - 1]].sort())
    close()
  }

  const shownMonths = wide ? monthsCount : 1
  const selected = draft ?? (dates.length === 2 ? dates : typed.start ? [typed.start] : [])
  const groupError = error || shown.start || shown.end
  const message = shown.start || (shown.end && invalid.end) ? invalidDateMessage : shown.end && outOfOrder ? rangeOrderMessage : helperText
  const hint = localeDatePlaceholder(locale)

  const field = (side: Side) => {
    const id = `${baseId}-${side}`
    const fieldError = error || shown[side]
    return (
      <div className="flex min-w-0 flex-1 flex-col gap-1.5">
        <label htmlFor={id} className="text-sm font-bold">
          {side === 'start' ? startLabel : endLabel}
          {required && (
            <span aria-hidden="true" className="ml-0.5 text-destructive-ink">
              *
            </span>
          )}
        </label>
        <div className={cn(inputBoxVariants({ size, error: fieldError }), open && active === side && !fieldError && 'border-primary')}>
          <input
            ref={inputRefs[side]}
            id={id}
            value={texts[side]}
            placeholder={hint}
            disabled={disabled}
            required={required}
            inputMode="numeric"
            autoComplete="off"
            aria-describedby={message ? helperId : undefined}
            aria-invalid={fieldError || undefined}
            onChange={(event) => {
              const native = event.nativeEvent as InputEvent
              onType(
                side,
                event.target.value,
                event.target.selectionStart ?? event.target.value.length,
                native.inputType === 'deleteContentBackward',
              )
            }}
            onFocus={() => showOnFocus && openFrom(side)}
            onBlur={(event) => {
              if (popupRef.current?.contains(event.relatedTarget as Node)) return
              if (invalid[side] || (side === 'end' && outOfOrder)) setShown((current) => ({ ...current, [side]: true }))
            }}
            onKeyDown={(event) => {
              if (event.key === 'ArrowDown' && event.altKey) {
                event.preventDefault()
                openFrom(side)
              }
            }}
            className={cn(bareInput, 'tabular-nums')}
          />
          <IconButton
            ref={buttonRefs[side]}
            label={side === 'start' ? startCalendarLabel : endCalendarLabel}
            variant="ghost"
            size="small"
            edge="end"
            disabled={disabled}
            aria-haspopup="dialog"
            aria-expanded={open && active === side}
            aria-controls={open ? popupId : undefined}
            icon={<CalendarIcon className="size-5" />}
            onClick={() => (open && active === side ? close() : openFrom(side))}
          />
        </div>
      </div>
    )
  }

  return (
    <div
      ref={groupRef}
      role="group"
      aria-labelledby={label !== undefined ? labelId : undefined}
      className={cn('flex w-full max-w-md flex-col gap-1.5', className)}
    >
      {label !== undefined && (
        <span id={labelId} className="text-sm font-bold">
          {label}
        </span>
      )}
      <div className="flex items-start gap-2">
        {field('start')}
        {field('end')}
      </div>
      {message && (
        <p id={helperId} className={cn('m-0 text-xs', groupError ? 'font-bold text-destructive-ink' : 'text-muted-foreground')}>
          {message}
        </p>
      )}
      {startName && <input type="hidden" name={startName} value={dates[0] ?? ''} disabled={disabled} />}
      {endName && <input type="hidden" name={endName} value={dates[1] ?? ''} disabled={disabled} />}
      {open && (
        <PopupLayer
          wide={wide}
          anchor={groupRef.current}
          placement={placements[placement]}
          label={active === 'start' ? startCalendarLabel : endCalendarLabel}
          onClose={() => close()}
        >
          <div ref={popupRef} id={popupId} onKeyDown={onPopupKeyDown} className="flex flex-col gap-3 sm:flex-row">
            {presets && presets.length > 0 && (
              <div
                role="group"
                aria-label={presetsLabel}
                className="flex gap-2 overflow-x-auto pb-1 sm:flex-col sm:overflow-visible sm:border-r-2 sm:border-border sm:pr-3 sm:pb-0"
              >
                {presets.map((preset) => (
                  <Button
                    key={preset.label}
                    variant="ghost"
                    size="small"
                    onClick={() => applyPreset(preset)}
                    className="shrink-0 justify-start normal-case"
                  >
                    {preset.label}
                  </Button>
                ))}
              </div>
            )}
            <Calendar
              selectionMode="range"
              selected={selected}
              onSelect={onCalendarSelect}
              monthsCount={shownMonths}
              today={today}
              locale={locale}
              firstWeekday={firstWeekday}
              isDisabled={isDisabledFor}
              editing={dates.length === 2 && !draft ? active : undefined}
              autoFocus
              rangeEndMessage={rangeEndMessage}
              previousMonthLabel={previousMonthLabel}
              nextMonthLabel={nextMonthLabel}
              previousYearLabel={previousYearLabel}
              nextYearLabel={nextYearLabel}
              previousYearsLabel={previousYearsLabel}
              nextYearsLabel={nextYearsLabel}
            />
          </div>
        </PopupLayer>
      )}
    </div>
  )
}
