import { Outlet } from 'react-router'
import { CALENDAR_SOURCES, CALENDARS } from '../../../domain/calendarSources'
import { useCalendarPreference } from '../components/useCalendarPreference'
import { CalendarBar } from '../components/CalendarBar'
import { ToggleGroup } from '../../../puniui/components/ui/toggle-group'
import { DEFAULT_REVIEW_SOURCES, type ReviewContext } from './reviewSources'
import { TrackArea } from '../../../components/TrackArea'
import { byLabel } from '../../../lib/trackLabels'

/**
 * Revisão dos eventos (/review, parte do laboratório): o que corrigir no calendário, em abas (registry.ts). Os
 * calendários ficam presos embaixo da tela e valem para todas as abas (continuam marcados ao trocar de aba); cada aba tem o
 * próprio período e a própria lista. O endereço guarda a aba aberta; as abas ficam no Header (handle.tabs).
 */
const SOURCE_OPTIONS = CALENDAR_SOURCES.map((source) => ({ value: source, label: CALENDARS[source].label }))

export default function ReviewLayout() {
  const [sources, setSources] = useCalendarPreference(DEFAULT_REVIEW_SOURCES)
  const context: ReviewContext = { sources }

  return (
    <div className="mx-auto max-w-7xl space-y-4">
      <Outlet context={context} />
      {/* Calendários: valem para todas as abas; num segundo rodapé, preso embaixo da tela enquanto a lista rola. */}
      <CalendarBar count={sources.length}>
        <TrackArea id="lab.calendars" selector="button" value={byLabel(SOURCE_OPTIONS)}>
          <ToggleGroup label="Calendários" hideLabel framed={false} options={SOURCE_OPTIONS} selected={sources} onChange={setSources} />
        </TrackArea>
      </CalendarBar>
    </div>
  )
}
