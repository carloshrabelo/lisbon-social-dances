import { type KeyboardEvent, type PointerEvent, useEffect, useId, useRef, useState } from 'react'
import {
  addDays,
  addMonths,
  formatDayOfMonth,
  formatFullDate,
  formatMonthName,
  formatMonthYear,
  formatWeekdayShort,
  type IsoDate,
  localeFirstWeekday,
  monthStart,
  shiftMonth,
  shiftYear,
  todayIso,
  weekdayIndex,
  weekStart,
} from '../../../lib/dates'
import { cn } from '../../../lib/utils'
import { IconButton } from '../button'
import { CaretLeftIcon, CaretRightIcon } from '../icons'

export type SelectionMode = 'single' | 'multiple' | 'range'

export type CalendarProps = {
  /** How many days a pick selects: one, any number, or a start and an end. */
  selectionMode?: SelectionMode
  /** The selected days, `YYYY-MM-DD`. A range is `[start]` while the end is missing, then `[start, end]`. */
  selected: IsoDate[]
  /**
   * Called with the new selection. `complete` is true when the pick is finished: a single day, or the end of a range
   * (a picker closes then). Multiple days are never complete.
   */
  onSelect: (dates: IsoDate[], complete: boolean) => void
  /** Months shown side by side. */
  monthsCount?: number
  /** Outlined as today. Defaults to today in the browser's time zone. */
  today?: IsoDate
  /** BCP 47 locale for month and weekday names. */
  locale?: string
  /** First day of the week: 0 = Sunday, 1 = Monday … 6 = Saturday. Defaults to the locale's. */
  firstWeekday?: number
  /** Days that can't be picked (they stay visible and focusable, dimmed and struck through). */
  isDisabled?: (day: IsoDate) => boolean
  /**
   * Marks a day with a dot, e.g. one with events: returns what the dot means ("2 events"), which screen readers hear
   * after the date, or nothing for a plain day.
   */
  getDayMark?: (day: IsoDate) => string | undefined
  /**
   * With a complete range: the end a click changes, keeping the other one; a day past the kept end starts a new range
   * from it. Hovering previews the result. Without it, a click starts a new range.
   */
  editing?: 'start' | 'end'
  /** Picks whole weeks: the selected day's week is one band, and a click selects the first day of its week. */
  selectWeek?: boolean
  /** Moves the focus to the selected day (or today) when the calendar appears, e.g. when a popup opens. */
  autoFocus?: boolean
  /** Announced after the start of a range is picked. */
  rangeEndMessage?: string
  previousMonthLabel?: string
  nextMonthLabel?: string
  /** Names of the arrows in the month grid, which move by a year. */
  previousYearLabel?: string
  nextYearLabel?: string
  /** Names of the arrows in the year grid, which move by a page of years. */
  previousYearsLabel?: string
  nextYearsLabel?: string
  /** Name of the month-and-year button in the header, which switches to the month and year grids. */
  chooseMonthLabel?: string
  className?: string
}

/** Minimum swipe (px) to change month, and how much more horizontal than vertical it must be. */
const SWIPE_MIN = 40
const SWIPE_RATIO = 1.5

type View = 'days' | 'months' | 'years'

const cellBase =
  'relative flex h-10 min-w-10 cursor-pointer items-center justify-center text-sm font-bold tabular-nums transition-colors outline-none focus-visible:z-10 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring motion-reduce:transition-none'

/**
 * Month calendar for every date picker: one day, several days or a range, one or more months, and a month and year
 * grid behind the header button. The days are an ARIA grid: arrows move by day and week, Home and End to the start and
 * end of the week, PageUp and PageDown by month (with Shift, by year), Enter or Space picks. On touch, a sideways swipe
 * changes the month.
 */
export function Calendar({
  selectionMode = 'single',
  selected,
  onSelect,
  monthsCount = 1,
  today = todayIso(),
  locale = 'en',
  firstWeekday,
  isDisabled = () => false,
  getDayMark,
  selectWeek = false,
  editing,
  autoFocus = false,
  rangeEndMessage = 'Choose an end date.',
  previousMonthLabel = 'Previous month',
  nextMonthLabel = 'Next month',
  previousYearLabel = 'Previous year',
  nextYearLabel = 'Next year',
  previousYearsLabel = 'Previous years',
  nextYearsLabel = 'Next years',
  chooseMonthLabel = 'Choose the month and year',
  className,
}: CalendarProps) {
  const weekStartsOn = firstWeekday ?? localeFirstWeekday(locale)
  const anchorDay = selected[selected.length - 1] ?? selected[0] ?? today
  const [focused, setFocused] = useState<IsoDate>((editing === 'end' ? selected[1] : undefined) ?? selected[0] ?? today)
  const [firstMonth, setFirstMonth] = useState<IsoDate>(() => {
    const first = monthStart(selected[0] ?? today)
    // Changing the end: the end's month is shown, as the last month when the start's month is too far to fit.
    const end = editing === 'end' ? selected[1] : undefined
    if (!end || monthStart(end) <= shiftMonth(first, monthsCount - 1)) return first
    return shiftMonth(monthStart(end), -(monthsCount - 1))
  })
  const [view, setView] = useState<View>('days')
  const [hovered, setHovered] = useState<IsoDate | null>(null)
  /** A band follows the pointer or the focus: while a range waits for its end, or while one end is being changed. */
  const previewing = selectionMode === 'range' && (selected.length === 1 || (editing !== undefined && selected.length === 2))
  const [message, setMessage] = useState('')
  /** Direction of the last month change, for the enter animation (-1 previous, 1 next). */
  const [direction, setDirection] = useState<-1 | 0 | 1>(0)
  const rootRef = useRef<HTMLDivElement>(null)
  const moved = useRef(false)
  const swipe = useRef<{ x: number; y: number; id: number } | null>(null)
  const swiped = useRef(false)
  const titleId = useId()

  // The selection changed (a typed date, a preset, a click): show its month, unless it is already on screen.
  const [shownSelection, setShownSelection] = useState(selected.join())
  if (selected.join() !== shownSelection) {
    setShownSelection(selected.join())
    if (selected.length > 0 && selectionMode !== 'multiple') {
      const day = selectionMode === 'range' ? selected[0] : anchorDay
      setFocused(day)
      if (monthStart(day) < firstMonth || monthStart(day) > shiftMonth(firstMonth, monthsCount - 1)) {
        setFirstMonth(monthStart(day))
        setDirection(0)
      }
    }
  }

  const months = Array.from({ length: monthsCount }, (_, i) => shiftMonth(firstMonth, i))
  const lastMonth = months[months.length - 1]

  /** Focuses a day, and turns the months so it shows. */
  const focusDay = (day: IsoDate) => {
    const month = monthStart(day)
    if (month < firstMonth) {
      setDirection(-1)
      setFirstMonth(month)
    } else if (month > lastMonth) {
      setDirection(1)
      setFirstMonth(shiftMonth(month, -(monthsCount - 1)))
    }
    setFocused(day)
  }

  const turn = (by: number) => {
    setDirection(by > 0 ? 1 : -1)
    setFirstMonth(shiftMonth(firstMonth, by))
    setFocused(shiftMonth(focused, by))
  }

  // After a key press or a view change, the focus follows the focused day.
  useEffect(() => {
    if (!moved.current) return
    rootRef.current?.querySelector<HTMLElement>('[data-focus-target="true"]')?.focus()
  }, [focused, view])

  // On mount in a popup: the popup may still be hidden while it is placed, so try again for a few frames.
  useEffect(() => {
    if (!autoFocus) return
    let frame = 0
    let tries = 0
    const attempt = () => {
      const target = rootRef.current?.querySelector<HTMLElement>('[data-focus-target="true"]')
      target?.focus()
      if (document.activeElement !== target && ++tries < 20) frame = requestAnimationFrame(attempt)
    }
    attempt()
    return () => cancelAnimationFrame(frame)
    // Only when the calendar appears.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const pick = (day: IsoDate) => {
    if (isDisabled(day)) return
    if (selectWeek) return onSelect([weekStart(day, weekStartsOn)], true)
    if (selectionMode === 'single') return onSelect([day], true)
    if (selectionMode === 'multiple') {
      const next = selected.includes(day) ? selected.filter((d) => d !== day) : [...selected, day].sort()
      return onSelect(next, false)
    }
    if (editing && selected.length === 2) {
      setHovered(null)
      const [start, end] = selected
      // A day past the kept end starts a new range from it.
      if (editing === 'start' ? day > end : day < start) {
        setMessage(rangeEndMessage)
        return onSelect([day], false)
      }
      return onSelect(editing === 'start' ? [day, end] : [start, day], true)
    }
    if (selected.length !== 1) {
      setMessage(rangeEndMessage)
      return onSelect([day], false)
    }
    setMessage('')
    setHovered(null)
    const [start] = selected
    onSelect(day < start ? [day, start] : [start, day], true)
  }

  const onDaysKeyDown = (event: KeyboardEvent) => {
    const col = weekdayIndex(focused, weekStartsOn)
    const steps: Record<string, number> = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }
    let next: IsoDate | undefined
    if (event.key in steps) next = addDays(focused, steps[event.key])
    else if (event.key === 'Home') next = addDays(focused, -col)
    else if (event.key === 'End') next = addDays(focused, 6 - col)
    // The same day in the previous or next month (or year), as in the WAI-ARIA date picker pattern.
    else if (event.key === 'PageUp') next = addMonths(focused, event.shiftKey ? -12 : -1)
    else if (event.key === 'PageDown') next = addMonths(focused, event.shiftKey ? 12 : 1)
    if (!next) return
    event.preventDefault()
    moved.current = true
    focusDay(next)
    if (previewing) setHovered(next)
  }

  const onPointerDown = (event: PointerEvent) => {
    swiped.current = false
    if (event.pointerType === 'mouse') return
    swipe.current = { x: event.clientX, y: event.clientY, id: event.pointerId }
  }
  const onPointerUp = (event: PointerEvent) => {
    const start = swipe.current
    swipe.current = null
    if (!start || start.id !== event.pointerId || view !== 'days') return
    const dx = event.clientX - start.x
    const dy = event.clientY - start.y
    if (Math.abs(dx) < SWIPE_MIN || Math.abs(dx) < Math.abs(dy) * SWIPE_RATIO) return
    swiped.current = true
    setTimeout(() => (swiped.current = false), 0)
    turn(dx < 0 ? 1 : -1)
  }

  // Range shown: the chosen one, the start and the hovered day while the end is missing, or with `editing` the kept
  // end and the hovered day.
  const editingEnd = selectionMode === 'range' && selected.length === 2 ? editing : undefined
  // The hovered day crosses the kept end: the preview is a new range starting there.
  const crossing = editingEnd !== undefined && hovered !== null && (editingEnd === 'start' ? hovered > selected[1] : hovered < selected[0])
  const rangeStart =
    selectionMode !== 'range' ? undefined : crossing || (editingEnd === 'start' && hovered) ? (hovered ?? undefined) : selected[0]
  const rangeEnd =
    selectionMode !== 'range'
      ? undefined
      : crossing
        ? undefined
        : editingEnd === 'end' && hovered
          ? hovered
          : (selected[1] ?? (hovered && selected.length === 1 ? hovered : undefined))
  const [bandFrom, bandTo] = rangeStart && rangeEnd ? (rangeEnd < rangeStart ? [rangeEnd, rangeStart] : [rangeStart, rangeEnd]) : []
  const selectedWeek = selectWeek && selected[0] ? weekStart(selected[0], weekStartsOn) : null

  const header = (title: string, index: number) => (
    <div className="flex h-10 items-center justify-between gap-1">
      {index === 0 ? (
        <IconButton
          label={view === 'years' ? previousYearsLabel : view === 'months' ? previousYearLabel : previousMonthLabel}
          size="small"
          variant="ghost"
          icon={<CaretLeftIcon className="size-5" />}
          onClick={() => {
            if (view === 'days') turn(-1)
            else {
              setFocused(shiftYear(focused, view === 'years' ? -12 : -1))
              setFirstMonth(monthStart(shiftYear(focused, view === 'years' ? -12 : -1)))
            }
          }}
        />
      ) : (
        <span className="size-9" />
      )}
      {index === 0 ? (
        <button
          type="button"
          id={titleId}
          aria-label={`${title}, ${chooseMonthLabel}`}
          aria-expanded={view !== 'days'}
          onClick={() => setView(view === 'days' ? 'months' : view === 'months' ? 'years' : 'days')}
          className="flex h-9 cursor-pointer items-center rounded-xl px-2 font-bold hover:bg-accent focus-visible:outline-2 focus-visible:outline-ring"
        >
          {title}
        </button>
      ) : (
        <p className="m-0 font-bold">{title}</p>
      )}
      {index === months.length - 1 || view !== 'days' ? (
        <IconButton
          label={view === 'years' ? nextYearsLabel : view === 'months' ? nextYearLabel : nextMonthLabel}
          size="small"
          variant="ghost"
          icon={<CaretRightIcon className="size-5" />}
          onClick={() => {
            if (view === 'days') turn(1)
            else {
              setFocused(shiftYear(focused, view === 'years' ? 12 : 1))
              setFirstMonth(monthStart(shiftYear(focused, view === 'years' ? 12 : 1)))
            }
          }}
        />
      ) : (
        <span className="size-9" />
      )}
    </div>
  )

  if (view !== 'days') {
    const year = Number(focused.slice(0, 4))
    const firstYear = year - (year % 12)
    const items =
      view === 'months'
        ? Array.from({ length: 12 }, (_, i) => {
            const day = `${year}-${String(i + 1).padStart(2, '0')}-01`
            return {
              key: day,
              label: formatMonthName(day, locale),
              // Read after the visible month, so the name starts with what is shown.
              hint: String(year),
              current: day.slice(0, 7) === focused.slice(0, 7),
            }
          })
        : Array.from({ length: 12 }, (_, i) => ({
            key: String(firstYear + i),
            label: String(firstYear + i),
            hint: undefined,
            current: firstYear + i === year,
          }))
    const choose = (key: string) => {
      moved.current = true
      if (view === 'months') {
        const day = `${key.slice(0, 7)}-${focused.slice(8, 10)}`
        const clamped = monthStart(day) === key ? day : key // e.g. the 31st in a 30-day month
        setFocused(clamped)
        setFirstMonth(monthStart(clamped))
        setDirection(0)
        setView('days')
      } else {
        setFocused(`${key}${focused.slice(4, 8)}01`)
        setView('months')
      }
    }
    const onGridKeyDown = (event: KeyboardEvent) => {
      const moves: Record<string, number> = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -3, ArrowDown: 3 }
      if (!(event.key in moves) && event.key !== 'Escape') return
      if (event.key === 'Escape') {
        // Back to the days first; the next Esc closes the picker.
        event.preventDefault()
        event.stopPropagation()
        moved.current = true
        setView('days')
        return
      }
      event.preventDefault()
      const buttons = [...(event.currentTarget.querySelectorAll<HTMLButtonElement>('button') ?? [])]
      buttons[buttons.indexOf(document.activeElement as HTMLButtonElement) + moves[event.key]]?.focus()
    }
    return (
      <div ref={rootRef} className={cn('w-full min-w-[min(16rem,100%)] space-y-2', className)}>
        {header(view === 'months' ? String(year) : `${firstYear} – ${firstYear + 11}`, 0)}
        <div role="group" aria-labelledby={titleId} onKeyDown={onGridKeyDown} className="grid grid-cols-3 gap-1">
          {items.map((item) => (
            <button
              key={item.key}
              type="button"
              aria-pressed={item.current}
              data-focus-target={item.current}
              tabIndex={item.current ? 0 : -1}
              onClick={() => choose(item.key)}
              className={cn(cellBase, 'h-12 rounded-xl', item.current ? 'bg-primary text-primary-foreground' : 'hover:bg-accent')}
            >
              {item.label}
              {item.hint && <span className="sr-only"> {item.hint}</span>}
            </button>
          ))}
        </div>
      </div>
    )
  }

  return (
    <div ref={rootRef} className={cn('w-full', className)}>
      <div className="flex flex-wrap gap-x-6 gap-y-4">
        {months.map((month, index) => {
          const first = addDays(month, -weekdayIndex(month, weekStartsOn))
          const weeks = Array.from({ length: 6 }, (_, w) => Array.from({ length: 7 }, (_, d) => addDays(first, w * 7 + d)))
          const gridLabel = formatMonthYear(month, locale)
          return (
            <div key={month} className="min-w-[min(16rem,100%)] flex-1 space-y-1">
              {header(gridLabel, index)}
              <div
                key={`${month}-grid`}
                role="grid"
                tabIndex={-1}
                aria-label={gridLabel}
                aria-multiselectable={selectionMode !== 'single' || undefined}
                onKeyDown={onDaysKeyDown}
                onPointerDown={onPointerDown}
                onPointerUp={onPointerUp}
                onPointerCancel={() => (swipe.current = null)}
                onPointerLeave={() => previewing && setHovered(null)}
                onClickCapture={(event) => {
                  if (!swiped.current) return
                  swiped.current = false
                  event.stopPropagation()
                  event.preventDefault()
                }}
                className={cn(
                  'touch-pan-y',
                  direction === 1 && 'motion-safe:animate-month-next',
                  direction === -1 && 'motion-safe:animate-month-previous',
                )}
              >
                <div role="row" className="grid grid-cols-7">
                  {weeks[0].map((day) => (
                    <span
                      key={day}
                      role="columnheader"
                      aria-label={new Intl.DateTimeFormat(locale, { weekday: 'long', timeZone: 'UTC' }).format(
                        new Date(`${day}T12:00:00Z`),
                      )}
                      className="py-1 text-center text-xs font-bold text-muted-foreground"
                    >
                      {formatWeekdayShort(day, locale)}
                    </span>
                  ))}
                </div>
                {/* With several months, a week made only of the other months' days is left out: a row needs a day. */}
                {weeks
                  .filter((week) => monthsCount === 1 || week.some((day) => monthStart(day) === month))
                  .map((week) => (
                    <div key={week[0]} role="row" className="grid grid-cols-7 gap-y-0.5">
                      {week.map((day) => {
                        const outside = monthStart(day) !== month
                        // With several months, days of the next and previous months are left blank.
                        if (outside && monthsCount > 1) return <span key={day} role="gridcell" aria-hidden="true" />
                        const disabled = isDisabled(day)
                        const mark = getDayMark?.(day)
                        const isEnd = day === bandFrom || day === bandTo
                        const inBand = bandFrom !== undefined && bandTo !== undefined && day > bandFrom && day < bandTo
                        const isSelected = selectedWeek
                          ? weekStart(day, weekStartsOn) === selectedWeek
                          : selectionMode === 'range'
                            ? (editingEnd ? day === rangeStart || day === rangeEnd : day === selected[0] || day === selected[1]) && !outside
                            : selected.includes(day)
                        const filled = isSelected
                        const col = weekdayIndex(day, weekStartsOn)
                        const banded = (selectedWeek && isSelected) || ((inBand || isEnd) && bandFrom !== bandTo)
                        return (
                          <button
                            key={day}
                            type="button"
                            role="gridcell"
                            data-day={day}
                            data-focus-target={day === focused}
                            tabIndex={day === focused ? 0 : -1}
                            aria-selected={isSelected || (inBand && !previewing) || undefined}
                            aria-disabled={disabled || undefined}
                            aria-current={day === today ? 'date' : undefined}
                            aria-label={mark ? `${formatFullDate(day, locale)}, ${mark}` : formatFullDate(day, locale)}
                            onClick={() => {
                              setFocused(day)
                              pick(day)
                            }}
                            onPointerEnter={() => previewing && setHovered(day)}
                            onFocus={() => previewing && setHovered(day)}
                            className={cn(
                              cellBase,
                              'rounded-xl',
                              // A range or a week is one band: square inner corners.
                              banded && 'rounded-none',
                              banded && (day === bandFrom || (selectedWeek && col === 0) || col === 0) && 'rounded-l-xl',
                              banded && (day === bandTo || (selectedWeek && col === 6) || col === 6) && 'rounded-r-xl',
                              filled
                                ? 'bg-primary text-primary-foreground'
                                : inBand || (previewing && isEnd)
                                  ? cn('text-foreground', previewing ? 'bg-primary/15' : 'bg-primary/25')
                                  : outside
                                    ? 'text-muted-foreground hover:bg-accent'
                                    : 'text-foreground hover:bg-accent',
                              disabled && 'cursor-not-allowed text-muted-foreground/50 line-through hover:bg-transparent',
                              day === today && !filled && 'ring-2 ring-primary/50 ring-inset',
                            )}
                          >
                            {formatDayOfMonth(day, locale)}
                            {mark && (
                              <span
                                aria-hidden="true"
                                className={cn(
                                  'absolute bottom-1 left-1/2 size-1.5 -translate-x-1/2 rounded-full forced-colors:bg-[CanvasText]',
                                  filled || disabled ? 'bg-current' : 'bg-primary-ink',
                                )}
                              />
                            )}
                          </button>
                        )
                      })}
                    </div>
                  ))}
              </div>
            </div>
          )
        })}
      </div>
      <p aria-live="polite" className="sr-only">
        {message}
      </p>
    </div>
  )
}

export type CalendarPickerProps = {
  /** Selected day, `YYYY-MM-DD`. */
  value: IsoDate
  onSelect: (day: IsoDate) => void
  /** Outlined as today. Defaults to today in the browser's time zone. */
  today?: IsoDate
  /** BCP 47 locale for month and weekday names. */
  locale?: string
  /** First day of the week: 0 = Sunday, 1 = Monday (default) … 6 = Saturday. */
  weekStartsOn?: number
  previousMonthLabel?: string
  nextMonthLabel?: string
  /** Picks whole weeks: the selected day's week is highlighted, and a click selects the first day of its week. */
  selectWeek?: boolean
  className?: string
}

/** A month calendar for one day: `Calendar` with a single selection. */
export function CalendarPicker({ value, onSelect, weekStartsOn = 1, ...props }: CalendarPickerProps) {
  return <Calendar {...props} firstWeekday={weekStartsOn} selected={[value]} onSelect={(dates) => dates[0] && onSelect(dates[0])} />
}
