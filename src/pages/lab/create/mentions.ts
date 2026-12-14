import promoters from '../../../content/promoters.json'
import { isNamedKey, type PromoterDirectory, rankedRoles } from '../../../domain/promoterDirectory'
import type { Role } from '../../../domain/promoters'
import type { SocialIconKind } from '../../../components/ui/socialIcons'
import { createSearch } from '../../../lib/search'
import { ROLE_GROUP_ORDER } from '../people/roleLabels'

// Autocomplete do @ na descrição: quem já apareceu nos eventos (src/content/promoters.json).

/** Rede do @ que ganha ícone: o Instagram, se a pessoa tem; senão o Facebook. */
type MentionSocial = SocialIconKind

/** Uma pessoa sugerida: o @, o nome (quando preenchido à mão), o papel, os estilos e a rede do ícone. */
export type Person = {
  handle: string
  name?: string
  role: Role
  genres: readonly string[]
  /** Locais onde a pessoa aparece (a busca acha "lumiar" → quem faz eventos na Academia do Lumiar). */
  venues?: readonly string[]
  social?: MentionSocial
  /** Nome de DJ, quando é outro ("Ornelas"): o texto com o prefixo DJ usa ele. */
  djName?: string
  /** Outras grafias (nome de DJ, aliases do diretório): a busca e o mapa pelo nome acham por elas. */
  aliases?: readonly string[]
  /** Citado só pelo nome, sem rede: `handle` é a chave "name:…" do diretório e `name` o nome. */
  named?: boolean
}

const DIRECTORY = promoters as PromoterDirectory

/** Todo mundo do diretório, com e sem rede (o mapa pelo nome; as listas mostram só quem tem @). */
const ALL_PEOPLE: readonly Person[] = Object.entries(DIRECTORY).map(([handle, entry]) => ({
  handle,
  name: isNamedKey(handle) ? (entry.name ?? handle.slice(5)) : entry.name,
  // Quem tem mais de um papel aparece pelo principal da regra (professor antes de DJ).
  role: rankedRoles(entry)[0],
  genres: entry.genres ?? [],
  venues: entry.venues ?? [],
  social: socialOf(handle),
  ...(entry.djName ? { djName: entry.djName } : {}),
  aliases: [entry.djName, ...(entry.aliases ?? []).map((alias) => alias.replace(/^name:/, ''))].filter((alias) => alias !== undefined),
  ...(isNamedKey(handle) ? { named: true } : {}),
}))

/** O @ sugere perfis; quem só tem nome ("name:…") não tem @. */
const PEOPLE: readonly Person[] = ALL_PEOPLE.filter((person) => !person.named)

/** Nome comparável: sem acento, minúsculo, sem o "DJ " da frente. */
const comparable = (text: string) =>
  text
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/^dj\s+/, '')
    .replace(/\s+/g, ' ')
    .trim()

// Nome, nome de DJ e aliases de cada pessoa → a pessoa. Quem tem rede ganha de quem só tem nome.
const BY_NAME = new Map<string, Person>()
for (const person of ALL_PEOPLE)
  for (const name of [person.name, ...(person.aliases ?? [])]) {
    if (!name) continue
    const key = comparable(name)
    const current = BY_NAME.get(key)
    if (key && (!current || (current.named && !person.named))) BY_NAME.set(key, person)
  }

/** Quem é a pessoa citada pelo nome ("DJ Di Love" → @diogopto pelos aliases); undefined fora do diretório. */
export const personByName = (text: string): Person | undefined => BY_NAME.get(comparable(text))

/** Papel do @ no diretório (promotor, DJ, professor…); undefined para quem não está nele. */
export const directoryRole = (handle: string): Role | undefined => {
  const entry = DIRECTORY[handle.toLowerCase()]
  return entry && rankedRoles(entry)[0]
}

/** Rede do ícone do @ (Instagram antes do Facebook); undefined para quem não está no diretório ou não tem nenhuma das duas. */
export function socialOf(handle: string): MentionSocial | undefined {
  const socials = DIRECTORY[handle.toLowerCase()]?.socials
  return socials?.instagram ? 'instagram' : socials?.facebook ? 'facebook' : undefined
}

/**
 * O @ sendo digitado logo antes do cursor: devolve o que já foi escrito depois dele ("" logo depois do
 * @). Mesmas regras do @perfil (sem e-mail: antes do @ não pode haver letra, número, "_", "." ou "/").
 */
export function mentionQuery(beforeCaret: string): string | undefined {
  return beforeCaret.match(/(?<![\p{L}\p{N}_.@/])@([a-z0-9_.]{0,30})$/iu)?.[1].toLowerCase()
}

// Uma busca (índice do MiniSearch) por lista de pessoas: a do diretório e as dos testes.
const searches = new WeakMap<readonly Person[], (query: string) => Person[]>()
const searchFor = (people: readonly Person[]) => {
  let search = searches.get(people)
  if (!search) {
    search = createSearch(people, {
      fields: {
        handle: (p) => (p.named ? undefined : p.handle),
        name: (p) => p.name,
        aliases: (p) => p.aliases,
        genres: (p) => p.genres,
        venues: (p) => p.venues,
      },
      boost: { handle: 3, name: 2, aliases: 2 },
      primary: (p) => (p.named ? (p.name ?? '') : p.handle),
    })
    searches.set(people, search)
  }
  return search
}

/**
 * Quem combina com `query` (src/lib/search): primeiro quem tem o @ começando com ele; depois pelo @, pelo
 * nome, pelos estilos e pelos locais, com palavras em qualquer ordem e erro de digitação; por último quem
 * só o contém no meio do @. Sem texto, todos em ordem alfabética. Agrupados por papel (ROLE_GROUP_ORDER).
 */
export function suggestPeople(query: string, people: readonly Person[] = PEOPLE): Person[] {
  // Todas (a lista rola), por grupo (promotores, professores, DJs…); dentro do grupo, na ordem da busca.
  const found = query ? searchFor(people)(query) : [...people].sort((a, b) => a.handle.localeCompare(b.handle))
  return found.toSorted((a, b) => ROLE_GROUP_ORDER.indexOf(a.role) - ROLE_GROUP_ORDER.indexOf(b.role))
}

/**
 * Texto da pessoa na descrição: "Nome (@perfil)", que o app mostra como um link só, com o ícone e o nome. Como DJ,
 * o nome de DJ, se houver. Sem nome no diretório, só o @; sem rede (citado só pelo nome), só o nome, sem @.
 * `written`: o nome como já estava escrito (o chip "DJ Ray" trocado pelo perfil continua "Ray").
 */
export function personText(person: Person, asDj = false, written?: string): string {
  const name = written || (asDj && person.djName) || person.name
  if (person.named) return name ?? person.handle.replace(/^name:/, '')
  return name ? `${name} (@${person.handle})` : `@${person.handle}`
}
