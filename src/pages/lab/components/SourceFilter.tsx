import { CALENDAR_SOURCES, CALENDARS, type CalendarSource } from '../../../domain/calendarSources'
import { CalendarBar } from './CalendarBar'
import { DrawerSection } from './SideDrawer'
import { ToggleGroup } from '../../../puniui/components/ui/toggle-group'
import { TrackArea } from '../../../components/TrackArea'
import { textOf } from '../../../lib/trackLabels'

/** Nome curto de cada calendário nos filtros. */
const SHORT: Record<CalendarSource, string> = { pasdedeux: 'Pas de Deux', tangolx: 'Tango', tradicionais: 'Tradicionais' }

/**
 * Filtro pelo calendário em que a pessoa ou o local aparece, num segundo rodapé preso embaixo da tela enquanto a lista
 * rola (CalendarBar), como o da revisão. Cada calendário tem um responsável (o Pas de
 * Deux é do @ateterca), então mostra o que dá para corrigir com cada um. Com a contagem de cada.
 */
export function SourceFilter({
  all,
  selected,
  onChange,
}: {
  /** Os calendários de cada item da página (para as contagens). */
  all: readonly (readonly CalendarSource[] | undefined)[]
  selected: readonly CalendarSource[]
  onChange: (selected: CalendarSource[]) => void
}) {
  return (
    <CalendarBar count={selected.length}>
      <TrackArea id="lab.calendars" selector="button" value={sourceOfLabel}>
        <ToggleGroup
          label="Calendários"
          hideLabel
          framed={false}
          className="[&_button]:px-2 [&_button]:whitespace-nowrap sm:[&_button]:px-3"
          options={CALENDAR_SOURCES.map((source) => ({
            value: source,
            label: `${SHORT[source]} (${all.filter((sources) => sources?.includes(source)).length})`,
          }))}
          selected={selected}
          onChange={onChange}
        />
      </TrackArea>
    </CalendarBar>
  )
}

/** O calendário de um botão do filtro, pelo começo do rótulo ("Pas de Deux (12)"). */
const sourceOfLabel = (element: HTMLElement) => CALENDAR_SOURCES.find((source) => textOf(element).startsWith(SHORT[source]))

/** No drawer: em que calendários aparece e quem cuida de cada um. */
export function SourcesSection({ sources }: { sources: readonly CalendarSource[] | undefined }) {
  return (
    <DrawerSection title="Calendários">
      {sources && sources.length > 0 ? (
        <ul className="space-y-0.5 text-sm">
          {sources.map((source) => (
            <li key={source}>
              {CALENDARS[source].label} <span className="text-muted-foreground">· {CALENDARS[source].owner}</span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-sm text-muted-foreground">—</p>
      )}
    </DrawerSection>
  )
}
