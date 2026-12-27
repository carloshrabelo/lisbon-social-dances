import { cn } from '../../lib/utils'
import { defaultRenderLink, type NavItem, type RenderNavLink } from './nav-link'

export type SideNavProps = {
  /** Accessible name of the navigation. */
  label: string
  items: readonly NavItem[]
  renderLink?: RenderNavLink
  className?: string
}

/** Vertical navigation for a sidebar: 48px items, the current page with a light primary frame. */
export function SideNav({ label, items, renderLink = defaultRenderLink, className }: SideNavProps) {
  return (
    <nav aria-label={label} className={className}>
      <ul className="m-0 list-none space-y-1 p-0">
        {items.map(({ href, label: itemLabel, icon: Icon, active, className: itemClassName }) => (
          <li key={href}>
            {renderLink({
              href,
              'aria-current': active ? 'page' : undefined,
              className: cn(
                'flex h-12 items-center gap-3 rounded-2xl border-2 px-3 text-sm font-bold tracking-wide uppercase no-underline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring',
                active
                  ? 'border-primary/50 bg-primary/10 text-primary-ink'
                  : 'border-transparent text-muted-foreground hover:bg-card hover:text-foreground',
                itemClassName,
              ),
              children: (
                <>
                  {Icon && <Icon className="size-6" />}
                  {itemLabel}
                </>
              ),
            })}
          </li>
        ))}
      </ul>
    </nav>
  )
}
