import type { Role } from '../../../domain/promoters'
import { ROLE_LABEL } from './roleLabels'

/** Etiqueta pequena com o papel. */
export function RoleTag({ role }: { role: Role }) {
  return <span className="rounded bg-surface-muted px-1.5 py-0.5 text-xs font-medium text-fg-muted">{ROLE_LABEL[role]}</span>
}
