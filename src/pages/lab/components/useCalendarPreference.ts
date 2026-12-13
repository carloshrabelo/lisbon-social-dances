import { useState } from 'react'
import { CALENDAR_SOURCES, type CalendarSource } from '../../../domain/calendarSources'
import { readJson, writeJson } from '../../../lib/storage'

/** Chave no localStorage: uma só para as páginas do Lab (Pessoas, Locais, Revisão). */
const KEY = 'lab:calendars'

const isSources = (value: unknown): value is CalendarSource[] =>
  Array.isArray(value) && value.every((source) => (CALENDAR_SOURCES as readonly unknown[]).includes(source))

/**
 * Calendários marcados nos filtros do Lab, guardados no aparelho: a escolha numa página vale nas outras e
 * continua ao voltar. Sem nada salvo (ou salvo inválido), o padrão da página.
 */
export function useCalendarPreference(fallback: readonly CalendarSource[] = CALENDAR_SOURCES) {
  const [sources, setSources] = useState<readonly CalendarSource[]>(() => readJson(KEY, [...fallback], isSources))
  const update = (next: readonly CalendarSource[]) => {
    setSources(next)
    writeJson(KEY, next)
  }
  return [sources, update] as const
}
