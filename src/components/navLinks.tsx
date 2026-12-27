import type { ComponentType } from 'react'
import { Link, matchPath, useLocation } from 'react-router'
import { track } from '../analytics/track'
import { useI18n } from '../i18n/useI18n'
import { navViewTransition } from '../lib/embedded'
import type { NavItem as PuniNavItem, RenderNavLink } from '../puniui/components/ui/nav-link'
import { MOBILE_ONLY_PATHS, type NavItem, useNavItems } from './navItems'

/** Ícone decorativo (o nome vem do texto ao lado). */
const decorativeIcons = new Map<NavItem['icon'], ComponentType<{ className?: string }>>()
function decorative(Icon: NavItem['icon']) {
  let Decorative = decorativeIcons.get(Icon)
  if (!Decorative) {
    Decorative = ({ className }) => <Icon className={className} aria-hidden="true" />
    decorativeIcons.set(Icon, Decorative)
  }
  return Decorative
}

/**
 * Link dos menus da PuniUI (BottomNavigation e SideNav) com o Link do React Router: transição de página
 * (`viewTransition`) e rastreamento do clique. Os itens só do celular levam `data-mobile-only`.
 */
export const renderNavLink: RenderNavLink = ({ href, ...props }) => (
  <Link
    {...track('nav.link', href)}
    viewTransition={navViewTransition()}
    to={href}
    data-mobile-only={MOBILE_ONLY_PATHS.has(href) || undefined}
    {...props}
  />
)

/**
 * Itens do menu (navItems) no formato da PuniUI, com a página atual marcada. `internal` (Lab) muda as classes:
 * `bottom` ou `side`, conforme o menu.
 */
export function useMenuItems(
  internalClassName: (active: boolean) => string,
  internalIcon?: (Icon: NavItem['icon'], active: boolean) => PuniNavItem['icon'],
) {
  const { t } = useI18n()
  const { pathname } = useLocation()
  return useNavItems().map(({ to, label, icon, mobileOnly, internal }): PuniNavItem & { mobileOnly?: boolean } => {
    const active = !!matchPath({ path: to, end: to === '/' }, pathname) || (to !== '/' && pathname.startsWith(`${to}/`))
    return {
      href: to,
      label: label(t),
      icon: internal && internalIcon ? internalIcon(icon, active) : decorative(icon),
      active,
      className: internal ? internalClassName(active) : undefined,
      mobileOnly,
    }
  })
}
