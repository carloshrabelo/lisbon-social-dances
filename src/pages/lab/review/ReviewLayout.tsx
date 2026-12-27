import { NavLink, Outlet } from 'react-router'
import { CALENDAR_SOURCES, CALENDARS } from '../../../domain/calendarSources'
import { useCalendarPreference } from '../components/useCalendarPreference'
import { BackToLab } from '../components/BackToLab'
import { CalendarBar } from '../components/CalendarBar'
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
      {/* Barra do Lab: o "voltar" e as abas (linha embaixo, a ativa sublinhada), colada no cabeçalho desde o começo
          (as margens negativas desfazem o recuo do <main>) e presa nele enquanto a lista rola. */}
      <nav
        aria-label="Revisão"
        className="sticky top-[calc(3.5rem+env(safe-area-inset-top))] z-[5] -mx-4 -mt-4 flex items-center gap-1 overflow-x-auto border-b-2 border-border bg-background px-4 md:-mx-6 md:px-6 xl:-mx-8 xl:-mt-6 xl:px-8"
      >
        <span className="mr-2 shrink-0">
          <BackToLab inline />
        </span>
        {TABS.map((tab) => (
          <NavLink
            key={tab.path}
            to={tab.path}
            end
            className={({ isActive }) =>
              `-mb-0.5 inline-flex h-11 items-center border-b-4 px-4 text-sm font-bold whitespace-nowrap transition focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary ${
                isActive
                  ? 'border-primary text-primary-ink'
                  : 'border-transparent text-muted-foreground hover:border-border hover:text-foreground'
              }`
            }
          >
            {tab.label}
          </NavLink>
        ))}
      </nav>
      <Outlet context={context} />
      {/* Calendários: valem para todas as abas; num segundo rodapé, preso embaixo da tela enquanto a lista rola. */}
      <CalendarBar count={sources.length}>
        <ToggleGroup
          label="Calendários"
          hideLabel
          framed={false}
          options={CALENDAR_SOURCES.map((source) => ({ value: source, label: CALENDARS[source].label }))}
          selected={sources}
          onChange={setSources}
        />
      </CalendarBar>
    </div>
  )
}
