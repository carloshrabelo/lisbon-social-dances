import { NavLink, Outlet } from 'react-router'
import { CALENDAR_SOURCES, CALENDARS } from '../../../domain/calendarSources'
import { useCalendarPreference } from '../components/useCalendarPreference'
import { BackToLab } from '../components/BackToLab'
import { ToggleGroup } from '../components/ToggleGroup'
import { LAB_TOOLS } from '../registry'
import { DEFAULT_REVIEW_SOURCES, type ReviewContext } from './reviewSources'

const TABS = LAB_TOOLS.find((tool) => tool.path === '/review')?.tabs ?? []

/**
 * Revisão dos eventos (/review, parte do laboratório): o que corrigir no calendário, em abas (registry.ts). Os
 * calendários ficam presos embaixo da tela e valem para todas as abas (continuam marcados ao trocar de aba); cada aba tem o
 * próprio período e a própria lista. O endereço guarda a aba aberta.
 */
export default function ReviewLayout() {
  const [sources, setSources] = useCalendarPreference(DEFAULT_REVIEW_SOURCES)
  const context: ReviewContext = { sources }

  return (
    <div className="mx-auto max-w-7xl space-y-4">
      <BackToLab />
      {/* Abas de verdade: linha embaixo, a ativa sublinhada (os calendários, acima, são botões que ligam e desligam). */}
      <nav aria-label="Revisão" className="flex gap-1 overflow-x-auto border-b-2 border-border">
        {TABS.map((tab) => (
          <NavLink
            key={tab.path}
            to={tab.path}
            end
            className={({ isActive }) =>
              `-mb-0.5 inline-flex h-11 items-center border-b-4 px-4 text-sm font-bold whitespace-nowrap transition focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-brand ${
                isActive ? 'border-brand text-brand' : 'border-transparent text-fg-muted hover:border-border hover:text-fg'
              }`
            }
          >
            {tab.label}
          </NavLink>
        ))}
      </nav>
      <Outlet context={context} />
      {/* Calendários: valem para todas as abas; presos embaixo da tela enquanto a lista rola (acima da barra
          de navegação até `xl`). */}
      <ToggleGroup
        label="Calendários"
        look="buttons"
        className="sticky bottom-[calc(4.5rem+env(safe-area-inset-bottom))] z-10 shadow-lg xl:bottom-4"
        options={CALENDAR_SOURCES.map((source) => ({ value: source, label: CALENDARS[source].label }))}
        selected={sources}
        onChange={setSources}
      />
    </div>
  )
}
