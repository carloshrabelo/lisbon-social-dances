import { type Icon, MapPinIcon, MegaphoneIcon, PersonSimpleTaiChiIcon, UserIcon, VinylRecordIcon } from '@phosphor-icons/react'
import type { Role } from '../../../domain/promoters'
import { ROLE_LABEL } from './roleLabels'

const ROLE_ICON: Record<Role, Icon> = {
  // Professor: alguém dançando (pose de passo).
  teacher: PersonSimpleTaiChiIcon,
  promoter: MegaphoneIcon,
  dj: VinylRecordIcon,
  venue: MapPinIcon,
  other: UserIcon,
}

/** Etiqueta pequena com o ícone e o nome do papel. */
export function RoleTag({ role }: { role: Role }) {
  const RoleIcon = ROLE_ICON[role]
  return (
    <span className="inline-flex items-center gap-1 rounded bg-surface-muted px-1.5 py-0.5 text-xs font-medium text-fg-muted">
      <RoleIcon className="size-3.5" weight="bold" aria-hidden="true" />
      {ROLE_LABEL[role]}
    </span>
  )
}
