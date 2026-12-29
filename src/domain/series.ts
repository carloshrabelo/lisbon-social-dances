import { agendaToday, type IsoDate, lisbonDate } from '../lib/dates'
import type { DanceEvent } from './event'
import { slugDate, slugify } from './slug'

// Link fixo dos eventos que se repetem: /event/forro-da-liberdade/ é sempre a próxima edição. A do dia vale até as
// 05:00 da manhã seguinte (agendaToday, o mesmo corte da agenda); depois, o link passa para a próxima. As edições
// seguintes continuam com o link do dia delas (/event/2027-01-10-forro-da-liberdade-…/).
//
// Vale para as séries do Google Agenda (recurringEventId) e para as de KNOWN_SERIES. A chave é o título, não o id da série: quem mantém o
// calendário às vezes recria a série, e o link não pode mudar. Mudar o título muda o link.

type KnownSeries = { name: string; title: RegExp; /** Mostra só o nome, sem os acréscimos do título. */ short?: true }

/**
 * Séries que o calendário cria um evento de cada vez: têm link fixo mesmo sem repetição no Google Agenda, também nas
 * edições com acréscimos no título ("UDance Social Set • Carnaval Edition"). Com `short`, o app mostra só o nome
 * ("DanSunday (c\\ Workshops)" e "Dansunday Social" → "DanSunday").
 */
export const KNOWN_SERIES: readonly KnownSeries[] = [
  { name: 'DanSunday', title: /^dan\s?sunday\b/i, short: true },
  { name: 'UDance Social Set', title: /^u\s?dance social set\b/i },
]

const knownSeries = (title: string) => KNOWN_SERIES.find((series) => series.title.test(title))

/** Título que o app mostra: só o nome nas séries conhecidas com `short`; senão, o próprio título. */
export function displayTitle(title: string): string {
  const known = knownSeries(title)
  return known?.short ? known.name : title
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
