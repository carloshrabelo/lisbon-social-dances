// Lista os locais (campo `location`) dos próximos eventos que ainda não estão em
// src/content/venues.json. Esses eventos aparecem sem pino no mapa e sem distância. Lê o cache dos
// eventos (pnpm events:cache: os mesmos calendários do app, já com os adaptadores: o local do tango
// vem da descrição, "Where: …", e o das danças tradicionais leva a cidade).
//
// Também guarda os eventos de cada local já conhecido em src/content/venues/<arquivo>.json
// ({ "events": [[id, nome]] }, um por local, só acrescentando), como os promotores.
//
// Uso: pnpm venues:check [dias] [--fix] [--desde AAAA-MM-DD]   (padrão: 60 dias a partir de hoje)
//   --fix  busca as coordenadas dos locais que faltam (Nominatim e Photon, dados do OpenStreetMap)
//          e grava em src/content/venues.json. Roda todo dia na Action "Update venues".
//   --desde  busca também, direto na Google Calendar API e mês a mês, os eventos desde esse dia (histórico dos
//            locais), até --ate AAAA-MM-DD (padrão: onde o cache começa), só do --calendario pedido (padrão: todos).
// Saída: 2 quando faltam locais (sem --fix); 0 com --fix, mesmo que alguns não sejam encontrados.
// Cache com mais de 6 horas é gerado de novo (VITE_GOOGLE_API_KEY do ambiente ou do .env.local).
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { geocodeLocation } from '../src/features/location/geocoding.ts'
import { root, startApp } from './lib/app.ts'
import { fetchEvents, historyArgs, loadCachedEvents, uniqueEvents } from './lib/eventsCache.ts'
import type { DatesModule, ScriptEvent } from './lib/types.ts'

type Venues = Record<string, { name: string; lat: number; lng: number }>
type EventRef = [string, string]
type EventListsModule = {
  mergeEventLists: (base: readonly EventRef[], extra: readonly EventRef[]) => EventRef[]
  mergeSources: (...lists: (readonly string[] | undefined)[]) => string[]
  venueFile: (location: string) => string
}

const VENUES_FILE = join(root, 'src/content/venues.json')
const VENUES_FOLDER = join(root, 'src/content/venues')
const args = process.argv.slice(2)
const { since, until, sources } = historyArgs(args)
const fix = args.includes('--fix')
const days = Number(args.find((arg) => /^\d+$/.test(arg))) || 60

const locations = new Map<string, number>() // location → nº de eventos
// Eventos para as listas por local: o cache inteiro (de ontem em diante) e, com --desde, o histórico.
let listed: ScriptEvent[] = []
let lists: EventListsModule | undefined
const app = await startApp({ name: 'venues', realData: true })
try {
  const { addDays, todayIso } = await app.load<DatesModule>('/src/lib/dates.ts')
  lists = await app.load<EventListsModule>('/src/domain/eventLists.ts')
  const today = todayIso()
  const upcoming = await loadCachedEvents(app, today, addDays(today, days))
  for (const event of upcoming) {
    const location = event.venue?.location
    if (location) locations.set(location, (locations.get(location) ?? 0) + 1)
  }
  const from = addDays(today, -1)
  const recent = await loadCachedEvents(app, from, addDays(today, 90))
  const end = until ?? from
  const history = since && since < end ? await fetchEvents(app, since, end, sources) : []
  if (since) console.log(`Histórico: ${history.length} eventos de ${since} a ${end}${sources ? ` (${sources.join(', ')})` : ''}.`)
  listed = uniqueEvents(recent, history)
} catch (error) {
  console.error(`venues:check: ${error instanceof Error ? error.message : String(error)}`)
  process.exit(1)
} finally {
  await app.close()
}

const venues = JSON.parse(readFileSync(VENUES_FILE, 'utf8')) as Venues
const missing = [...locations].filter(([location]) => !venues[location]).sort((a, b) => b[1] - a[1])

console.log(`${locations.size} locais nos próximos ${days} dias; ${missing.length} sem coordenadas em src/content/venues.json.`)
for (const [location, count] of missing) console.log(`  (${count}×) ${location}`)

/** Eventos de cada local conhecido (venues.json), um arquivo por local; só reescreve o que mudou. */
function writeEventLists() {
  if (!lists) return
  const { mergeEventLists, mergeSources, venueFile } = lists
  const byLocation = new Map<string, EventRef[]>()
  const sourcesOf = new Map<string, string[]>()
  for (const event of listed) {
    const location = event.venue?.location
    if (!location || !venues[location]) continue
    byLocation.set(location, [...(byLocation.get(location) ?? []), [event.id, event.title]])
    sourcesOf.set(location, [...(sourcesOf.get(location) ?? []), event.source])
  }
  mkdirSync(VENUES_FOLDER, { recursive: true })
  let changed = 0
  for (const [location, found] of byLocation) {
    const path = join(VENUES_FOLDER, venueFile(location))
    const stored = existsSync(path) ? (JSON.parse(readFileSync(path, 'utf8')) as { sources?: string[]; events: EventRef[] }) : undefined
    const sources = mergeSources(stored?.sources, sourcesOf.get(location))
    const content = `${JSON.stringify({ sources, events: mergeEventLists(stored?.events ?? [], found) }, null, 2)}\n`
    if (!existsSync(path) || readFileSync(path, 'utf8') !== content) {
      writeFileSync(path, content)
      changed++
    }
  }
  console.log(`Eventos por local: ${byLocation.size} locais com eventos; ${changed} arquivos em src/content/venues/ atualizados.`)
}

if (!fix || missing.length === 0) {
  writeEventLists()
  process.exit(missing.length > 0 && !fix ? 2 : 0)
}

// --fix: para cada consulta, Nominatim e depois Photon (ver src/features/location/geocoding.ts).
console.log('\nGeocodificando…')
const notFound: string[] = []
for (const [location] of missing) {
  const hit = await geocodeLocation(location, {
    providers: ['nominatim', 'photon'],
    userAgent: 'lisbon-social-dance-venues/1.0',
  })
  const name = location.split(',')[0].trim()
  if (!hit) {
    notFound.push(location)
    console.log(`  ✗ ${location}`)
    continue
  }
  venues[location] = { name, lat: hit.lat, lng: hit.lng }
  console.log(`  ✓ [${hit.provider}] ${name} → ${hit.label}`)
}

const sorted = Object.fromEntries(Object.entries(venues).sort(([a], [b]) => a.localeCompare(b)))
writeFileSync(VENUES_FILE, `${JSON.stringify(sorted, null, 2)}\n`)
console.log(`\n${missing.length - notFound.length} adicionados em src/content/venues.json; ${notFound.length} não encontrados.`)
// Depois de geocodificar: os locais novos já entram nas listas.
writeEventLists()
// Com --fix, não encontrar alguns locais não é erro (a Action diária tenta de novo amanhã).
