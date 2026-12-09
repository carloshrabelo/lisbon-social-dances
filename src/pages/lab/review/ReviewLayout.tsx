import { NavLink, Outlet } from 'react-router'
import { BackToLab } from '../components/BackToLab'
import { LAB_TOOLS } from '../registry'

const TABS = LAB_TOOLS.find((tool) => tool.path === '/review')?.tabs ?? []

/**
 * Revisão dos eventos (/review, parte do laboratório): o que corrigir no calendário, em abas (registry.ts). Cada aba tem
 * o próprio período e a própria lista; o endereço guarda a aba aberta.
 */
export default function ReviewLayout() {
  return (
    <div className="mx-auto max-w-7xl space-y-4">
      <BackToLab />
      <nav aria-label="Revisão" className="flex gap-1 overflow-x-auto rounded-2xl border-2 border-b-4 border-border bg-surface p-1">
        {TABS.map((tab) => (
          <NavLink
            key={tab.path}
            to={tab.path}
            end
            className={({ isActive }) =>
              `inline-flex h-10 min-w-24 flex-1 items-center justify-center rounded-xl px-3 text-sm font-bold whitespace-nowrap transition focus-visible:outline-2 focus-visible:outline-brand ${
                isActive ? 'bg-brand text-brand-fg' : 'text-fg-muted hover:bg-surface-muted hover:text-fg'
              }`
            }
          >
            {tab.label}
          </NavLink>
        ))}
      </nav>
      <Outlet />
    </div>
  )
}
