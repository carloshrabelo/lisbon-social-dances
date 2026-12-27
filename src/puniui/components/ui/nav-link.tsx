import type { ComponentType, ReactNode } from 'react'

export type NavItem = {
  href: string
  label: string
  /** Icon component; it receives `className` and is decorative. */
  icon?: ComponentType<{ className?: string }>
  /** Current page. */
  active?: boolean
  /** Extra classes for this item (e.g. a distinct colour for an internal area). */
  className?: string
}

export type NavLinkRenderProps = {
  href: string
  className: string
  'aria-current': 'page' | undefined
  children: ReactNode
}

/**
 * How a navigation item renders its link. The default is a plain `<a>`; pass your router's link instead, e.g.
 * `renderLink={({ href, ...props }) => <Link to={href} {...props} />}`.
 */
export type RenderNavLink = (props: NavLinkRenderProps) => ReactNode

export const defaultRenderLink: RenderNavLink = (props) => <a {...props} />
