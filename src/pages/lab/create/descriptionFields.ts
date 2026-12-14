import venues from '../../../content/venues.json'
import { locationFromDescription } from '../../../domain/venueFromDescription'
import { addDays, type IsoDate } from '../../../lib/dates'
import type { EventDraft } from './eventDraft'
import { TAG_SUGGESTIONS } from './styleTags'

// Campos do evento lidos de uma descrição colada (/new): quase sempre a descrição vem de outro
// lugar (Instagram, Facebook, WhatsApp) com tudo. Daqui saem nome, data, início, fim e local; estilos e
// preço o formulário já lê da descrição (draftStyles, draftPrice).

export type DescriptionFields = Partial<Pick<EventDraft, 'name' | 'date' | 'startTime' | 'endTime' | 'location'>>

const VENUES: Record<string, { name: string }> = venues

const URL = /https?:\/\/\S+|www\.\S+/giu

// ---------- nome ----------

// Emojis e enfeites nas pontas da linha ("🔥 ZOUK WEEKEND 🔥", "★ Festa ★").
const DECOR = String.raw`(?:[\p{Extended_Pictographic}\p{Emoji_Modifier}\s#*•·|~=_★☆–—-]|\u{FE0F}|\u{200D}|\u{20E3})+`
const EDGE = new RegExp(`^${DECOR}|${DECOR}$`, 'gu')
const INFO_LINE = /^\s*(?:\+\s*)?(?:mais\s+info(?:rma[cç][oõ]es)?|more\s+info|info|en|pt|es)\s*:/iu
const ONLY_HANDLES = /^(?:\s*(?:@[\p{L}\p{N}_.]+|https?:\/\/\S+)\s*)+$/u
const LIST_ITEM = /^\s*(?:[-*•]|\d+[.)])\s/u
const SMALL_WORDS = new Set([
  'de',
  'da',
  'do',
  'das',
  'dos',
  'e',
  'em',
  'no',
  'na',
  'nos',
  'nas',
  'a',
  'o',
  'as',
  'os',
  'com',
  'of',
  'the',
  'and',
  'in',
  'y',
  'del',
  'la',
  'el',
])
const ACRONYMS = new Set(TAG_SUGGESTIONS.filter((tag) => tag === tag.toUpperCase()).map((tag) => tag.toUpperCase()))

/** "ZOUK WEEKEND LISBOA" → "Zouk Weekend Lisboa"; siglas (SBK, WCS) ficam. */
function titleCase(text: string): string {
  return text
    .split(/(\s+)/)
    .map((word, index) => {
      if (/^\s+$/.test(word) || ACRONYMS.has(word)) return word
      const lower = word.toLocaleLowerCase('pt')
      if (index > 0 && SMALL_WORDS.has(lower)) return lower
      return lower.charAt(0).toLocaleUpperCase('pt') + lower.slice(1)
    })
    .join('')
}

/**
 * Nome do evento: uma das primeiras linhas, curta e com cara de título (sem frase com ponto, horário,
 * preço ou @), sem os emojis das pontas e só o trecho antes da 1ª vírgula ("FESTA MENSAL, sábado, das
 * 22h" → "Festa Mensal"). Em caixa alta, vira "Título Assim".
 */
function nameFrom(text: string): string | undefined {
  const candidates = text
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line && !INFO_LINE.test(line) && !ONLY_HANDLES.test(line) && !LIST_ITEM.test(line))
    .slice(0, 3)
  for (const line of candidates) {
    const clean = line.replace(EDGE, '')
    if (/[.!?:]$|[.!?:]\s/u.test(clean)) continue
    const segment = clean
      .split(/,\s|\s[|–—-]\s/u)[0]
      .replace(EDGE, '')
      .trim()
    if (segment.length < 3 || segment.length > 60 || !/\p{L}{3}/u.test(segment)) continue
    if (/[@€]|https?:|\d\s*h(?!\p{L})/u.test(segment) || timeTokens(segment).length || dateIn(segment, '2000-01-01')) continue
    const letters = segment.replace(/[^\p{L}]/gu, '')
    return letters.length >= 4 && letters === letters.toLocaleUpperCase('pt') ? titleCase(segment) : segment
  }
  return undefined
}

// ---------- data ----------

const MONTHS: [RegExp, number][] = [
  [/^(?:jan(?:eiro|uary)?|enero)$/u, 1],
  [/^(?:fev(?:ereiro)?|feb(?:ruary|rero)?)$/u, 2],
  [/^(?:mar(?:[cç]o|ch|zo)?)$/u, 3],
  [/^(?:abr(?:il)?|apr(?:il)?)$/u, 4],
  [/^(?:mai(?:o)?|may(?:o)?)$/u, 5],
  [/^(?:jun(?:ho|e|io)?)$/u, 6],
  [/^(?:jul(?:ho|y|io)?)$/u, 7],
  [/^(?:ago(?:sto)?|aug(?:ust)?)$/u, 8],
  [/^(?:set(?:embro)?|sep(?:t(?:ember)?)?|septiembre)$/u, 9],
  [/^(?:out(?:ubro)?|oct(?:ober|ubre)?)$/u, 10],
  [/^(?:nov(?:embro|ember|iembre)?)$/u, 11],
  [/^(?:dez(?:embro)?|dec(?:ember)?|dic(?:iembre)?)$/u, 12],
]
const MONTH_WORD = String.raw`[a-zç]{3,10}\.?`
const DAY_MONTH = new RegExp(
  String.raw`(?<![\p{L}\d])(\d{1,2})(?:º|st|nd|rd|th)?\s*(?:de\s+|of\s+)?(${MONTH_WORD})(?:\s+(?:de\s+)?(\d{4}))?(?!\p{L})`,
  'giu',
)
const MONTH_DAY = new RegExp(String.raw`(?<!\p{L})(${MONTH_WORD})\s+(\d{1,2})(?:st|nd|rd|th)?(?:,?\s+(\d{4}))?(?![\d€])`, 'giu')
const NUMERIC = /(?<![\d.,/:€])(\d{1,2})[/.](\d{1,2})(?:[/.](\d{4}|\d{2}))?(?![\d€.,]|\s*€)/gu

const WEEKDAYS: [RegExp, number][] = [
  [/(?<!\p{L})(?:domingos?|sunday|sun|dom)(?!\p{L})/iu, 0],
  [/(?<!\p{L})(?:segunda(?:s)?-feiras?|(?:às|as|nas|todas\s+as)\s+segundas?|monday|mon|lunes)(?!\p{L})/iu, 1],
  [/(?<!\p{L})(?:ter[cç]as?(?:-feiras?)?|tuesday|tue|martes)(?!\p{L})/iu, 2],
  [/(?<!\p{L})(?:quartas?(?:-feiras?)?|wednesday|wed|mi[eé]rcoles)(?!\p{L})/iu, 3],
  [/(?<!\p{L})(?:quintas?(?:-feiras?)?(?!\s+d[aeo]s?\s)|thursday|thu|jueves)(?!\p{L})/iu, 4],
  [/(?<!\p{L})(?:sextas?(?:-feiras?)?|friday|fri|viernes)(?!\p{L})/iu, 5],
  [/(?<!\p{L})(?:s[aá]bados?|saturday|sat)(?!\p{L})/iu, 6],
]

const monthOf = (word: string) => MONTHS.find(([pattern]) => pattern.test(word.toLowerCase().replace(/\.$/, '')))?.[1]

/** Data no ano dado; sem ano, a próxima a partir de hoje. undefined se não existe (31/02). */
function isoDate(day: number, month: number, year: number | undefined, today: IsoDate): IsoDate | undefined {
  const build = (y: number) => {
    const date = new Date(Date.UTC(y, month - 1, day))
    return date.getUTCMonth() === month - 1 ? date.toISOString().slice(0, 10) : undefined
  }
  if (year) return build(year < 100 ? 2000 + year : year)
  const thisYear = Number(today.slice(0, 4))
  const date = build(thisYear)
  return date && date < today ? build(thisYear + 1) : date
}

/** Data escrita (12/12, 12 de dezembro, Dec 12) ou, sem ela, o dia da semana citado primeiro (o próximo). */
function dateIn(text: string, today: IsoDate): IsoDate | undefined {
  const found: { at: number; date: IsoDate }[] = []
  for (const match of text.matchAll(DAY_MONTH)) {
    const month = monthOf(match[2])
    const date = month && isoDate(Number(match[1]), month, match[3] ? Number(match[3]) : undefined, today)
    if (date) found.push({ at: match.index, date })
  }
  for (const match of text.matchAll(MONTH_DAY)) {
    const month = monthOf(match[1])
    const date = month && isoDate(Number(match[2]), month, match[3] ? Number(match[3]) : undefined, today)
    if (date) found.push({ at: match.index, date })
  }
  for (const match of text.matchAll(NUMERIC)) {
    const date = Number(match[2]) <= 12 && isoDate(Number(match[1]), Number(match[2]), match[3] ? Number(match[3]) : undefined, today)
    if (date) found.push({ at: match.index, date })
  }
  if (found.length) return found.sort((a, b) => a.at - b.at)[0].date

  if (/(?<!\p{L})(?:amanh[ãa]|tomorrow|ma[ñn]ana)(?!\p{L})/iu.test(text)) return addDays(today, 1)
  if (/(?<!\p{L})(?:hoje|today|hoy|tonight|esta\s+noite)(?!\p{L})/iu.test(text)) return today
  const weekday = WEEKDAYS.map(([pattern, day]) => ({ day, at: text.search(pattern) }))
    .filter(({ at }) => at >= 0)
    .sort((a, b) => a.at - b.at)[0]
  if (!weekday) return undefined
  const todayDay = new Date(`${today}T00:00:00Z`).getUTCDay()
  return addDays(today, (weekday.day - todayDay + 7) % 7)
}

// ---------- horário ----------

type TimeToken = { at: number; end: number; minutes: number }

const TIME =
  /(?<![\d.,:/€(])(\d{1,2})(?:[:h](\d{2})|h|\s*([ap])\.?m\.?)(?![\d€]|\p{L}{2})|(?<!\p{L})(meia[-\s]noite|midnight|meio[-\s]dia|noon)(?!\p{L})/giu
// Duração, não horário: "(1h cada)", "1h de duração", "2h each".
const DURATION_AFTER = /^\s*(?:cada|de\s+dura|each|long|por\s+aula)/iu

function timeTokens(text: string): TimeToken[] {
  const tokens: TimeToken[] = []
  for (const match of text.matchAll(TIME)) {
    const end = match.index + match[0].length
    if (DURATION_AFTER.test(text.slice(end))) continue
    let minutes: number
    if (match[4]) minutes = /meia|midnight/iu.test(match[4]) ? 0 : 12 * 60
    else {
      let hour = Number(match[1])
      const minute = Number(match[2] ?? 0)
      if (match[3]) {
        if (hour < 1 || hour > 12) continue
        hour = (hour % 12) + (match[3].toLowerCase() === 'p' ? 12 : 0)
      }
      if (hour > 24 || minute > 59) continue
      minutes = (hour % 24) * 60 + minute
    }
    tokens.push({ at: match.index, end, minutes })
  }
  return tokens
}

// Entre dois horários: é um intervalo ("22h às 4h", "20h00–21h30", "10pm to 2am").
const RANGE_GAP = /^\s*(?:[–—-]|[àa]s?|to|till|until|at[eé](?:\s+[àa]s?)?|-\s*>|a)\s*$/iu
// Antes de um horário: é um fim ("até às 2h", "until midnight").
const END_BEFORE = /(?:at[eé]|until|till|hasta)\s+(?:[àa]s?\s+|las?\s+)?$/iu

const hhmm = (minutes: number) => `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`

/**
 * Início: o primeiro horário do texto que não é fim. Fim: o mais tarde entre os horários que fecham um
 * intervalo ou vêm depois de "até" (contando a madrugada depois da meia-noite como mais tarde).
 */
function timesIn(text: string): { startTime?: string; endTime?: string } {
  const tokens = timeTokens(text)
  const ends = new Set<TimeToken>()
  tokens.forEach((token, index) => {
    const previous = tokens[index - 1]
    if (previous && RANGE_GAP.test(text.slice(previous.end, token.at))) ends.add(token)
    else if (END_BEFORE.test(text.slice(Math.max(0, token.at - 20), token.at))) ends.add(token)
  })
  const start = tokens.find((token) => !ends.has(token))
  if (!start) return {}
  const later = (minutes: number) => (minutes <= start.minutes ? minutes + 24 * 60 : minutes)
  const end = [...ends].sort((a, b) => later(b.minutes) - later(a.minutes))[0]
  return { startTime: hhmm(start.minutes), ...(end ? { endTime: hhmm(end.minutes) } : {}) }
}

// ---------- tudo ----------

/** Campos que dá para tirar da descrição (só os encontrados). `today`: para "sábado" e datas sem ano. */
export function fieldsFromDescription(description: string, today: IsoDate): DescriptionFields {
  const text = description.replace(URL, ' ')
  const name = nameFrom(text)
  const date = dateIn(text, today)
  const { startTime, endTime } = timesIn(text)
  const location = locationFromDescription(description, VENUES, name ?? '')
  return {
    ...(name ? { name } : {}),
    ...(date ? { date } : {}),
    ...(startTime ? { startTime } : {}),
    ...(endTime ? { endTime } : {}),
    ...(location ? { location } : {}),
  }
}

export const FIELD_LABEL: Record<keyof DescriptionFields, string> = {
  name: 'Nome',
  date: 'Data',
  startTime: 'Início',
  endTime: 'Fim',
  location: 'Local',
}

/**
 * Preenche o rascunho com o que veio da descrição. Sem `overwrite` (ao colar), só os campos ainda vazios
 * ou com o valor padrão (data de hoje, 21:00–02:00); com ele (botão), todos os encontrados. Devolve o
 * rascunho novo e os campos trocados.
 */
export function fillFromDescription(
  draft: EventDraft,
  fields: DescriptionFields,
  defaults: EventDraft,
  overwrite: boolean,
  /** Campos que só são preenchidos vazios, mesmo com `overwrite` (o nome, no botão "Preencher"). */
  keep: readonly (keyof DescriptionFields)[] = [],
): { draft: EventDraft; filled: (keyof DescriptionFields)[] } {
  const next = { ...draft }
  const filled: (keyof DescriptionFields)[] = []
  for (const key of Object.keys(fields) as (keyof DescriptionFields)[]) {
    const value = fields[key]
    if (!value || value === draft[key]) continue
    const untouched = !draft[key].trim() || draft[key] === defaults[key]
    if (keep.includes(key) ? !!draft[key].trim() : !overwrite && !untouched) continue
    next[key] = value
    filled.push(key)
  }
  if (filled.includes('startTime') || filled.includes('endTime')) next.allDay = false
  return { draft: next, filled }
}
