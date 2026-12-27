import type { ComponentType } from 'react'
import { useI18n } from '../i18n/useI18n'
import { BottomNavigation } from '../puniui/components/ui/bottom-navigation'
import { cn } from '../puniui/lib/utils'
import { renderNavLink, useMenuItems } from './navLinks'
import type { NavItem } from './navItems'

/** Lab: o ícone numa pílula tracejada (cheia quando ativo), para se ver que é uma área interna. */
const labIcons = new Map<string, ComponentType<{ className?: string }>>()
function labIcon(Icon: NavItem['icon'], active: boolean) {
  const key = `${Icon.displayName}-${active}`
  const cached = labIcons.get(key)
  if (cached) return cached
  const LabIcon = ({ className }: { className?: string }) => (
    <span
      className={cn(
        'flex h-8 w-12 items-center justify-center rounded-full border-2 border-dashed border-amber-400/70',
        active && 'bg-amber-400/25',
      )}
    >
      <Icon className={className} aria-hidden="true" />
    </span>
  )
  labIcons.set(key, LabIcon)
  return LabIcon
}

/**
 * Barra inferior até 1279px (a BottomNavigation da PuniUI). A partir de `xl`, a navegação fica na Sidebar. O mapa
 * (`data-mobile-only`) some a partir de `md`, onde já está na agenda.
 */
export default function BottomNav() {
  const { t } = useI18n()
  const items = useMenuItems(() => 'text-amber-800 hover:text-amber-800 dark:text-amber-300 dark:hover:text-amber-300', labIcon)
  return (
    <BottomNavigation
      label={t.nav.main}
      items={items}
      renderLink={renderNavLink}
      className="xl:hidden md:[&_li:has(>[data-mobile-only])]:hidden"
    />
  )
}
