import { levenshtein } from '../lib/text'
import { type EventListFile, mergeEventLists, mergeSources } from './eventLists'
import type { CalendarSource } from './calendarSources'
import type { DanceEvent } from './event'
import { visibleGenres } from './genres'
import { extractPromoters, type Role, ROLES } from './promoters'

// Diretório de perfis (src/content/promoters.json), montado a partir dos eventos por
// scripts/promoters-update.mjs, como o venues.json. Uma entrada por perfil do Instagram, com o papel
// (promotor, DJ, professor, local, outro), redes sociais, locais, estilos e os eventos ([id, nome]).
// Edição à mão: `name`, `role`, `otherRoles` (outros papéis), redes e `aliases` (grafias erradas do mesmo perfil, que passam a
// contar como ele) ficam como estão; o script só acrescenta. Estilos corrigidos à mão: `genresFixed`.
// Quem é citado só pelo nome (DJs, professores, sem @) entra com a chave `name:<nome>` (ver `namedKey`).

export const SOCIAL_KINDS = ['instagram', 'facebook', 'tiktok', 'youtube', 'linktree', 'whatsapp', 'website'] as const
export type SocialKind = (typeof SOCIAL_KINDS)[number]

export type PromoterEntry = {
  /** Nome para exibição, preenchido à mão (o script não mexe). */
  name?: string
  /** Nome artístico como DJ, quando é outro ("Ornelas" para Ricardo Ornelas), à mão: usado quando citado como DJ. */
  djName?: string
  /**
   * Foto do perfil, preenchida à mão: caminho em public/ ("promoters/perfil.jpg") ou URL. Sem foto,
   * as telas mostram as iniciais. O `promoters:update` não mexe.
   */
  photo?: string
  /** Papel deduzido na primeira vez (ver `roleOf`); corrigível à mão, o script não muda depois. */
  role: Role
  /** Outros papéis da pessoa (DJ e também professor), preenchidos à mão: ela aparece também nesses grupos. */
  otherRoles?: Role[]
  /** Grafias erradas deste perfil vistas no calendário ("dale.eventss"), preenchidas à mão. */
  aliases?: string[]
  socials: Partial<Record<SocialKind, string>>
  /**
   * Links que não são desta pessoa (o site da bilheteria que apareceu num evento dela), preenchidos à mão: o
   * domínio ("lebillet.eu") ou o começo do link ("https://facebook.com/outra.pagina"). O script não liga mais
   * nenhum deles (e tira o que já estava).
   */
  notLinks?: string[]
  /** Locais onde o promotor aparece, do mais frequente para o menos. */
  venues: string[]
  /** Estilos dos eventos dele, do mais frequente para o menos. */
  genres: string[]
  /** Estilos corrigidos à mão (ex.: só o que a pessoa faz, não tudo o que a festa tem): o script não acrescenta. */
  genresFixed?: true
  /** Último dia (Lisboa) em que apareceu num evento. */
  lastSeen: string
  /** Quantos eventos tem no arquivo dela (src/content/promoters/), gravado pelo promoters:update. */
  eventCount?: number
  /** Calendários em que apareceu (Pas de Deux, tango, tradicionais): para filtrar por quem corrige o evento. */
  sources?: CalendarSource[]
  /**
   * Todos os eventos em que apareceu, [id do calendário, nome], na ordem em que foram vistos. O script só
   * acrescenta: evento que saiu da janela de busca continua. Não fica no promoters.json (que vai na página
   * dos eventos): fica em src/content/promoters/<arquivo da pessoa> (ver `promoterFile`).
   */
  events?: [id: string, title: string][]
}

export type PromoterDirectory = Record<string, PromoterEntry>

/** Papel principal e os outros (otherRoles), sem repetir. */
export const rolesOf = (entry: PromoterEntry): Role[] => [...new Set([entry.role, ...(entry.otherRoles ?? [])])]

/** Peso de cada papel para exibir: professor primeiro, depois promotor, DJ, local e outro. */
const ROLE_WEIGHT: readonly Role[] = ['teacher', 'promoter', 'dj', 'venue', 'other']

/** Os papéis da pessoa do mais importante para o menos (ver ROLE_WEIGHT), para as etiquetas. */
export const rankedRoles = (entry: PromoterEntry): Role[] => rolesOf(entry).sort((a, b) => ROLE_WEIGHT.indexOf(a) - ROLE_WEIGHT.indexOf(b))

/**
 * Chave de quem é citado só pelo nome, sem @ ("DJ Duarte Ferreira" → "name:duarte ferreira"): não colide
 * com os perfis, e o `name` guarda a grafia.
 */
export const namedKey = (name: string) => `name:${name.toLowerCase()}`
export const isNamedKey = (key: string) => key.startsWith('name:')

/** Arquivo da pessoa: o que fica em src/content/promoters/<arquivo>. */
export type PromoterFileData = EventListFile

/**
 * Nome do arquivo da pessoa em src/content/promoters/ (os eventos dela, ver PromoterFileData): o @
 * ("ric.ornelas.json") ou, para quem só tem nome, "name-<nome>.json" ("name:duarte ferreira" →
 * "name-duarte-ferreira.json").
 */
export const promoterFile = (key: string) => `${key.replace(/^name:/, 'name-').replace(/[^\p{L}\p{N}._-]+/gu, '-')}.json`

// Plataformas (ingressos, mapas, formulários, encurtadores, transporte): o link não é o site do promotor.
const PLATFORM =
  /(^|\.)(google\.[a-z.]+|goo\.gl|forms\.gle|bit\.ly|tinyurl\.com|eventbrite\.[a-z.]+|fever(up)?\.[a-z.]+|shotgun\.live|ticketline\.pt|blueticket\.pt|thelastseat\.com|lebillet\.eu|tribeirl\.com|xceed\.me|stripe\.com|localhost|luma\.com|lu\.ma|meetu\.ps|meetup\.com|jotform\.com|carris\.pt|whatsapp\.com|fb\.me|youtu\.be|spotify\.com|apple\.com)$/

// Caminhos de redes sociais que não são de um perfil: posts, eventos, compartilhamentos.
const NOT_PROFILE_PATH = /^\/(?:events?|share|sharer|p|reel|reels|watch|shorts|groups|story|photo|posts?|hashtag)(?:\/|$)/i

/** Classifica um link como rede social de um perfil, ou undefined. */
export function socialOf(url: string): { kind: SocialKind; url: string } | undefined {
  let parsed: URL
  try {
    parsed = new URL(url)
  } catch {
    return undefined
  }
  const host = parsed.hostname.replace(/^(www|m|web|pt-pt|pt-br)\./, '').toLowerCase()
  const path = parsed.pathname.replace(/\/+$/, '')
  const clean = `https://${host}${path}`
  if (host === 'instagram.com') return undefined // vem do @perfil
  if (host === 'chat.whatsapp.com' || host === 'wa.me') return { kind: 'whatsapp', url: clean }
  const social = ['facebook.com', 'fb.com', 'tiktok.com', 'youtube.com', 'linktr.ee'].includes(host)
  if (social) {
    if (NOT_PROFILE_PATH.test(path) || path === '' || path.split('/').length > 2) {
      // youtube.com/channel/<id> e /c/<nome> têm duas partes.
      if (!(host === 'youtube.com' && /^\/(c|channel)\/[^/]+$/.test(path))) return undefined
    }
    if (host === 'facebook.com' || host === 'fb.com') return { kind: 'facebook', url: clean }
    if (host === 'tiktok.com') return path.startsWith('/@') ? { kind: 'tiktok', url: clean } : undefined
    if (host === 'youtube.com') return /^\/(@|c\/|channel\/)/.test(path) ? { kind: 'youtube', url: clean } : undefined
    return { kind: 'linktree', url: clean }
  }
  // Domínio próprio (fora das plataformas): o site do promotor, sem o caminho.
  if (PLATFORM.test(host) || /tickets?|cket/.test(host)) return undefined
  return { kind: 'website', url: `https://${host}` }
}

const byFrequency = (values: string[]) => {
  const counts = new Map<string, number>()
  for (const value of values) counts.set(value, (counts.get(value) ?? 0) + 1)
  return [...counts].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'pt')).map(([value]) => value)
}

/** Papel de um perfil pelas menções: promotor se alguma vez veio em "Mais info"; senão o mais comum. */
export function mainRole(counts: Map<Role, number>): Role {
  if (counts.get('promoter')) return 'promoter'
  // Empate: na ordem de ROLES (dj, professor, local, outro).
  return [...ROLES].sort((a, b) => (counts.get(b) ?? 0) - (counts.get(a) ?? 0))[0]
}

type Found = {
  name?: string
  roles: Map<Role, number>
  venues: string[]
  genres: string[]
  socials: PromoterEntry['socials']
  lastSeen: string
  events: Map<string, string>
  sources: Set<string>
}

/**
 * Perfis citados nos eventos. As outras redes só contam em eventos com um único promotor
 * (com vários, não dá para saber de quem é o link).
 */
export function collectPromoters(events: DanceEvent[], dayOf: (event: DanceEvent) => string): PromoterDirectory {
  const found = new Map<string, Found>()
  for (const event of events) {
    const { mentions, named } = extractPromoters(event.description)
    const promoters = mentions.filter((mention) => mention.role === 'promoter')
    for (const { handle, role } of mentions) {
      const entry: Found = found.get(handle) ?? {
        roles: new Map(),
        venues: [],
        genres: [],
        socials: { instagram: `https://www.instagram.com/${handle}/` },
        lastSeen: '',
        events: new Map(),
        sources: new Set(),
      }
      entry.events.set(event.id, event.title)
      entry.sources.add(event.source)
      entry.roles.set(role, (entry.roles.get(role) ?? 0) + 1)
      if (event.venue) entry.venues.push(event.venue.name)
      entry.genres.push(...visibleGenres(event.genres))
      const day = dayOf(event)
      if (day > entry.lastSeen) entry.lastSeen = day
      if (promoters.length === 1 && promoters[0].handle === handle) {
        for (const link of event.links) {
          const social = socialOf(link)
          if (social && !entry.socials[social.kind]) entry.socials[social.kind] = social.url
        }
      }
      found.set(handle, entry)
    }
    for (const { name, role } of named) {
      const key = namedKey(name)
      const entry: Found = found.get(key) ?? {
        name,
        roles: new Map(),
        venues: [],
        genres: [],
        socials: {},
        lastSeen: '',
        events: new Map(),
        sources: new Set(),
      }
      entry.events.set(event.id, event.title)
      entry.sources.add(event.source)
      entry.roles.set(role, (entry.roles.get(role) ?? 0) + 1)
      if (event.venue) entry.venues.push(event.venue.name)
      entry.genres.push(...visibleGenres(event.genres))
      const day = dayOf(event)
      if (day > entry.lastSeen) entry.lastSeen = day
      found.set(key, entry)
    }
  }
  return Object.fromEntries(
    [...found].map(([handle, entry]) => [
      handle,
      {
        ...(entry.name ? { name: entry.name } : {}),
        role: mainRole(entry.roles),
        socials: entry.socials,
        venues: byFrequency(entry.venues),
        genres: byFrequency(entry.genres),
        lastSeen: entry.lastSeen,
        sources: mergeSources([...entry.sources]),
        events: [...entry.events],
      },
    ]),
  )
}

const hostOf = (url: string) => {
  try {
    return new URL(url).hostname.replace(/^www\./, '').toLowerCase()
  } catch {
    return ''
  }
}

/**
 * Tira das redes o que não é da pessoa: os `notLinks` dela (domínio ou começo do link) e, no site, as
 * plataformas (bilheteria, pagamento) que entraram antes de estarem na lista.
 */
function cleanSocials(socials: PromoterEntry['socials'], notLinks: readonly string[] = []): PromoterEntry['socials'] {
  const blocked = (url: string) => {
    const host = hostOf(url)
    return notLinks.some((link) =>
      link.includes('/') ? url.toLowerCase().startsWith(link.toLowerCase()) : host === link.replace(/^www\./, '').toLowerCase(),
    )
  }
  return Object.fromEntries(
    Object.entries(socials).filter(([kind, url]) => url && !blocked(url) && !(kind === 'website' && PLATFORM.test(hostOf(url)))),
  )
}

/** Junta duas entradas do mesmo perfil; `base` (o arquivo) vence nos campos editáveis. */
function combine(base: PromoterEntry, extra: PromoterEntry): PromoterEntry {
  const aliases = [...new Set([...(base.aliases ?? []), ...(extra.aliases ?? [])])]
  return {
    ...(base.name ? { name: base.name } : extra.name ? { name: extra.name } : {}),
    ...(base.djName ? { djName: base.djName } : {}),
    ...(base.photo ? { photo: base.photo } : extra.photo ? { photo: extra.photo } : {}),
    role: base.role,
    ...(base.otherRoles ? { otherRoles: base.otherRoles } : {}),
    ...(aliases.length > 0 ? { aliases } : {}),
    socials: cleanSocials({ ...extra.socials, ...base.socials }, base.notLinks),
    ...(base.notLinks ? { notLinks: base.notLinks } : {}),
    venues: [...new Set([...base.venues, ...extra.venues])],
    genres: base.genresFixed ? base.genres : [...new Set([...base.genres, ...extra.genres])],
    ...(base.genresFixed ? { genresFixed: true as const } : {}),
    lastSeen: extra.lastSeen > base.lastSeen ? extra.lastSeen : base.lastSeen,
    ...(base.sources || extra.sources ? { sources: mergeSources(base.sources, extra.sources) } : {}),
    ...(base.events || extra.events ? { events: mergeEventLists(base.events ?? [], extra.events ?? []) } : {}),
  }
}

/**
 * Junta o que foi encontrado agora com o arquivo: não apaga ninguém; nome, foto, papel, redes e aliases já
 * gravados (inclusive à mão) ficam; locais e estilos novos entram depois dos já conhecidos (estilos não,
 * com `genresFixed`); lastSeen
 * avança. Um perfil listado em `aliases` de outro é incorporado a ele (e sai do arquivo).
 */
export function mergePromoters(existing: PromoterDirectory, found: PromoterDirectory): PromoterDirectory {
  const canonical = new Map<string, string>()
  for (const [handle, entry] of Object.entries(existing)) for (const alias of entry.aliases ?? []) canonical.set(alias, handle)
  const resolve = (handle: string) => canonical.get(handle) ?? handle

  const merged: PromoterDirectory = {}
  const add = (handle: string, entry: PromoterEntry) => {
    const key = resolve(handle)
    // A instagram da grafia errada não serve: fica a do perfil certo.
    const fixed = key === handle ? entry : { ...entry, socials: { ...entry.socials, instagram: `https://www.instagram.com/${key}/` } }
    merged[key] = merged[key] ? combine(merged[key], fixed) : { ...fixed, socials: cleanSocials(fixed.socials, fixed.notLinks) }
  }
  // Primeiro o arquivo (os perfis certos antes dos aliases), depois o que foi encontrado agora.
  const ordered = Object.entries(existing).sort(([a], [b]) => Number(canonical.has(a)) - Number(canonical.has(b)))
  for (const [handle, entry] of ordered) add(handle, entry)
  for (const [handle, entry] of Object.entries(found)) add(handle, entry)

  // Ordem estável no arquivo (diffs pequenos no git).
  return Object.fromEntries(Object.entries(merged).sort(([a], [b]) => a.localeCompare(b)))
}

/**
 * Perfis que parecem o mesmo escrito de outro jeito: iguais sem "." e "_" (tropicavana.bar /
 * tropicavana_bar) ou com até 2 letras de diferença em nomes longos (dale.events / dale.eventss).
 * Para revisar e, se for o caso, juntar com `aliases`.
 */
export function similarHandles(handles: string[]): [string, string][] {
  const plain = (handle: string) => handle.replace(/[._]/g, '')
  const pairs: [string, string][] = []
  const sorted = handles.filter((handle) => !isNamedKey(handle)).sort()
  for (let i = 0; i < sorted.length; i++) {
    for (let j = i + 1; j < sorted.length; j++) {
      const [a, b] = [sorted[i], sorted[j]]
      const same = plain(a) === plain(b)
      const close = Math.min(a.length, b.length) >= 8 && levenshtein(plain(a), plain(b)) <= 2
      if (same || close) pairs.push([a, b])
    }
  }
  return pairs
}

/**
 * Eventos em que a pessoa aparece: citada pelo @ ou por uma grafia dos `aliases` (inclusive o nome sem @,
 * "name:ornelas"), ou, para quem só tem nome, pelo nome. Na ordem da lista recebida.
 */
export function eventsOf(handle: string, entry: PromoterEntry, events: readonly DanceEvent[]): DanceEvent[] {
  const keys = new Set([handle, ...(entry.aliases ?? [])].map((key) => key.toLowerCase()))
  return events.filter((event) => {
    const { mentions, named } = extractPromoters(event.description)
    return mentions.some((mention) => keys.has(mention.handle)) || named.some((person) => keys.has(namedKey(person.name)))
  })
}

/** Perfil de um nome citado sem @: o Instagram e o nome completo do perfil (o `name`, se tiver). */
export type ProfileName = { url: string; name?: string; djName?: string }

/**
 * Nome → perfil de quem foi ligado a um perfil ("name:ray dj music" nos `aliases` de @raydjmusic), em ordem
 * alfabética. Gravado em src/content/promoter-names.json pelo promoters:update: a página do evento usa só
 * isto (o nome vira link com o nome completo), sem carregar o diretório inteiro.
 */
export function profileNames(directory: PromoterDirectory): Record<string, ProfileName> {
  // Quem também é só nome, sem Instagram, não tem link para onde levar ("name:x" não é um @).
  const linkable = Object.entries(directory).filter(([handle, entry]) => !isNamedKey(handle) || entry.socials.instagram)
  const pairs = linkable.flatMap(([handle, entry]) =>
    (entry.aliases ?? []).filter(isNamedKey).map(
      (alias) =>
        [
          alias.slice(5),
          {
            url: entry.socials.instagram ?? `https://www.instagram.com/${handle}/`,
            ...(entry.name ? { name: entry.name } : {}),
            ...(entry.djName ? { djName: entry.djName } : {}),
          },
        ] as const,
    ),
  )
  return Object.fromEntries(pairs.sort(([a], [b]) => a.localeCompare(b)))
}
