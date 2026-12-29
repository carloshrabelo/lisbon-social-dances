import { useOutletContext } from 'react-router'
import type { RecurringRow } from './recurringRows'

/** O que o RecurringLayout passa para as abas. */
export type RecurringContext = {
  /** undefined enquanto carrega (ou com erro, que o layout mostra). */
  rows?: { series: RecurringRow[]; manual: RecurringRow[] }
  onOpen: (id: string) => void
}

export const useRecurring = () => useOutletContext<RecurringContext>()
