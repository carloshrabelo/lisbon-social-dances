import { type KeyboardEvent, type ReactNode, type RefObject, useCallback, useEffect, useId, useRef, useState } from 'react'
import { useMediaQuery } from '../../../hooks/use-media-query'
import {
  addDays,
  dayOfWeek,
  type DateFormat,
  formatDate,
  formatDateRange,
  formatNumericDate,
  type IsoDate,
  isIsoDate,
  localeDateMask,
  localeDatePlaceholder,
  parseDate,
  todayIso,
} from '../../../lib/dates'
import { applyMaskedEdit, type Mask } from '../../../lib/mask'
import { useClickAway } from '../../../hooks/use-click-away'
import { cn } from '../../../lib/utils'
import { BottomSheet } from '../bottom-sheet'
import { Button, IconButton } from '../button'
import { Calendar, type CalendarProps, type SelectionMode } from './calendar'
import { bareInput, Field, type FieldOwnProps, inputBoxVariants } from '../field'
import { CalendarIcon } from '../icons'
import { type Placement, Popper } from '../popper'

/** Width from which the calendar opens in a popover (Bootstrap's `sm`); below it, in a bottom sheet with one month. */
export const DATE_POPOVER_QUERY = '(min-width: 36rem)'

export type DatePreset = {
  label: string
  /** The days it selects: one day, or a start and an end for a range. A function is called on each click. */
  value: IsoDate | IsoDate[] | (() => IsoDate | IsoDate[])
}

export type DatePickerProps = FieldOwnProps & {
  label: ReactNode
  /** One day, any number of days, or a start and an end. */
  selectionMode?: SelectionMode
  /** The selected days, `YYYY-MM-DD` (an array for multiple days and ranges). Controlled with `onChange`. */
  value?: IsoDate | IsoDate[] | null
  /** The selection at first, when `value` is not given. A form reset goes back to it. */
  defaultValue?: IsoDate | IsoDate[] | null
  /**
   * Called when the selection changes. `value` is what a form submits: `YYYY-MM-DD`, or the days joined with commas
   * for multiple days and ranges ("" when empty). A range calls it once it has both ends.
   */
  onChange?: (value: string, dates: IsoDate[]) => void
  /** `input` (default): a field to type the day in, with a calendar button. `button`: a button that shows the value, with no keyboard on phones. */
  trigger?: 'input' | 'button'
  /** With `trigger="input"`: opens the calendar when the field gets the focus, not only from the button. */
  showOnFocus?: boolean
  /** Shows the calendar in the page instead of in a popup. */
  inline?: boolean
  /** Months side by side. Below 576px the popup shows one. */
  monthsCount?: number
  /** First and last day that can be picked, `YYYY-MM-DD`. */
  min?: IsoDate
  max?: IsoDate
  /** Days of the week that can't be picked: 0 = Sunday … 6 = Saturday. */
  disableWeekdays?: number[]
  /** Only today and later. */
  disablePast?: boolean
  /** Only today and earlier, e.g. a date of birth. */
  disableFuture?: boolean
  /** Any other day that can't be picked. */
  isDateDisabled?: (day: IsoDate) => boolean
  /**
   * Marks a day with a dot, e.g. one with events: returns what the dot means ("2 events"), which screen readers hear
   * after the date, or nothing for a plain day.
   */
  getDayMark?: (day: IsoDate) => string | undefined
  /** First day of the week: 0 = Sunday … 6 = Saturday. Defaults to the locale's. */
  firstWeekday?: number
  /** BCP 47 locale for the names in the calendar, the typed format and the shown value. */
  locale?: string
  /** How the button and the multiple-day field show a day: `Intl.DateTimeFormat` options or a function. */
  dateFormat?: DateFormat
  /** Shortcuts next to the calendar, e.g. "Last 7 days". */
  presets?: DatePreset[]
  /** Buttons under the calendar. */
  actions?: ('today' | 'clear')[]
  /** Where the popup opens under the field. `auto` keeps it on the screen. */
  placement?: 'start' | 'center' | 'end' | 'auto'
  size?: 'small' | 'medium'
  /** Submits the value with a form, in a hidden input: `YYYY-MM-DD`, or days joined with commas. */
  name?: string
  /** Text of the empty field or button. Defaults to the locale's format, e.g. "MM/DD/YYYY". */
  placeholder?: string
  /** Hint for the missing end of a range on the button. */
  endPlaceholder?: string
  disabled?: boolean
  /** Outlined as today, and the reference for `disablePast` and `disableFuture`. Defaults to today in the browser. */
  today?: IsoDate
  /** Shown when a typed day is not a day, or can't be picked. */
  invalidDateMessage?: string
  /** Announced after the start of a range is picked. */
  rangeEndMessage?: string
  /** Name of the calendar button. */
  calendarButtonLabel?: string
  todayText?: string
  clearText?: string
  /** Name of the presets group. */
  presetsLabel?: string
  previousMonthLabel?: string
  nextMonthLabel?: string
  previousYearLabel?: string
  nextYearLabel?: string
  previousYearsLabel?: string
  nextYearsLabel?: string
  className?: string
  id?: string
}

export const toArray = (value: IsoDate | IsoDate[] | null | undefined): IsoDate[] =>
  value == null || value === '' ? [] : Array.isArray(value) ? value.filter(Boolean) : [value]

/** What a form receives: one day, or the days joined with commas; an unfinished range is empty. */
function submitted(dates: IsoDate[], mode: SelectionMode) {
  if (mode === 'range' && dates.length < 2) return ''
  return dates.join(',')
}

export const placements: Record<NonNullable<DatePickerProps['placement']>, Placement> = {
  start: 'bottom-start',
  center: 'bottom',
  end: 'bottom-end',
  auto: 'bottom-start',
}

export const TABBABLE = [
  'a[href]',
  'button:not([disabled])',
  'input:not([disabled]):not([type="hidden"])',
  'select',
  'textarea',
  '[tabindex]',
]
  .map((selector) => `${selector}:not([tabindex="-1"])`)
  .join()

/** The next element in the page's tab order after `element`, outside `popup`, to continue there when Tab leaves it. */
export function nextTabbable(element: HTMLElement, popup: HTMLElement) {
  const all = [...document.querySelectorAll<HTMLElement>(TABBABLE)].filter(
    (el) => el === element || (el.offsetParent !== null && !popup.contains(el)),
  )
  const index = all.indexOf(element)
  return index === -1 ? null : (all[index + 1] ?? null)
}

/**
 * A date field with a calendar, following Bootstrap's datepicker: one day, several days or a range; typed in the
 * locale's format (with a mask) or picked from a button; in a popup (a bottom sheet on phones) or inline. Limits, days
 * that can't be picked, presets and Today and Clear buttons, and a form value in ISO format.
 */
export function DatePicker({
  label,
  hideLabel,
  helperText,
  error = false,
  required,
  fullWidth,
  selectionMode = 'single',
  value,
  defaultValue,
  onChange,
  trigger = 'input',
  showOnFocus = false,
  inline = false,
  monthsCount = 1,
  min,
  max,
  disableWeekdays,
  disablePast = false,
  disableFuture = false,
  isDateDisabled,
  getDayMark,
  firstWeekday,
  locale = 'en',
  dateFormat,
  presets,
  actions,
  placement = 'start',
  size = 'medium',
  name,
  placeholder,
  endPlaceholder = 'End date',
  disabled = false,
  today = todayIso(),
  invalidDateMessage = 'Enter a valid date available in the calendar.',
  rangeEndMessage,
  calendarButtonLabel = 'Choose a date',
  todayText = 'Today',
  clearText = 'Clear',
  presetsLabel = 'Shortcuts',
  previousMonthLabel,
  nextMonthLabel,
  previousYearLabel,
  nextYearLabel,
  previousYearsLabel,
  nextYearsLabel,
  className,
  id,
}: DatePickerProps) {
  const controlled = value !== undefined
  const initial = useRef(toArray(controlled ? value : defaultValue))
  const [own, setOwn] = useState<IsoDate[]>(initial.current)
  const dates = controlled ? toArray(value) : own
  const [open, setOpen] = useState(false)
  /** An unfinished range while the calendar is open. */
  const [draft, setDraft] = useState<IsoDate[] | null>(null)
  const wide = useMediaQuery(DATE_POPOVER_QUERY)
  const boxRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  const triggerRef = useRef<HTMLButtonElement>(null)
  const popupRef = useRef<HTMLDivElement>(null)
  const popupId = useId()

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
      onChange?.(submitted(next, selectionMode), next)
    },
    [controlled, onChange, selectionMode],
  )

  // ---- Typed text (trigger="input") ----
  const singleMask = localeDateMask(locale)
  const mask: Mask | undefined =
    selectionMode === 'multiple' ? undefined : selectionMode === 'range' ? `${singleMask} – ${singleMask}` : singleMask
  const textOf = (list: IsoDate[]) =>
    selectionMode === 'range'
      ? list.length === 2
        ? `${formatNumericDate(list[0], locale)} – ${formatNumericDate(list[1], locale)}`
        : ''
      : selectionMode === 'multiple'
        ? list.map((day) => formatDate(day, locale, dateFormat ?? { day: 'numeric', month: 'short' })).join(', ')
        : list[0]
          ? formatNumericDate(list[0], locale)
          : ''
  const [text, setText] = useState(() => textOf(dates))
  const [invalid, setInvalid] = useState(false)
  const [showInvalid, setShowInvalid] = useState(false)
  // The selection changed from outside (calendar, preset, parent): rewrite the text.
  const [textFor, setTextFor] = useState(dates.join())
  if (dates.join() !== textFor) {
    setTextFor(dates.join())
    setText(textOf(dates))
    setInvalid(false)
    setShowInvalid(false)
  }

  const readTyped = (typed: string) => {
    if (typed.trim() === '') return { dates: [] as IsoDate[], ok: true }
    const parts = selectionMode === 'range' ? typed.split('–').map((part) => part.trim()) : [typed]
    if (selectionMode === 'range' && parts.length !== 2) return { dates: [], ok: false }
    const parsed = parts.map((part) => parseDate(part, locale))
    if (parsed.some((day) => day === null || isDisabled(day))) return { dates: [], ok: false }
    const list = (parsed as IsoDate[]).sort()
    return { dates: list, ok: true }
  }

  const onType = (typed: string, caret: number, deletingBackward: boolean) => {
    let nextText = typed
    let nextCaret = caret
    if (mask) {
      const edit = applyMaskedEdit(mask, text, typed, caret, deletingBackward)
      nextText = edit.value
      nextCaret = edit.caret
    }
    setText(nextText)
    const { dates: typedDates, ok } = readTyped(nextText)
    setInvalid(!ok)
    if (ok) {
      setShowInvalid(false)
      setTextFor(typedDates.join())
      if (typedDates.join() !== dates.join()) commit(typedDates)
    }
    requestAnimationFrame(() => inputRef.current?.setSelectionRange(nextCaret, nextCaret))
  }

  // Blocks the form while the typed text is not a day; the message shows once the field loses the focus.
  useEffect(() => {
    inputRef.current?.setCustomValidity(invalid ? invalidDateMessage : '')
  }, [invalid, invalidDateMessage])

  // A form reset goes back to the first selection.
  useEffect(() => {
    const form = (inputRef.current ?? triggerRef.current ?? boxRef.current)?.closest('form')
    if (!form) return
    const onReset = () => {
      setInvalid(false)
      setShowInvalid(false)
      setText(textOf(initial.current))
      commit(initial.current)
    }
    form.addEventListener('reset', onReset)
    return () => form.removeEventListener('reset', onReset)
  })

  // ---- Popup ----
  const opener = () =>
    trigger === 'button' ? triggerRef.current : (boxRef.current?.querySelector<HTMLElement>('[data-calendar-button]') ?? inputRef.current)
  const { finalFocus, moveFocus } = usePopupFocus(wide)

  const close = useCallback(
    (returnFocus = true) => {
      setOpen(false)
      setDraft(null) // an unfinished range is dropped
      if (returnFocus) moveFocus(opener())
    },
    // opener only reads refs.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [trigger, moveFocus],
  )

  useClickAway(popupRef, () => close(false), { enabled: open && wide, ignore: [boxRef.current] })

  const onPopupKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === 'Escape') {
      event.preventDefault()
      close()
      return
    }
    if (event.key !== 'Tab' || !popupRef.current) return
    const focusables = [...popupRef.current.querySelectorAll<HTMLElement>(TABBABLE)]
    const first = focusables[0]
    const last = focusables[focusables.length - 1]
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault()
      close()
    } else if (!event.shiftKey && document.activeElement === last) {
      // Leaves the popup and goes on after the field, as if the popup were in its place.
      event.preventDefault()
      const from = opener()
      close(false)
      moveFocus(from && (nextTabbable(from, popupRef.current) ?? from))
    }
  }

  const onCalendarSelect: CalendarProps['onSelect'] = (next, complete) => {
    if (selectionMode === 'range' && !complete) {
      setDraft(next)
      if (inline) commit(next)
      return
    }
    setDraft(null)
    commit(next)
    if (complete && !inline) close()
  }

  const applyPreset = (preset: DatePreset) => {
    const picked = toArray(typeof preset.value === 'function' ? preset.value() : preset.value)
    const next =
      selectionMode === 'single' ? picked.slice(0, 1) : selectionMode === 'range' ? [picked[0], picked[picked.length - 1]].sort() : picked
    setDraft(null)
    commit(next)
    if (!inline && selectionMode !== 'multiple') close()
  }

  const shownMonths = wide || inline ? monthsCount : 1

  const panel = (
    <div className="flex flex-col gap-3 sm:flex-row">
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
      <div className="flex min-w-0 flex-col gap-3">
        <Calendar
          selectionMode={selectionMode}
          selected={draft ?? dates}
          onSelect={onCalendarSelect}
          monthsCount={shownMonths}
          today={today}
          locale={locale}
          firstWeekday={firstWeekday}
          isDisabled={isDisabled}
          getDayMark={getDayMark}
          autoFocus={!inline}
          rangeEndMessage={rangeEndMessage}
          previousMonthLabel={previousMonthLabel}
          nextMonthLabel={nextMonthLabel}
          previousYearLabel={previousYearLabel}
          nextYearLabel={nextYearLabel}
          previousYearsLabel={previousYearsLabel}
          nextYearsLabel={nextYearsLabel}
        />
        {actions && actions.length > 0 && (
          <div className="grid grid-cols-2 gap-2">
            {actions.includes('today') && (
              <Button
                variant="secondary"
                size="small"
                disabled={isDisabled(today)}
                onClick={() => {
                  const next =
                    selectionMode === 'multiple'
                      ? [...new Set([...dates, today])].sort()
                      : selectionMode === 'range'
                        ? [today, today]
                        : [today]
                  setDraft(null)
                  commit(next)
                  if (!inline) close()
                }}
              >
                {todayText}
              </Button>
            )}
            {actions.includes('clear') && (
              <Button
                variant="ghost"
                size="small"
                onClick={() => {
                  setDraft(null)
                  commit([])
                  if (!inline) close()
                }}
              >
                {clearText}
              </Button>
            )}
          </div>
        )}
      </div>
    </div>
  )

  const hidden = name ? <input type="hidden" name={name} value={submitted(dates, selectionMode)} disabled={disabled} /> : null
  // Mobile first: the field takes the whole width on phones, and at most 320px from `sm` up.
  const fieldClass = cn(!fullWidth && 'max-w-none sm:max-w-xs', inline && 'max-w-none w-auto sm:max-w-none', className)

  if (inline)
    return (
      <Field
        label={label}
        hideLabel={hideLabel}
        helperText={helperText}
        error={error}
        required={required}
        fullWidth={fullWidth}
        id={id}
        className={fieldClass}
      >
        {({ labelId, describedBy }) => (
          <div
            ref={boxRef}
            role="group"
            aria-labelledby={labelId}
            aria-describedby={describedBy}
            className="w-fit max-w-full rounded-2xl border-2 border-border bg-card p-3"
          >
            {panel}
            {hidden}
          </div>
        )}
      </Field>
    )

  const display = (() => {
    if (dates.length === 0 && !draft) return null
    const list = draft ?? dates
    if (selectionMode === 'range')
      return list.length === 2
        ? formatDateRange(list[0], list[1], locale, dateFormat)
        : `${formatDate(list[0], locale, dateFormat)} – ${endPlaceholder}`
    if (selectionMode === 'multiple')
      return list.map((day) => formatDate(day, locale, dateFormat ?? { day: 'numeric', month: 'short' })).join(', ')
    return formatDate(list[0], locale, dateFormat)
  })()
  const hint =
    placeholder ??
    (selectionMode === 'range' ? `${localeDatePlaceholder(locale)} – ${localeDatePlaceholder(locale)}` : localeDatePlaceholder(locale))
  const fieldError = error || showInvalid

  const popup = (
    <PopupLayer
      open={open}
      finalFocus={finalFocus}
      wide={wide}
      anchor={boxRef.current}
      placement={placements[placement]}
      label={typeof label === 'string' ? label : calendarButtonLabel}
      onClose={() => close()}
    >
      <div ref={popupRef} id={popupId} onKeyDown={onPopupKeyDown}>
        {panel}
      </div>
    </PopupLayer>
  )

  return (
    <Field
      label={label}
      hideLabel={hideLabel}
      helperText={showInvalid ? invalidDateMessage : helperText}
      error={fieldError}
      required={required}
      fullWidth={fullWidth}
      id={id}
      className={fieldClass}
    >
      {({ id: controlId, labelId, describedBy }) =>
        trigger === 'button' ? (
          <div ref={boxRef}>
            <button
              ref={triggerRef}
              id={controlId}
              type="button"
              disabled={disabled}
              aria-haspopup="dialog"
              aria-expanded={open}
              aria-controls={open ? popupId : undefined}
              aria-labelledby={`${labelId} ${controlId}`}
              aria-describedby={describedBy}
              onClick={() => (open ? close() : setOpen(true))}
              className={cn(
                inputBoxVariants({ size, error: fieldError }),
                'cursor-pointer text-left tabular-nums outline-none focus-visible:border-primary disabled:cursor-not-allowed disabled:opacity-60',
                open && !fieldError && 'border-primary',
              )}
            >
              <CalendarIcon aria-hidden="true" className="size-5 shrink-0 text-muted-foreground" />
              <span className={cn('min-w-0 flex-1 truncate', !display && 'text-muted-foreground')}>{display ?? placeholder ?? hint}</span>
            </button>
            {hidden}
            {popup}
          </div>
        ) : (
          <div ref={boxRef} className={cn(inputBoxVariants({ size, error: fieldError }), open && !fieldError && 'border-primary')}>
            <input
              ref={inputRef}
              id={controlId}
              value={text}
              placeholder={hint}
              disabled={disabled}
              required={required}
              readOnly={selectionMode === 'multiple'}
              inputMode={selectionMode === 'multiple' ? 'none' : 'numeric'}
              autoComplete="off"
              aria-describedby={describedBy}
              aria-invalid={fieldError || undefined}
              onChange={(event) => {
                const native = event.nativeEvent as InputEvent
                onType(
                  event.target.value,
                  event.target.selectionStart ?? event.target.value.length,
                  native.inputType === 'deleteContentBackward',
                )
              }}
              onFocus={() => showOnFocus && setOpen(true)}
              onClick={() => (showOnFocus || selectionMode === 'multiple') && setOpen(true)}
              onBlur={(event) => {
                if (popupRef.current?.contains(event.relatedTarget as Node)) return
                if (invalid) setShowInvalid(true)
              }}
              onKeyDown={(event) => {
                if (event.key === 'ArrowDown' && event.altKey) {
                  event.preventDefault()
                  setOpen(true)
                }
              }}
              className={cn(bareInput, 'tabular-nums')}
            />
            <IconButton
              data-calendar-button
              label={calendarButtonLabel}
              variant="ghost"
              size="small"
              edge="end"
              disabled={disabled}
              aria-haspopup="dialog"
              aria-expanded={open}
              aria-controls={open ? popupId : undefined}
              icon={<CalendarIcon className="size-5" />}
              onClick={() => (open ? close() : setOpen(true))}
            />
            {hidden}
            {popup}
          </div>
        )
      }
    </Field>
  )
}

type PopupLayerProps = {
  open: boolean
  /** Where the bottom sheet leaves the focus: `finalFocus` of `usePopupFocus`. */
  finalFocus: RefObject<HTMLElement | null>
  wide: boolean
  anchor: HTMLElement | null
  placement: Placement
  label: string
  onClose: () => void
  children: ReactNode
}

/**
 * Moves the focus out of a popup that is closing. A popover is gone on the next frame. A bottom sheet keeps the page
 * unreachable until it has slid out, so it moves the focus itself, to `finalFocus`.
 */
export function usePopupFocus(wide: boolean) {
  const finalFocus = useRef<HTMLElement | null>(null)
  const moveFocus = useCallback(
    (element: HTMLElement | null) => {
      finalFocus.current = element
      if (wide) requestAnimationFrame(() => element?.focus())
    },
    [wide],
  )
  return { finalFocus, moveFocus }
}

/** A popover under the field from 576px up, and a bottom sheet below that (one month, thumb-sized days). */
export function PopupLayer({ open, finalFocus, wide, anchor, placement, label, onClose, children }: PopupLayerProps) {
  if (!wide)
    return (
      <BottomSheet open={open} label={label} onClose={onClose} finalFocus={finalFocus}>
        <div className="mx-auto w-full max-w-sm pt-1">{children}</div>
      </BottomSheet>
    )
  if (!open) return null
  return (
    <Popper open anchorEl={anchor} placement={placement} offset={8} role="dialog" aria-label={label}>
      <div className="max-h-[calc(100dvh-1rem)] max-w-[calc(100vw-1rem)] overflow-auto rounded-2xl border-2 border-b-4 border-border bg-popover p-3 text-popover-foreground shadow-md">
        {children}
      </div>
    </Popper>
  )
}

/** Today and the days before it, as a range ending today: a ready-made "Last N days" preset. */
export const lastDays = (count: number, label: string, today = todayIso()): DatePreset => ({
  label,
  value: () => [addDays(today, -(count - 1)), today],
})

export { isIsoDate }
