import { NavLink } from 'react-router'
import { useNavItems } from './navItems'
import { useI18n } from '../i18n/useI18n'
import { track } from '../analytics/track'
import { navViewTransition } from '../lib/embedded'

/** Barra inferior até 1279px. A partir de `xl`, a navegação fica na Sidebar. */
export default function BottomNav() {
  const { t } = useI18n()
  const navItems = useNavItems()
  return (
    <nav
      aria-label={t.nav.main}
      className="fixed inset-x-0 bottom-0 z-10 border-t border-border bg-card/95 pb-[env(safe-area-inset-bottom)] backdrop-blur xl:hidden"
    >
      <ul className="mx-auto flex h-16 max-w-3xl">
        {navItems.map(({ to, label, icon: Icon, mobileOnly, internal }) => (
          <li key={to} className={`flex-1 ${mobileOnly ? 'md:hidden' : ''}`}>
            <NavLink
              {...track('nav.link', to)}
              viewTransition={navViewTransition()}
              to={to}
              end={to === '/'}
              className={({ isActive }) =>
                `flex h-full flex-col items-center justify-center gap-0.5 text-xs font-bold focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary ${
                  internal
                    ? 'text-amber-800 dark:text-amber-300'
                    : isActive
                      ? 'text-primary-ink'
                      : 'text-muted-foreground hover:text-foreground'
                }`
              }
            >
              {({ isActive }) => (
                <>
                  {/* Ativo: só a cor (roxo), sem fundo nem borda. O Lab é sempre âmbar, com o ícone numa pílula
                      tracejada (cheia quando ativo), para se ver que é uma área interna. */}
                  <span
                    className={`flex h-8 w-12 items-center justify-center ${
                      internal ? `rounded-full border-2 border-dashed border-amber-400/70 ${isActive ? 'bg-amber-400/25' : ''}` : ''
                    }`}
                  >
                    <Icon className="size-6" aria-hidden="true" />
                  </span>
                  {label(t)}
                </>
              )}
            </NavLink>
          </li>
        ))}
      </ul>
    </nav>
  )
}
