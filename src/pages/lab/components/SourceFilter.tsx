import { CALENDAR_SOURCES, CALENDARS, type CalendarSource } from '../../../domain/calendarSources'
import { DrawerSection } from './SideDrawer'
import { ToggleGroup } from './ToggleGroup'

/** Nome curto de cada calendário nos filtros. */
const SHORT: Record<CalendarSource, string> = { pasdedeux: 'Pas de Deux', tangolx: 'Tango', tradicionais: 'Tradicionais' }

/**
 * Filtro pelo calendário em que a pessoa ou o local aparece, preso embaixo da tela enquanto a lista rola
 * (acima da barra de navegação até `xl`), como o da revisão. Cada calendário tem um responsável (o Pas de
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
    <ToggleGroup
      label="Calendários"
      look="buttons"
      className="sticky bottom-[calc(4.5rem+env(safe-area-inset-bottom))] z-10 shadow-lg xl:bottom-4 [&_button]:px-2 [&_button]:whitespace-nowrap sm:[&_button]:px-3"
      options={CALENDAR_SOURCES.map((source) => ({
        value: source,
        label: `${SHORT[source]} (${all.filter((sources) => sources?.includes(source)).length})`,
      }))}
      selected={selected}
      onChange={onChange}
    />
  )
}

/** No drawer: em que calendários aparece e quem cuida de cada um. */
export function SourcesSection({ sources }: { sources: readonly CalendarSource[] | undefined }) {
  return (
    <DrawerSection title="Calendários">
      {sources && sources.length > 0 ? (
        <ul className="space-y-0.5 text-sm">
          {sources.map((source) => (
            <li key={source}>
              {CALENDARS[source].label} <span className="text-fg-muted">· {CALENDARS[source].owner}</span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-sm text-fg-muted">—</p>
      )}
    </DrawerSection>
  )
}
