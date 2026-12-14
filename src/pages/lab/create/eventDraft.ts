import { readableInText, styleMatches } from './descriptionStyles'
import { descriptionTags } from './descriptionTokens'
import { sameTag, titleTag } from './styleTags'
import { CALENDARS, type CalendarSource } from '../../../domain/calendarSources'
import type { GCalEvent } from '../../../domain/gcal'
import { type EventStatus, parseSummary } from '../../../domain/parseSummary'
import { priceFromDescription } from '../../../domain/price/descriptionPrice'
import { labeledPrice } from '../../../domain/price/labeledPrice'
import { addDays, type IsoDate, isIsoDate, lisbonDate, lisbonMidnight } from '../../../lib/dates'
import { htmlToText } from '../../../lib/text'
import type { DanceEvent } from '../../../domain/event'

// Rascunho de evento do formulário de criação (/new): o que a pessoa preenche → o evento no
// formato do calendário principal ("Tag • Nome • Preço" no título), o link do Google Agenda para criar o
// evento e o texto para copiar. O preview passa pelo mesmo caminho do app (toDanceEvent), então o card
// mostra exatamente o que o app vai entender.

export type EventDraft = {
  status: '' | EventStatus
  /**
   * Estilos escolhidos no campo "Estilos" que cabem na tag do título. Os que não cabem vão para a
   * descrição (como chips) e saem daqui; os citados no nome já estão no título.
   */
  tags: string[]
  name: string
  price: string
  date: IsoDate
  /** "HH:MM"; com fim antes do início, o evento termina no dia seguinte. */
  startTime: string
  endTime: string
  allDay: boolean
  location: string
  description: string
  /** Calendário pré-selecionado no Google Agenda ('' = o padrão da pessoa). */
  calendar: '' | CalendarSource
}

export const emptyDraft = (date: IsoDate): EventDraft => ({
  status: '',
  tags: [],
  name: '',
  price: '',
  date,
  startTime: '21:00',
  endTime: '02:00',
  allDay: false,
  location: '',
  description: '',
  calendar: '',
})

const STATUS_PREFIX: Record<EventStatus, string> = { cancelled: '(Cancelado) ', postponed: '(Adiado) ' }

/** Onde o estilo está: na tag do título (escolhido no campo), no nome do evento ou na descrição. */
export type StyleSource = 'tag' | 'name' | 'description'
export type DraftStyle = { tag: string; source: StyleSource }

/** Estilos que o app lê no nome (os de texto corrido: Salsa, Kizomba…; siglas e conjuntos, não). */
const nameTags = (name: string) => styleMatches(name).flatMap((match) => (readableInText(match.text) ? [match.tag] : []))

/**
 * Todos os estilos do evento, sem repetição, com a origem: os do nome, os escolhidos (tag do título) e
 * os da descrição. É o que o campo "Estilos" mostra.
 */
export function draftStyles(draft: EventDraft): DraftStyle[] {
  const all: DraftStyle[] = [
    ...nameTags(draft.name).map((tag) => ({ tag, source: 'name' as const })),
    ...draft.tags.map((tag) => ({ tag, source: 'tag' as const })),
    ...descriptionTags(draft.description).map((tag) => ({ tag, source: 'description' as const })),
  ]
  return all.filter((style, index) => all.findIndex((other) => sameTag(other.tag, style.tag)) === index)
}

/** Tag do título, a partir de todos os estilos (ver titleTag: um estilo, ou a sigla da combinação). */
export const draftTitleTag = (draft: EventDraft) => titleTag(draftStyles(draft).map((style) => style.tag))

/**
 * Estilo novo no campo "Estilos": se com ele os estilos ainda cabem numa tag do título, fica no título
 * (`tags`); senão vai para a descrição, junto com os escolhidos que estavam no título e deixam de caber
 * (os do nome já estão no título). Devolve os estilos que ficam no título e os que vão para a descrição.
 */
export function placeStyle(draft: EventDraft, tag: string): { tags: string[]; toDescription: string[] } {
  const styles = draftStyles(draft)
  if (titleTag([...styles.map((style) => style.tag), tag])) return { tags: [...draft.tags, tag], toDescription: [] }
  const inText = styles.filter((style) => style.source !== 'tag').map((style) => style.tag)
  return { tags: [], toDescription: [...draft.tags, tag].filter((picked) => !inText.some((other) => sameTag(other, picked))) }
}

/**
 * Estilo escolhido no prefixo do nome (a tag do título): soma aos escolhidos se ainda couber numa tag; senão
 * troca os escolhidos por ele. Nada vai para a descrição: os estilos do nome (presos, com cadeado) e os da
 * descrição ficam; se o novo não combina com eles, a escolha é recusada com o motivo.
 */
export function pickTitleStyle(draft: EventDraft, tag: string): { tags: string[] } | { reason: string } {
  const styles = draftStyles(draft)
  if (styles.some((style) => style.source === 'tag' && sameTag(style.tag, tag))) return { tags: draft.tags }
  if (titleTag([...styles.map((style) => style.tag), tag])) return { tags: [...draft.tags, tag] }
  const fixed = styles.filter((style) => style.source !== 'tag')
  if (titleTag([...fixed.map((style) => style.tag), tag])) return { tags: [tag] }
  const where = (source: StyleSource) => (source === 'name' ? 'no nome' : 'na descrição')
  return { reason: `Não forma tag com ${fixed.map((style) => `${style.tag} (${where(style.source)})`).join(', ')}` }
}

/**
 * Nome novo: estilo escrito no nome manda na tag do título. Os escolhidos no prefixo que deixam de formar tag com
 * ele saem (não vão para a descrição); sem estilo no nome, nada muda.
 */
export function withName(draft: EventDraft, name: string): EventDraft {
  const next = { ...draft, name }
  if (!nameTags(name).length || draftTitleTag(next)) return next
  const fixed = draftStyles({ ...next, tags: [] }).map((style) => style.tag)
  const tags = draft.tags.reduce<string[]>((kept, tag) => (titleTag([...fixed, ...kept, tag]) ? [...kept, tag] : kept), [])
  return { ...next, tags }
}

/** Onde está o preço que o app vai ler: no título, na descrição; ou um valor no nome, que o app não lê como preço. */
export type DraftPrice = {
  price: string
  source: 'title' | 'description' | 'name'
  /** Na descrição, numa linha "Preço: …" que o app não lê (só tabela, com bebida ou gratuito). */
  unread?: true
}

const PRICE_LINE = /^Preço:\s*(.+)$/m

const PRICE_IN_NAME = /(?:\d+(?:[.,]\d+)?\s*€|€\s*\d+(?:[.,]\d+)?)/u

export function draftPrice(draft: EventDraft): DraftPrice | undefined {
  if (draft.price.trim()) return { price: draft.price.trim(), source: 'title' }
  const fromDescription = priceFromDescription(draft.description)
  if (fromDescription) return { price: fromDescription, source: 'description' }
  const line = draft.description.match(PRICE_LINE)?.[1]?.trim()
  if (line) return { price: line, source: 'description', unread: true }
  const inName = draft.name.match(PRICE_IN_NAME)
  return inName ? { price: inName[0].replace(/\s+/g, ''), source: 'name' } : undefined
}

/** Preço escrito na descrição, numa linha própria; undefined se o app não o lê lá (só tabela, com bebida ou gratuito). */
export const descriptionPriceLine = (price: string) => `Preço: ${price.trim()}`
export const readsFromDescription = (price: string) => !!priceFromDescription(descriptionPriceLine(price))

/** Título do evento no calendário: "(Cancelado) Tag • Nome • Preço", ou "Nome • Preço" sem tag (as partes vazias saem). */
export function draftSummary(draft: EventDraft): string {
  const parts = [draftTitleTag(draft) ?? '', draft.name, draft.price].map((part) => part.trim()).filter(Boolean)
  return `${draft.status ? STATUS_PREFIX[draft.status] : ''}${parts.join(' • ')}`
}

const TIME = /^([01]\d|2[0-3]):([0-5]\d)$/
const minutesOf = (time: string) => {
  const match = time.match(TIME)
  return match ? Number(match[1]) * 60 + Number(match[2]) : undefined
}

type Span = { allDay: true; startDay: IsoDate; endDay: IsoDate } | { allDay: false; start: Minutes; end: Minutes }
/** Dia + minutos desde a meia-noite (fim pode passar de 24h: dia seguinte). */
type Minutes = { day: IsoDate; minutes: number }

/** Início e fim do rascunho; undefined se a data ou a hora estiverem incompletas. */
function draftSpan(draft: EventDraft): Span | undefined {
  if (!isIsoDate(draft.date)) return undefined
  if (draft.allDay) return { allDay: true, startDay: draft.date, endDay: addDays(draft.date, 1) }
  const start = minutesOf(draft.startTime)
  let end = minutesOf(draft.endTime)
  if (start === undefined) return undefined
  if (end === undefined) end = start + 3 * 60 // sem fim: 3 horas
  if (end <= start) end += 24 * 60
  return { allDay: false, start: { day: draft.date, minutes: start }, end: { day: draft.date, minutes: end } }
}

const DAY = 24 * 60
const atLisbon = ({ day, minutes }: Minutes) =>
  new Date(lisbonMidnight(addDays(day, Math.floor(minutes / DAY))).getTime() + (minutes % DAY) * 60_000)

/** "20261212T210000": hora local (de Lisboa, com ctz no link), sem Z. */
function localStamp({ day, minutes }: Minutes): string {
  const date = addDays(day, Math.floor(minutes / DAY)).replace(/-/g, '')
  const rest = minutes % DAY
  return `${date}T${String(Math.floor(rest / 60)).padStart(2, '0')}${String(rest % 60).padStart(2, '0')}00`
}

/** O rascunho como evento da API, para o preview (toDanceEvent). Sem data válida, undefined. */
export function draftToGCalEvent(draft: EventDraft): GCalEvent | undefined {
  const span = draftSpan(draft)
  if (!span) return undefined
  const description = draft.description.trim()
  const location = draft.location.trim()
  return {
    id: 'novo-evento',
    status: 'confirmed',
    htmlLink: '',
    summary: draftSummary(draft),
    ...(description ? { description } : {}),
    ...(location ? { location } : {}),
    ...(span.allDay
      ? { start: { date: span.startDay }, end: { date: span.endDay } }
      : { start: { dateTime: atLisbon(span.start).toISOString() }, end: { dateTime: atLisbon(span.end).toISOString() } }),
  }
}

/**
 * Link do Google Agenda que abre a tela de criação já preenchida (a pessoa confirma e salva). `src`
 * pré-seleciona o calendário; só funciona para quem pode editar esse calendário.
 */
export function googleCalendarCreateUrl(draft: EventDraft): string | undefined {
  const span = draftSpan(draft)
  if (!span) return undefined
  const dates = span.allDay
    ? `${span.startDay.replace(/-/g, '')}/${span.endDay.replace(/-/g, '')}`
    : `${localStamp(span.start)}/${localStamp(span.end)}`
  const params = new URLSearchParams({
    action: 'TEMPLATE',
    text: draftSummary(draft),
    dates,
    ctz: 'Europe/Lisbon',
    ...(draft.description.trim() ? { details: draft.description.trim() } : {}),
    ...(draft.location.trim() ? { location: draft.location.trim() } : {}),
    ...(draft.calendar ? { src: CALENDARS[draft.calendar].calendarId } : {}),
  })
  return `https://calendar.google.com/calendar/render?${params}`
}

const DATE_PT = new Intl.DateTimeFormat('pt-PT', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' })

/** Tudo em texto, para colar numa mensagem ou no calendário à mão. */
export function draftAsText(draft: EventDraft): string {
  const span = draftSpan(draft)
  const when = !span
    ? ''
    : `${DATE_PT.format(new Date(`${draft.date}T00:00:00Z`))}${span.allDay ? ' (dia inteiro)' : `, ${draft.startTime}–${draft.endTime || '?'}`}`
  const url = googleCalendarCreateUrl(draft)
  return [
    `Título: ${draftSummary(draft)}`,
    when && `Quando: ${when}`,
    draft.location.trim() && `Local: ${draft.location.trim()}`,
    draft.description.trim() && `Descrição:\n${draft.description.trim()}`,
    url && `Google Agenda: ${url}`,
  ]
    .filter(Boolean)
    .join('\n\n')
}

// --- Preço ---

export type PriceCheck = { level: 'ok' | 'warning' | 'error'; message: string }

const KNOWN_TEXT = /^(pago|paid|contribui[cç][aã]o volunt[aá]ria|doa[cç][aã]o|donation)$/i

/**
 * O preço como o app vai ler: se o título não o reconhece como preço, ele vira parte do nome (erro);
 * qualificação que o app não traduz aparece como veio (aviso).
 */
export function checkPrice(price: string, withTag = true): PriceCheck {
  const text = price.trim()
  if (!text) return { level: 'ok', message: 'Sem preço: o app mostra "Ver descrição | Consultar organizador".' }
  if (text.includes(' • ')) return { level: 'error', message: 'O preço não pode ter " • " (é o separador do título).' }
  if (parseSummary(`${withTag ? 'Tag • ' : ''}Nome • ${text}`).price !== text)
    return {
      level: 'error',
      message: withTag
        ? 'Não parece preço (falta "€" ou uma palavra como Gratuito/Pago): vai virar parte do nome.'
        : 'Sem tag no título, o preço precisa começar com o valor ("10€…") ou ser só Gratuito/Pago/Contribuição: senão o app lê o nome como tag.',
    }
  const unknown = labeledPrice(text).options.flatMap((option) =>
    option.rawLabel ? [option.rawLabel] : option.text && !KNOWN_TEXT.test(option.text) ? [option.text] : [],
  )
  if (unknown.length > 0)
    return { level: 'warning', message: `Sem rótulo conhecido (aparece como veio, sem tradução): ${unknown.join(', ')}.` }
  return { level: 'ok', message: 'Formato reconhecido.' }
}

export type PriceSuggestion = { price: string; label: string }

const euros = (value: number) => `${String(value).replace('.', ',')}€`

/**
 * Formatos que o app entende (src/domain/price/labeledPrice.ts), preenchidos com os valores digitados
 * ("10 15" → "10€ ou 15€", "10€ sócios / 15€ não sócios"…). Sem valor digitado, com valores de exemplo.
 */
export function priceSuggestions(input: string): PriceSuggestion[] {
  const values = [...input.matchAll(/\d+(?:[.,]\d+)?/g)].map((match) => Number(match[0].replace(',', '.')))
  const [a = 10, b = a + 5] = values
  const [x, y] = [euros(a), euros(b)]
  const suggestions: PriceSuggestion[] = [
    ...(values.length > 2 ? [{ price: values.map(euros).join(' ou '), label: 'Várias opções' }] : []),
    { price: x, label: 'Valor único' },
    { price: `${x} ou ${y}`, label: 'Alternativas' },
    { price: `${x} a ${y} (flexível)`, label: 'Faixa flexível' },
    { price: `${x} sócios / ${y} não sócios`, label: 'Sócios e não sócios' },
    { price: `${y} ou ${x} (alunos)`, label: 'Desconto para alunos' },
    { price: `${x} ou ${y} (porta)`, label: 'Antecipado e na porta' },
    { price: `${x} até 1h após ${y}`, label: 'Muda de preço à 1h' },
    { price: `${y} (${x} bebida incluída)`, label: 'Com bebida incluída' },
    { price: `${x} com bebida`, label: 'Com uma bebida' },
    { price: `${x} (consumo mínimo)`, label: 'Consumo mínimo' },
    { price: `${x} ou Gratuito`, label: 'Pago ou gratuito' },
    { price: 'Gratuito', label: 'Gratuito' },
    { price: 'Contribuição voluntária', label: 'Contribuição' },
    { price: 'Pago', label: 'Pago, sem valor' },
    { price: `Pago (${x}?)`, label: 'Valor a confirmar' },
  ]
  const seen = new Set<string>()
  return suggestions.filter(({ price }) => !seen.has(price) && seen.add(price))
}

/**
 * Formatos que o app lê na descrição (para o chip de preço): os de priceSuggestions que ele já lê lá, e os
 * de alternativas com "|" no lugar de "ou" ("10€ ou 8€" → "10€ | 8€", a tabela de valores). Os outros
 * saem: escolhidos, deixariam de ser preço na descrição.
 */
export function descriptionPriceSuggestions(input: string): PriceSuggestion[] {
  const seen = new Set<string>()
  return priceSuggestions(input).flatMap((suggestion) => {
    const price = readsFromDescription(suggestion.price) ? suggestion.price : suggestion.price.replace(/ ou /g, ' | ')
    if (!readsFromDescription(price) || seen.has(price)) return []
    seen.add(price)
    return [{ ...suggestion, price }]
  })
}

const LISBON_TIME = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Lisbon', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })

/**
 * Evento do calendário → rascunho do /new (Duplicar): nome, estilo do título, preço do título, dia e horário em
 * Lisboa, local, descrição em texto e o calendário de onde veio. O preço que só existe na descrição fica nela; o
 * local lido do 📍 também (a linha continua na descrição).
 */
export function draftFromEvent(event: DanceEvent): EventDraft {
  const description = htmlToText(event.description)
  const name = event.title
  const tag = event.rawTag.trim()
  const inName = nameTags(name).some((other) => sameTag(other, tag))
  const priceInDescription = !!event.price && priceFromDescription(event.description) === event.price
  return {
    status: event.status ?? '',
    tags: tag && !inName ? [tag] : [],
    name,
    price: event.price && !priceInDescription ? event.price : '',
    date: lisbonDate(event.start),
    startTime: LISBON_TIME.format(event.start),
    endTime: LISBON_TIME.format(event.end),
    allDay: event.allDay,
    location: event.venue && !event.venue.fromDescription ? event.venue.location : '',
    description,
    calendar: event.source,
  }
}
