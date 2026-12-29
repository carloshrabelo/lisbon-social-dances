// Cache dos eventos no disco (.cache/events.json): gerado por `pnpm events:cache` e lido pelos
// scripts (venues, promoters, prerender) no lugar da Google Calendar API. Formato e regras em
// src/api/eventsCache.ts.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import type { App } from './app.ts'
import { PUBLISHED_URL, root } from './app.ts'
import type { DatesModule, IsoDate, ScriptEvent } from './types.ts'

export const CACHE_PATH = join(root, '.cache', 'events.json')

/** Período do cache: de ontem (até as 05:00 a agenda ainda mostra a noite anterior) a 90 dias à frente. */
const DAYS_BEFORE = 1
const DAYS_AFTER = 90

/**
 * Eventos já passados (de um ano atrás ao começo do cache); não é publicado. Os dos últimos 30 dias têm página estática;
 * dos mais antigos sai a última edição das séries sem próxima marcada (`lastEditions` do cache).
 */
const PAST_PATH = join(root, '.cache', 'past-events.json')
const PAST_DAYS = 365
const PAST_PAGES_DAYS = 30

/** Cache mais velho que isso é gerado de novo antes de ser usado. */
const MAX_AGE_HOURS = 6

type GCalEvent = { source?: string }
type EventsCache = { generatedAt: string; from: IsoDate; to: IsoDate; items: GCalEvent[]; lastEditions?: GCalEvent[] }

type CacheModule = {
  CACHE_FILE_NAME: string
  cacheItem: (item: GCalEvent) => GCalEvent
  eventsFromCache: (cache: EventsCache, from: IsoDate, to: IsoDate) => ScriptEvent[]
  lastEditions: (items: GCalEvent[], today: IsoDate) => GCalEvent[]
  editionsFromCache: (cache: EventsCache) => ScriptEvent[]
  cacheAgeHours: (cache: EventsCache) => number
  isEventsCache: (value: unknown) => value is EventsCache
}
type CalendarModule = {
  fetchCalendarItems: (source: string, params: { timeMin: Date; timeMax: Date }) => Promise<GCalEvent[]>
}
type SourcesModule = { CALENDAR_SOURCES: readonly string[] }

export function readCache(path = CACHE_PATH): EventsCache | undefined {
  if (!existsSync(path)) return undefined
  try {
    const data: unknown = JSON.parse(readFileSync(path, 'utf8'))
    const cache = data as EventsCache
    return typeof cache.generatedAt === 'string' && Array.isArray(cache.items) ? cache : undefined
  } catch {
    return undefined
  }
}

function writeCache(cache: EventsCache, path = CACHE_PATH) {
  mkdirSync(dirname(path), { recursive: true })
  writeFileSync(path, `${JSON.stringify(cache)}\n`)
}

/**
 * Busca os três calendários na API e grava o cache. Se a API falhar, usa como base o cache publicado
 * no site (do último deploy) e, sem ele, o que já estava no disco. Lança só se não sobrar nenhum.
 */
export async function generateCache(app: App): Promise<{ cache: EventsCache; origin: 'api' | 'site' | 'disk' }> {
  const { addDays, agendaToday, lisbonMidnight, todayIso } = await app.load<DatesModule>('/src/lib/dates.ts')
  const { fetchCalendarItems } = await app.load<CalendarModule>('/src/api/googleCalendar.ts')
  const { CALENDAR_SOURCES } = await app.load<SourcesModule>('/src/domain/calendarSources.ts')
  const { CACHE_FILE_NAME, cacheItem, isEventsCache, lastEditions } = await app.load<CacheModule>('/src/api/eventsCache.ts')

  const today = todayIso()
  const from = addDays(today, -DAYS_BEFORE)
  const to = addDays(today, DAYS_AFTER)
  try {
    const params = { timeMin: lisbonMidnight(from), timeMax: lisbonMidnight(to) }
    // Todos ou nenhum: um calendário faltando apagaria os eventos dele de quem usa o cache.
    const perSource = await Promise.all(CALENDAR_SOURCES.map((source) => fetchCalendarItems(source, params)))
    const cache: EventsCache = { generatedAt: new Date().toISOString(), from, to, items: perSource.flat().map(cacheItem) }
    writeCache(cache)
    try {
      const pastFrom = addDays(today, -PAST_DAYS)
      const window = { timeMin: lisbonMidnight(pastFrom), timeMax: lisbonMidnight(from) }
      const past = (await Promise.all(CALENDAR_SOURCES.map((source) => fetchCalendarItems(source, window)))).flat().map(cacheItem)
      writeCache({ generatedAt: cache.generatedAt, from: pastFrom, to: from, items: past }, PAST_PATH)
      cache.lastEditions = lastEditions([...past, ...cache.items], agendaToday())
      writeCache(cache)
    } catch (error) {
      console.warn(`events:cache: eventos passados indisponíveis (${error instanceof Error ? error.message : String(error)}).`)
    }
    return { cache, origin: 'api' }
  } catch (error) {
    console.warn(`events:cache: Google Calendar API falhou (${error instanceof Error ? error.message : String(error)}).`)
  }

  try {
    const response = await fetch(`${PUBLISHED_URL}${CACHE_FILE_NAME}`)
    const data: unknown = response.ok ? await response.json() : undefined
    if (isEventsCache(data)) {
      writeCache(data)
      return { cache: data, origin: 'site' }
    }
  } catch {
    // sem rede ou sem cache publicado: tenta o do disco
  }
  const onDisk = readCache()
  if (onDisk) return { cache: onDisk, origin: 'disk' }
  throw new Error('sem a API, sem o cache publicado e sem cache no disco.')
}

/**
 * Eventos em [from, to) a partir do cache: usa o do disco se tiver menos de 6 horas; senão gera de
 * novo (API, ou o publicado no site como base).
 */
export async function loadCachedEvents(app: App, from: IsoDate, to: IsoDate): Promise<ScriptEvent[]> {
  const { eventsFromCache, cacheAgeHours } = await app.load<CacheModule>('/src/api/eventsCache.ts')
  let cache = readCache()
  if (!cache || cacheAgeHours(cache) > MAX_AGE_HOURS) {
    const generated = await generateCache(app)
    cache = generated.cache
    if (generated.origin !== 'api') console.warn(`Usando o cache de ${cache.generatedAt} (${generated.origin}).`)
  }
  return eventsFromCache(cache, from, to)
}

/** Eventos dos últimos 30 dias guardados por generateCache; vazio se não houver (a API falhou ou cache antigo). */
export async function loadPastEvents(app: App): Promise<ScriptEvent[]> {
  const { eventsFromCache } = await app.load<CacheModule>('/src/api/eventsCache.ts')
  const { addDays, todayIso } = await app.load<DatesModule>('/src/lib/dates.ts')
  const past = readCache(PAST_PATH)
  return past ? eventsFromCache(past, addDays(todayIso(), -PAST_PAGES_DAYS), past.to) : []
}

/** Última edição das séries sem próxima marcada (o link fixo delas continua nela). */
export async function loadLastEditions(app: App): Promise<ScriptEvent[]> {
  const { editionsFromCache } = await app.load<CacheModule>('/src/api/eventsCache.ts')
  const cache = readCache()
  return cache ? editionsFromCache({ ...cache, items: [] }) : []
}

/**
 * Eventos de [from, to) direto na Google Calendar API, um mês por consulta (do dia 1 ao dia 1 seguinte;
 * a primeira e a última janela cortadas em from e to), só dos calendários pedidos (todos, sem `sources`).
 * Mostra quantos achou em cada mês. Sem repetidos.
 */
export async function fetchEvents(app: App, from: IsoDate, to: IsoDate, sources?: readonly string[]): Promise<ScriptEvent[]> {
  const { lisbonMidnight } = await app.load<DatesModule>('/src/lib/dates.ts')
  const { fetchCalendarItems } = await app.load<CalendarModule>('/src/api/googleCalendar.ts')
  const { CALENDAR_SOURCES } = await app.load<SourcesModule>('/src/domain/calendarSources.ts')
  const { cacheItem, eventsFromCache } = await app.load<CacheModule>('/src/api/eventsCache.ts')
  const chosen = sources ?? CALENDAR_SOURCES
  const byId = new Map<string, ScriptEvent>()
  for (let start = from; start < to;) {
    const next = `${nextMonth(start.slice(0, 7))}-01`
    const end = next < to ? next : to
    const params = { timeMin: lisbonMidnight(start), timeMax: lisbonMidnight(end) }
    const perSource = await Promise.all(chosen.map((source) => fetchCalendarItems(source, params)))
    const cache = { generatedAt: new Date().toISOString(), from: start, to: end, items: perSource.flat().map(cacheItem) }
    const events = eventsFromCache(cache, start, end)
    for (const event of events) byId.set(event.id, event)
    console.log(`  ${start.slice(0, 7)}: ${events.length} eventos`)
    start = end
  }
  return [...byId.values()]
}

/** "2024-12" → "2025-01". */
const nextMonth = (month: string) => {
  const [year, number] = month.split('-').map(Number)
  return number === 12 ? `${year + 1}-01` : `${year}-${String(number + 1).padStart(2, '0')}`
}

/**
 * Opções de histórico dos scripts: --desde AAAA-MM-DD (começo), --ate AAAA-MM-DD (fim, exclusivo; pode ser
 * no futuro; padrão: onde o cache começa) e --calendario <fonte> (só esse calendário; repetível).
 */
export function historyArgs(args: readonly string[]): { since?: IsoDate; until?: IsoDate; sources?: string[] } {
  const value = (flag: string) => {
    const at = args.indexOf(flag)
    if (at < 0) return undefined
    const date = args[at + 1]
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date ?? '')) throw new Error(`${flag} AAAA-MM-DD`)
    return date
  }
  const sources = args.flatMap((arg, index) => (args[index - 1] === '--calendario' ? [arg] : []))
  return { since: value('--desde'), until: value('--ate'), ...(sources.length > 0 ? { sources } : {}) }
}

/** Junta listas de eventos sem repetir o id (a primeira vez vale). */
export function uniqueEvents(...lists: readonly ScriptEvent[][]): ScriptEvent[] {
  const byId = new Map<string, ScriptEvent>()
  for (const event of lists.flat()) if (!byId.has(event.id)) byId.set(event.id, event)
  return [...byId.values()]
}
