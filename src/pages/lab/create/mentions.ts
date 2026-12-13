import promoters from '../../../content/promoters.json'
import type { PromoterDirectory } from '../../../domain/promoterDirectory'
import type { Role } from '../../../domain/promoters'

// Autocomplete do @ na descrição: quem já apareceu nos eventos (src/content/promoters.json).

/** Uma pessoa sugerida: o @, o nome (quando preenchido à mão), o papel e os estilos. */
export type Person = { handle: string; name?: string; role: Role; genres: readonly string[] }

const PEOPLE: readonly Person[] = Object.entries(promoters as PromoterDirectory).map(([handle, entry]) => ({
  handle,
  name: entry.name,
  role: entry.role,
  genres: entry.genres ?? [],
}))

/** Mais sugestões que isso não cabem na lista sem rolar. */
const LIMIT = 6

/**
 * O @ sendo digitado logo antes do cursor: devolve o que já foi escrito depois dele ("" logo depois do
 * @). Mesmas regras do @perfil (sem e-mail: antes do @ não pode haver letra, número, "_", "." ou "/").
 */
export function mentionQuery(beforeCaret: string): string | undefined {
  return beforeCaret.match(/(?<![\p{L}\p{N}_.@/])@([a-z0-9_.]{0,30})$/iu)?.[1].toLowerCase()
}

/**
 * Quem combina com `query` (no @ ou no nome): primeiro quem começa com ele, depois quem o contém; em
 * ordem alfabética.
 */
export function suggestPeople(query: string, people: readonly Person[] = PEOPLE): Person[] {
  const fields = (person: Person) => [person.handle, person.name?.toLowerCase() ?? '']
  const starts = people.filter((person) => fields(person).some((field) => field.startsWith(query)))
  const contains = people.filter((person) => !starts.includes(person) && fields(person).some((field) => field.includes(query)))
  const byHandle = (a: Person, b: Person) => a.handle.localeCompare(b.handle)
  return [...starts.sort(byHandle), ...contains.sort(byHandle)].slice(0, LIMIT)
}
