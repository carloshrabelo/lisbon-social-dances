import promoters from '../../../content/promoters.json'
import {
  isNamedKey,
  type PromoterDirectory,
  type PromoterEntry,
  similarHandles,
  SOCIAL_KINDS,
  type SocialKind,
} from '../../../domain/promoterDirectory'

/** Pessoas do src/content/promoters.json, na ordem do arquivo. Usado pela página Pessoas e pelas contagens do /lab. */
export const DIRECTORY = Object.entries(promoters as unknown as PromoterDirectory)

/** Pares de @ parecidos o bastante para serem a mesma pessoa. */
export const DUPLICATES = similarHandles(DIRECTORY.map(([handle]) => handle))

/** Tem alguma rede: um @ (o Instagram) ou outra rede gravada. Quem é citado só pelo nome costuma não ter. */
export const hasNetwork = (handle: string, entry: PromoterEntry) => !isNamedKey(handle) || Object.values(entry.socials).some(Boolean)

/** Uma rede, ou "Vazio": quem não tem nenhuma rede gravada. */
export type NetworkOption = SocialKind | 'none'

const NETWORKS = (entry: PromoterEntry) => SOCIAL_KINDS.filter((kind) => entry.socials[kind])

/** Quantas pessoas têm cada rede, e quantas não têm nenhuma (todas as pessoas, sem os outros filtros). */
export const COUNTS = new Map<NetworkOption, number>()
for (const [, entry] of DIRECTORY) {
  const kinds = NETWORKS(entry)
  for (const kind of kinds.length > 0 ? kinds : (['none'] as const)) COUNTS.set(kind, (COUNTS.get(kind) ?? 0) + 1)
}
export const OPTIONS: NetworkOption[] = [...SOCIAL_KINDS, 'none']

/**
 * Filtro por redes, somando: aparece quem tem qualquer uma das redes marcadas; "Vazio" inclui quem não tem nenhuma.
 * Nada marcado: todo mundo.
 */
export function matchesNetworks(entry: PromoterEntry, selected: readonly NetworkOption[]): boolean {
  if (selected.length === 0) return true
  const kinds = NETWORKS(entry)
  return kinds.length === 0 ? selected.includes('none') : kinds.some((kind) => selected.includes(kind))
}
