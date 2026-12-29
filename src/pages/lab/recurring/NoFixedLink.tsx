import { RecurringList } from './RecurringList'
import { useRecurring } from './recurringContext'

/** Aba "Sem link fixo" (/lab/recurring/no-link). */
export default function NoFixedLink() {
  const { rows, onOpen } = useRecurring()
  return (
    <RecurringList
      title="Repetidos sem link fixo"
      description="O mesmo título em dois dias ou mais, mas criados um a um. Para terem link fixo, precisam virar um evento repetido no Google Agenda."
      rows={rows?.manual}
      onOpen={onOpen}
    />
  )
}
