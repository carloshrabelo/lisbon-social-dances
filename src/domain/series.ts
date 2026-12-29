import recurringEvents from '../content/recurring-events.json'
import { agendaToday, type IsoDate, lisbonDate } from '../lib/dates'
import type { DanceEvent } from './event'
import { slugDate, slugify } from './slug'

// Link fixo dos eventos que se repetem: /event/forro-da-liberdade/ é sempre a próxima edição. A do dia vale até as
// 05:00 da manhã seguinte (agendaToday, o mesmo corte da agenda); depois, o link passa para a próxima, se já houver uma
// marcada; senão, continua na última. As edições
// seguintes continuam com o link do dia delas (/event/2027-01-10-forro-da-liberdade-…/).
//
// Vale para as séries do Google Agenda (recurringEventId) e para as do src/content/recurring-events.json. A chave é o
// título, não o id da série: quem mantém o calendário às vezes recria a série, e o link não pode mudar. Mudar o título
// muda o link.

/**
 * Um evento do recurring-events.json: os que se sabe que são recorrentes, mas que o calendário cria um de cada vez, sem
 * repetição no Google Agenda. O título do calendário só precisa começar com o nome, sem contar maiúsculas, acentos e
 * pontuação: "UDance Social Set • Carnaval Edition" é da série "UDance Social Set".
 */
export type KnownSeries = {
  /** Nome do evento; o link fixo sai dele (/event/udance-social-set/). */
  name: string
  /** Outras grafias do nome no calendário. */
  otherNames?: string[]
  /** O app mostra só o nome, sem os acréscimos do título: "DanSunday (c\\ Workshops)" → "DanSunday". */
  onlyName?: boolean
}

export const KNOWN_SERIES: readonly KnownSeries[] = recurringEvents

const KNOWN_PREFIXES = KNOWN_SERIES.flatMap((series) =>
  [series.name, ...(series.otherNames ?? [])].map((name) => ({ series, prefix: slugify(name) })),
)

function knownSeries(title: string): KnownSeries | undefined {
  const slug = slugify(title)
  return KNOWN_PREFIXES.find(({ prefix }) => slug === prefix || slug.startsWith(`${prefix}-`))?.series
}

/** O evento é recorrente porque está no recurring-events.json? */
export const isMarkedRecurring = (title: string) => knownSeries(title) !== undefined

/** Título que o app mostra: só o nome nas séries conhecidas com `onlyName`; senão, o próprio título. */
export function displayTitle(title: string): string {
  const known = knownSeries(title)
  return known?.onlyName ? known.name : title
}

/** Títulos que não identificam um evento ("Sem título"). */
const GENERIC = new Set(['', 'sem-titulo', 'evento'])

/** O título (já como slug) não identifica um evento? */
export const isGenericTitle = (slug: string) => GENERIC.has(slug)

/** Slug fixo de um evento de uma série; undefined se não é de série ou se o título não serve de link. */
export function seriesSlug(title: string, recurringEventId: string | undefined): string | undefined {
  const known = knownSeries(title)
  if (!recurringEventId && !known) return undefined
  const slug = slugify(known?.name ?? title)
  // Um título que começa com uma data se confundiria com o link de um dia.
  return isGenericTitle(slug) || slugDate(slug) ? undefined : slug
}

/** Ainda é a edição de hoje ou uma futura? */
const isCurrent = (event: DanceEvent, today: IsoDate) => lisbonDate(event.start) >= today

/** A próxima edição de uma série numa lista ordenada pelo início. */
export const nextOccurrence = (events: readonly DanceEvent[], series: string, today: IsoDate = agendaToday()) =>
  events.find((event) => event.series === series && isCurrent(event, today))

/**
 * A edição que o link fixo mostra: a próxima ou, sem nenhuma marcada, a última que houve. A lista tem de estar ordenada
 * pelo início.
 */
export const currentEdition = (events: readonly DanceEvent[], series: string, today: IsoDate = agendaToday()) =>
  nextOccurrence(events, series, today) ?? events.findLast((event) => event.series === series)

/**
 * Marca a próxima edição de cada série com o link fixo (`pageSlug`). A lista tem de estar em ordem e começar em hoje
 * ou antes: só assim a primeira edição dela é mesmo a próxima.
 */
export function withPageSlugs(events: readonly DanceEvent[], today: IsoDate = agendaToday()): DanceEvent[] {
  const seen = new Set<string>()
  return events.map((event) => {
    if (!event.series || seen.has(event.series) || !isCurrent(event, today)) return event
    seen.add(event.series)
    return { ...event, pageSlug: event.series }
  })
}

/** Slug do link de um evento: o fixo na próxima edição de uma série, o do dia nos outros. */
export const pageSlugOf = (event: DanceEvent) => event.pageSlug ?? event.slug

/**
 * Slug da URL canônica. As edições futuras de uma série são quase iguais: todas apontam para o link fixo, que junta o
 * que o buscador sabe delas. As que já passaram ficam com o próprio link (a série pode ter acabado).
 */
export const canonicalSlugOf = (event: DanceEvent, today: IsoDate = agendaToday()) =>
  event.series && isCurrent(event, today) ? event.series : event.slug
