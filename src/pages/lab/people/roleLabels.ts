import { type Role, ROLES } from '../../../domain/promoters'

export const ROLE_LABEL: Record<Role, string> = {
  promoter: 'Promotor',
  dj: 'DJ',
  teacher: 'Professor',
  venue: 'Local',
  other: 'Outro',
}

/** Título de cada grupo de pessoas (página Envolvidos, lista do @ na descrição). */
export const ROLE_GROUP_TITLE: Record<Role, string> = {
  promoter: 'Promotores',
  teacher: 'Professores',
  dj: 'DJs',
  venue: 'Locais',
  other: 'Outros',
}

/** Ordem dos grupos; papéis novos em ROLES entram no fim. */
export const ROLE_GROUP_ORDER: readonly Role[] = [...(['promoter', 'teacher', 'dj', 'venue', 'other'] as Role[]), ...ROLES].filter(
  (role, index, all) => all.indexOf(role) === index,
)

export type RoleFilter = Role | 'all'
