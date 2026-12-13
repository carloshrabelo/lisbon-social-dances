import promoters from '../../../content/promoters.json'
import { isNamedKey, type PromoterDirectory } from '../../../domain/promoterDirectory'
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
}

const DIRECTORY = promoters as PromoterDirectory

const PEOPLE: readonly Person[] = Object.entries(DIRECTORY)
  // O @ sugere perfis; quem só tem nome ("name:…") não tem @.
  .filter(([handle]) => !isNamedKey(handle))
  .map(([handle, entry]) => ({
    handle,
    name: entry.name,
    role: entry.role,
    genres: entry.genres ?? [],
    venues: entry.venues ?? [],
    social: socialOf(handle),
  }))

/** Papel do @ no diretório (promotor, DJ, professor…); undefined para quem não está nele. */
export const directoryRole = (handle: string): Role | undefined => DIRECTORY[handle.toLowerCase()]?.role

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
      fields: { handle: (p) => p.handle, name: (p) => p.name, genres: (p) => p.genres, venues: (p) => p.venues },
      boost: { handle: 3, name: 2 },
      primary: (p) => p.handle,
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
