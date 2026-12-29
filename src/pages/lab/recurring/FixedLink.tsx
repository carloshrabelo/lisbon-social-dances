import { RecurringList } from './RecurringList'
import { useRecurring } from './recurringContext'

/** Aba "Com link fixo" (/lab/recurring). */
export default function FixedLink() {
  const { rows, onOpen } = useRecurring()
  return (
    <RecurringList
      title="Com link fixo"
      description="Têm repetição no Google Agenda ou são séries conhecidas, como o DanSunday. O link mostra sempre a próxima edição e muda às 05:00 do dia seguinte."
      rows={rows?.series}
      onOpen={onOpen}
    />
  )
}
