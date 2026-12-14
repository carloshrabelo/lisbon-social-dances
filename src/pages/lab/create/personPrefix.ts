import type { Role } from '../../../domain/promoters'

/**
 * Palavra antes da pessoa que o app usa para saber o papel dela (src/domain/promoters.ts, roleOf e namedPeople):
 * "DJ @x" é DJ; "Professor @x" e "Aula com @x", professor; "Mais info: @x" no começo da linha, promotor.
 */
export type PersonPrefix = { id: string; label: string; text: string; role?: Role; lineStart?: boolean }

export const PERSON_PREFIXES: readonly PersonPrefix[] = [
  { id: 'none', label: 'Sem prefixo', text: '' },
  { id: 'dj', label: 'DJ', text: 'DJ ', role: 'dj' },
  { id: 'teacher', label: 'Professor', text: 'Professor ', role: 'teacher' },
  { id: 'class', label: 'Aula com', text: 'Aula com ', role: 'teacher' },
  { id: 'promoter', label: 'Mais info:', text: 'Mais info: ', role: 'promoter', lineStart: true },
]

/** O prefixo que combina com o papel da pessoa no diretório (sem papel conhecido: nenhum). */
export const prefixForRole = (role: Role | undefined): PersonPrefix =>
  PERSON_PREFIXES.find((prefix) => prefix.role === role) ?? PERSON_PREFIXES[0]

/**
 * Texto de um chip de pessoa citada pelo nome em partes: o que vem antes do prefixo, o prefixo e o nome
 * ("Ray DJ Music" → "Ray ", DJ, "Music"; "Tanya" → "", nenhum, "Tanya").
 */
export function splitNamed(text: string): { lead: string; prefix: PersonPrefix; name: string } {
  for (const prefix of PERSON_PREFIXES) {
    if (!prefix.text || prefix.lineStart) continue
    const word = prefix.text.trim().replace(/\s+/g, '\\s+')
    const match = text.match(new RegExp(`^(.*?)(?<![\\p{L}])${word}\\s+(.+)$`, 'iu'))
    if (match) return { lead: match[1], prefix, name: match[2] }
  }
  return { lead: '', prefix: PERSON_PREFIXES[0], name: text }
}

/** Prefixo no fim do texto que vem logo antes de um @ ("Som com DJ " → DJ, 3 letras), e quantas letras ele ocupa. */
export function prefixAtEnd(text: string): { prefix: PersonPrefix; length: number } {
  for (const prefix of PERSON_PREFIXES) {
    if (!prefix.text) continue
    const word = prefix.text.trim().replace(/\s+/g, '\\s+')
    const match = text.match(new RegExp(`(?<![\\p{L}])${word}\\s*$`, 'iu'))
    if (match) return { prefix, length: match[0].length }
  }
  return { prefix: PERSON_PREFIXES[0], length: 0 }
}
