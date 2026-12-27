import { Link } from 'react-router'
import { APP_FULL_NAME } from '../app'
import { Logo } from './Logo'
import { renderNavLink, useMenuItems } from './navLinks'
import { SideNav } from '../puniui/components/ui/side-nav'
import { focusRing } from '../puniui/components/ui/button'
import { cn } from '../puniui/lib/utils'
import { useI18n } from '../i18n/useI18n'
import { useLocalizedPath } from '../i18n/useLocalizedPath'
import { track } from '../analytics/track'
import { navViewTransition } from '../lib/embedded'

// Lab: âmbar com borda tracejada (como o que vem de flag), também quando não está ativo.
const labClassName = (active: boolean) =>
  cn(
    'border-dashed text-amber-800 hover:text-amber-800 dark:text-amber-300 dark:hover:text-amber-300',
    active ? 'border-amber-500 bg-amber-400/20' : 'border-amber-400/60 hover:bg-amber-400/10',
  )

/** Coluna lateral a partir de `xl` (1280px): logo, conteúdo da página (slot) e navegação (a SideNav da PuniUI). */
type SlotRef = (element: HTMLElement | null) => void

export default function Sidebar({ slotRef, bottomSlotRef }: { slotRef: SlotRef; bottomSlotRef: SlotRef }) {
  const { t } = useI18n()
  const items = useMenuItems(labClassName)
  const localized = useLocalizedPath()
  return (
    <aside
      aria-label={t.nav.sidebar}
      className="sticky top-0 hidden h-dvh w-72 shrink-0 flex-col gap-6 overflow-y-auto border-r border-border bg-muted px-4 pb-6 xl:flex"
    >
      {/* Só a logo: o nome do app já está no título do header, ao lado. Leva para a agenda. */}
      <div className="flex h-36 shrink-0 items-center px-2">
        <Link
          {...track('nav.link', '/')}
          viewTransition={navViewTransition()}
          to={localized('/')}
          aria-label={APP_FULL_NAME}
          title={APP_FULL_NAME}
          className={cn('mx-auto rounded-lg', focusRing)}
        >
          <Logo size={128} className="size-32" />
        </Link>
      </div>

      {/* Conteúdo da página atual (ex.: atalhos de dia e filtros na rota Dança). */}
      <div ref={slotRef} className="space-y-4 empty:hidden" />

      <SideNav label={t.nav.main} items={items.filter((item) => !item.mobileOnly)} renderLink={renderNavLink} />

      {/* Conteúdo da página no fim da coluna (ex.: distâncias na rota Dança). */}
      <div ref={bottomSlotRef} className="mt-auto space-y-4 empty:hidden" />
    </aside>
  )
}
