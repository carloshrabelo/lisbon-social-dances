/** A calendar day as `YYYY-MM-DD`, with no time or time zone. */
export type IsoDate = string

/** Noon UTC of the day: formatting it in UTC never shifts it to the previous or next day. */
const noonUtc = (day: IsoDate) => new Date(`${day}T12:00:00Z`)

export function addDays(day: IsoDate, days: number): IsoDate {
  const date = noonUtc(day)
  date.setUTCDate(date.getUTCDate() + days)
  return date.toISOString().slice(0, 10)
}

/** First day of the day's month. */
export const monthStart = (day: IsoDate): IsoDate => `${day.slice(0, 8)}01`

export function shiftMonth(day: IsoDate, months: number): IsoDate {
  const [year, month] = day.split('-').map(Number)
  return new Date(Date.UTC(year, month - 1 + months, 1, 12)).toISOString().slice(0, 10)
}

/** The same day `months` later (or earlier), kept inside the month: Jan 31 + 1 month is Feb 28 (or 29). */
export function addMonths(day: IsoDate, months: number): IsoDate {
  const [year, month, date] = day.split('-').map(Number)
  const lastDay = new Date(Date.UTC(year, month - 1 + months + 1, 0, 12)).getUTCDate()
  return new Date(Date.UTC(year, month - 1 + months, Math.min(date, lastDay), 12)).toISOString().slice(0, 10)
}

/** Position of the day in a week that starts on `weekStartsOn` (0 = Sunday … 6 = Saturday). */
export const weekdayIndex = (day: IsoDate, weekStartsOn: number) => (noonUtc(day).getUTCDay() - weekStartsOn + 7) % 7

/** Today in the browser's time zone. */
export function todayIso(): IsoDate {
  const now = new Date()
  return new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate(), 12)).toISOString().slice(0, 10)
}

const format = (day: IsoDate, locale: string, options: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat(locale, { ...options, timeZone: 'UTC' }).format(noonUtc(day))

const capitalize = (text: string) => text.charAt(0).toLocaleUpperCase() + text.slice(1)

/** "November 2026" */
export const formatMonthYear = (day: IsoDate, locale: string) => capitalize(format(day, locale, { month: 'long', year: 'numeric' }))
/** "Mon" */
export const formatWeekdayShort = (day: IsoDate, locale: string) => capitalize(format(day, locale, { weekday: 'short' }).replace('.', ''))
/** "7" */
export const formatDayOfMonth = (day: IsoDate, locale: string) => format(day, locale, { day: 'numeric' })
/** "Monday, December 7, 2026" */
export const formatFullDate = (day: IsoDate, locale: string) => capitalize(format(day, locale, { dateStyle: 'full' }))
/** "Mon, 12/7/2026" */
export const formatShortDate = (day: IsoDate, locale: string) =>
  `${formatWeekdayShort(day, locale)}, ${format(day, locale, { day: '2-digit', month: '2-digit', year: 'numeric' })}`

/** First day of the week that holds the day. */
export const weekStart = (day: IsoDate, weekStartsOn: number): IsoDate => addDays(day, -weekdayIndex(day, weekStartsOn))

/** First day of the day's quarter (January, April, July or October). */
export function quarterStart(day: IsoDate): IsoDate {
  const month = Number(day.slice(5, 7))
  const first = Math.floor((month - 1) / 3) * 3 + 1
  return `${day.slice(0, 4)}-${String(first).padStart(2, '0')}-01`
}

/** January 1 of the day's year. */
export const yearStart = (day: IsoDate): IsoDate => `${day.slice(0, 4)}-01-01`

/** The same day of the month in another year (February 29 becomes March 1). */
export const shiftYear = (day: IsoDate, years: number): IsoDate => {
  const [year, month, date] = day.split('-').map(Number)
  return new Date(Date.UTC(year + years, month - 1, date, 12)).toISOString().slice(0, 10)
}

/** A span of time to pick as a whole. */
export type Period = 'week' | 'month' | 'quarter' | 'year'

/** First day of the period that holds the day. */
export function periodStart(day: IsoDate, period: Period, weekStartsOn = 1): IsoDate {
  if (period === 'week') return weekStart(day, weekStartsOn)
  if (period === 'month') return monthStart(day)
  if (period === 'quarter') return quarterStart(day)
  return yearStart(day)
}

/** "Dec 7 – 13, 2026", "December 2026", "Q4 2026", "2026" */
export function formatPeriod(day: IsoDate, period: Period, locale: string, weekStartsOn = 1): string {
  const start = periodStart(day, period, weekStartsOn)
  if (period === 'week') {
    const formatter = new Intl.DateTimeFormat(locale, { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' })
    return formatter.formatRange(noonUtc(start), noonUtc(addDays(start, 6)))
  }
  if (period === 'month') return formatMonthYear(start, locale)
  if (period === 'quarter') return `Q${Math.floor(Number(start.slice(5, 7)) / 3) + 1} ${start.slice(0, 4)}`
  return start.slice(0, 4)
}

/** "Dec", "December" */
export const formatMonthName = (day: IsoDate, locale: string, width: 'short' | 'long' = 'short') =>
  capitalize(format(day, locale, { month: width }).replace('.', ''))

/** A time of day as `HH:mm` or `HH:mm:ss`, 24-hour, with no date or time zone. */
export type IsoTime = string

const pad = (n: number) => String(n).padStart(2, '0')

/** Hours, minutes and seconds of a time. */
export function timeParts(time: IsoTime): [number, number, number] {
  const [h = 0, m = 0, s = 0] = time.split(':').map(Number)
  return [h, m, s]
}

export const toIsoTime = (h: number, m: number, s: number | undefined) => `${pad(h)}:${pad(m)}${s === undefined ? '' : `:${pad(s)}`}`

/**
 * Reads a typed time: "9", "930", "9:30", "21:30:15", "9.30 pm", "12am". Returns null when it is not a time.
 * Seconds are kept only with `seconds`.
 */
export function parseTime(text: string, seconds = false): IsoTime | null {
  const match = text
    .trim()
    .toLowerCase()
    .match(/^(\d{1,2})(?:[:.h ]?(\d{2}))?(?:[:.]?(\d{2}))?\s*(a|p|am|pm|a\.m\.|p\.m\.)?$/)
  if (!match) return null
  let h = Number(match[1])
  const m = Number(match[2] ?? 0)
  const s = Number(match[3] ?? 0)
  const meridiem = match[4]?.[0]
  if (meridiem) {
    if (h < 1 || h > 12) return null
    h = (h % 12) + (meridiem === 'p' ? 12 : 0)
  }
  if (h > 23 || m > 59 || s > 59) return null
  return toIsoTime(h, m, seconds ? s : undefined)
}

/** "21:30", or "9:30 PM" with `hour12`, in the locale's style. */
export function formatTime(time: IsoTime, locale: string, options: { hour12?: boolean; seconds?: boolean } = {}) {
  const [h, m, s] = timeParts(time)
  return new Intl.DateTimeFormat(locale, {
    hour: options.hour12 ? 'numeric' : '2-digit',
    minute: '2-digit',
    second: options.seconds ? '2-digit' : undefined,
    hour12: options.hour12 ?? false,
    timeZone: 'UTC',
  }).format(new Date(Date.UTC(2000, 0, 1, h, m, s)))
}

/** True when the text is a real calendar day written as `YYYY-MM-DD`. */
export function isIsoDate(text: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(text)) return false
  return noonUtc(text).toISOString().slice(0, 10) === text
}

/** `YYYY-MM-DD` from a year, a month (1–12) and a day, or null when that day does not exist. */
export function isoFromParts(year: number, month: number, day: number): IsoDate | null {
  const text = `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`
  return isIsoDate(text) ? text : null
}

/** The day of the week, 0 = Sunday … 6 = Saturday. */
export const dayOfWeek = (day: IsoDate) => noonUtc(day).getUTCDay()

/** First day of the week in the locale's calendar (0 = Sunday … 6 = Saturday), or Monday when the browser can't tell. */
export function localeFirstWeekday(locale: string): number {
  try {
    const info = new Intl.Locale(locale) as Intl.Locale & {
      getWeekInfo?: () => { firstDay: number }
      weekInfo?: { firstDay: number }
    }
    const firstDay = info.getWeekInfo?.().firstDay ?? info.weekInfo?.firstDay
    // Intl counts 1 = Monday … 7 = Sunday.
    if (firstDay) return firstDay % 7
  } catch {
    // An unknown locale: use the default.
  }
  return 1
}

/** How the locale writes a day with digits: the order of day, month and year, and the separator ("dd/mm/yyyy"). */
export type DatePattern = { order: ('day' | 'month' | 'year')[]; separator: string }

export function localeDatePattern(locale: string): DatePattern {
  const parts = new Intl.DateTimeFormat(locale, { day: '2-digit', month: '2-digit', year: 'numeric', timeZone: 'UTC' }).formatToParts(
    noonUtc('2026-12-31'),
  )
  const order = parts
    .filter((part) => part.type === 'day' || part.type === 'month' || part.type === 'year')
    .map((part) => part.type) as DatePattern['order']
  const separator = parts.find((part) => part.type === 'literal')?.value.trim() || '/'
  return { order: order.length === 3 ? order : ['month', 'day', 'year'], separator }
}

/** The input mask for the locale's numeric dates, e.g. "99/99/9999" or "9999-99-99". */
export function localeDateMask(locale: string): string {
  const { order, separator } = localeDatePattern(locale)
  return order.map((part) => (part === 'year' ? '9999' : '99')).join(separator.replace(/[9A*\\]/g, (char) => `\\${char}`))
}

/** "DD/MM/YYYY", the hint for the locale's numeric dates. */
export function localeDatePlaceholder(locale: string): string {
  const { order, separator } = localeDatePattern(locale)
  return order.map((part) => (part === 'year' ? 'YYYY' : part === 'month' ? 'MM' : 'DD')).join(separator)
}

/** The day in the locale's numeric format, as the mask writes it: "31/12/2026". */
export function formatNumericDate(day: IsoDate, locale: string): string {
  const { order, separator } = localeDatePattern(locale)
  const values = { year: day.slice(0, 4), month: day.slice(5, 7), day: day.slice(8, 10) }
  return order.map((part) => values[part]).join(separator)
}

/**
 * Reads a typed day: `YYYY-MM-DD`, or the locale's numeric format with a four-digit year ("31/12/2026" in en-GB,
 * "12/31/2026" in en-US). Returns null when it is not a real day.
 */
export function parseDate(text: string, locale: string): IsoDate | null {
  const trimmed = text.trim()
  if (isIsoDate(trimmed)) return trimmed
  const numbers = trimmed.match(/\d+/g)
  if (!numbers || numbers.length !== 3) return null
  const { order } = localeDatePattern(locale)
  const values: Record<string, number> = {}
  order.forEach((part, i) => (values[part] = Number(numbers[i])))
  if (String(values.year).length !== 4) return null
  return isoFromParts(values.year, values.month, values.day)
}

/** How a picker shows a day: `Intl.DateTimeFormat` options, or a function. */
export type DateFormat = Intl.DateTimeFormatOptions | ((day: IsoDate, locale: string) => string)

/** The day in the given format; "Dec 31, 2026" by default. */
export function formatDate(day: IsoDate, locale: string, dateFormat: DateFormat = { dateStyle: 'medium' }): string {
  if (typeof dateFormat === 'function') return dateFormat(day, locale)
  return format(day, locale, dateFormat)
}

/** "Dec 23 – 28, 2026": two days as one range, in the given format. */
export function formatDateRange(start: IsoDate, end: IsoDate, locale: string, dateFormat: DateFormat = { dateStyle: 'medium' }): string {
  if (typeof dateFormat === 'function') return `${dateFormat(start, locale)} – ${dateFormat(end, locale)}`
  return new Intl.DateTimeFormat(locale, { ...dateFormat, timeZone: 'UTC' }).formatRange(noonUtc(start), noonUtc(end))
}

/** Last day of the day's month. */
export const monthEnd = (day: IsoDate): IsoDate => addDays(shiftMonth(day, 1), -1)
