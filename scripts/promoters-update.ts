// Atualiza src/content/promoters.json com os perfis do Instagram citados nos eventos, como o
// venues:check faz com os locais. Para cada perfil: papel (promotor = linha "Mais info: @…"; DJ,
// professor, local ou outro pelo contexto), redes sociais, locais, estilos e o último dia em que
// apareceu (sem a lista de eventos). Não apaga ninguém, e o que já está no arquivo (inclusive editado
// à mão: name, role, redes, aliases) fica. Lista no fim os perfis com grafia parecida (erros de
// digitação) para juntar com "aliases". Roda todo dia na Action "Update promoters".
//
// Eventos de cada pessoa ([id, nome], todos os já vistos) ficam em src/content/promoters/<arquivo>.json, um
// por pessoa, e não no promoters.json (que vai na página dos eventos e ficaria pesado).
//
// Uso: pnpm promoters:update [dias à frente] [dias para trás] [--desde AAAA-MM-DD [--ate AAAA-MM-DD] [--calendario fonte]]
// (padrão: 90 e 1). --desde busca também, direto na Google Calendar API e mês a mês, os eventos desde esse dia
// até --ate (padrão: onde o cache começa), só do --calendario pedido (padrão: todos). Ver history:backfill.
// Lê o cache dos eventos (pnpm events:cache; nunca o mock). Cache com mais de 6 horas é gerado de novo
// (VITE_GOOGLE_API_KEY do ambiente ou do .env.local).
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { root, startApp } from './lib/app.ts'
import { fetchEvents, historyArgs, loadCachedEvents, uniqueEvents } from './lib/eventsCache.ts'
import type { DatesModule, ScriptEvent } from './lib/types.ts'

type Entry = { role: string; aliases?: string[]; events?: [string, string][] }
type Directory = Record<string, Entry>
type PromoterDirectoryModule = {
  collectPromoters: (events: ScriptEvent[], dayOf: (event: ScriptEvent) => string) => Directory
  mergePromoters: (existing: Directory, found: Directory) => Directory
  similarHandles: (handles: string[]) => [string, string][]
  promoterFile: (key: string) => string
  profileNames: (directory: Directory) => Record<string, string>
}

const FILE = join(root, 'src/content/promoters.json')
const FOLDER = join(root, 'src/content/promoters')
const NAMES_FILE = join(root, 'src/content/promoter-names.json')
const args = process.argv.slice(2)
const { since, until, sources } = historyArgs(args)
const [daysAfter = 90, daysBefore = 1] = args.filter((arg) => /^\d+$/.test(arg)).map(Number)

const app = await startApp({ name: 'promoters', realData: true })
try {
  const { addDays, lisbonDate, todayIso } = await app.load<DatesModule>('/src/lib/dates.ts')
  const { collectPromoters, mergePromoters, similarHandles, promoterFile, profileNames } =
    await app.load<PromoterDirectoryModule>('/src/domain/promoterDirectory.ts')

  const today = todayIso()
  const from = addDays(today, -daysBefore)
  const recent = await loadCachedEvents(app, from, addDays(today, daysAfter))
  // Histórico: da data pedida até --ate (ou onde o cache começa), sem repetir os do cache.
  const end = until ?? from
  const history = since && since < end ? await fetchEvents(app, since, end, sources) : []
  const events = uniqueEvents(recent, history)
  if (since) console.log(`Histórico: ${history.length} eventos de ${since} a ${end}${sources ? ` (${sources.join(', ')})` : ''}.`)
  const found = collectPromoters(events, (event) => lisbonDate(event.start))

  // O arquivo, com os eventos de cada pessoa lidos da pasta (o merge junta, inclusive os dos aliases).
  const existing = JSON.parse(readFileSync(FILE, 'utf8')) as Directory
  for (const [key, entry] of Object.entries(existing)) {
    const path = join(FOLDER, promoterFile(key))
    if (existsSync(path)) entry.events = (JSON.parse(readFileSync(path, 'utf8')) as { events: [string, string][] }).events
  }
  const merged = mergePromoters(existing, found)
  const aliases = new Set(Object.values(merged).flatMap((entry) => entry.aliases ?? []))
  const added = Object.keys(found).filter((handle) => !existing[handle] && !aliases.has(handle))

  // promoters.json sem os eventos, só o total (eventCount); os eventos, um arquivo por pessoa (só reescrito se
  // mudou). Arquivo de quem saiu (grafia errada juntada ao perfil certo) é apagado.
  mkdirSync(FOLDER, { recursive: true })
  const files = new Set<string>()
  const directory = Object.fromEntries(
    Object.entries(merged).map(([key, { events: personEvents, ...entry }]) => {
      if (personEvents && personEvents.length > 0) {
        const name = promoterFile(key)
        files.add(name)
        const path = join(FOLDER, name)
        const content = `${JSON.stringify({ events: personEvents }, null, 2)}\n`
        if (!existsSync(path) || readFileSync(path, 'utf8') !== content) writeFileSync(path, content)
      }
      return [key, { ...entry, eventCount: personEvents?.length ?? 0 }]
    }),
  )
  for (const name of readdirSync(FOLDER)) if (name.endsWith('.json') && !files.has(name)) rmSync(join(FOLDER, name))
  writeFileSync(FILE, `${JSON.stringify(directory, null, 2)}\n`)
  // Nome → Instagram, para a página do evento (sem o diretório inteiro).
  writeFileSync(NAMES_FILE, `${JSON.stringify(profileNames(directory), null, 2)}\n`)
  console.log(
    `${events.length} eventos (${daysBefore} dias atrás a ${daysAfter} à frente); ${Object.keys(found).length} perfis citados; ` +
      `${added.length} novos; ${Object.keys(merged).length} no arquivo.`,
  )
  for (const handle of added) console.log(`  + ${handle.startsWith('name:') ? handle.slice(5) : `@${handle}`} (${merged[handle].role})`)
  const roles = Object.groupBy(Object.values(merged), (entry) => entry.role)
  console.log(
    `Papéis: ${Object.entries(roles)
      .map(([role, list]) => `${role} ${list?.length ?? 0}`)
      .join(', ')}.`,
  )

  // Grafias parecidas: revisar e, se for o mesmo perfil, acrescentar em `aliases` do perfil certo.
  const suspects = similarHandles(Object.keys(merged))
  if (suspects.length > 0) {
    console.log(`\nPossíveis duplicados (${suspects.length}): se forem o mesmo perfil, use "aliases" no promoters.json.`)
    for (const [a, b] of suspects) console.log(`  @${a} × @${b}`)
  }
} catch (error) {
  console.error(`promoters:update: ${error instanceof Error ? error.message : String(error)}`)
  process.exitCode = 1
} finally {
  await app.close()
}
