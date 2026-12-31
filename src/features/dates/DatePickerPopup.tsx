import { type RefObject, useEffect } from 'react'
import { BottomSheet } from '../../puniui/components/ui/bottom-sheet'
import { useMediaQuery, XL_QUERY } from '../../puniui/hooks/use-media-query'
import { useI18n } from '../../i18n/useI18n'
import { agendaToday, type IsoDate } from '../../lib/dates'
import { CalendarPicker } from './CalendarPicker'

type Props = {
  open: boolean
  value: IsoDate
  onSelect: (day: IsoDate) => void
  onClose: () => void
  /** Elemento com o botão que abriu e o popover (posicionado: `relative`). Clique fora dele fecha. */
  containerRef: RefObject<HTMLElement | null>
  /** Classes a mais no popover (ex.: largura, quando quem abre é estreito, como os campos do período). */
  popoverClassName?: string
}

/**
 * Calendário para escolher um dia: popover logo abaixo do botão a partir de `xl` (Esc ou clique fora
 * fecham) e, abaixo disso, folha que sobe de baixo. Usado pela faixa de dias e por "Outra data".
 */
export function DatePickerPopup({ open, value, onSelect, onClose, containerRef, popoverClassName = '' }: Props) {
  const { t } = useI18n()
  const isXl = useMediaQuery(XL_QUERY)

  useEffect(() => {
    if (!open || !isXl) return
    const onPointer = (event: PointerEvent) => {
      if (!containerRef.current?.contains(event.target as Node)) onClose()
    }
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose()
    }
    document.addEventListener('pointerdown', onPointer)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('pointerdown', onPointer)
      document.removeEventListener('keydown', onKey)
    }
  }, [open, isXl, containerRef, onClose])

  const pick = (day: IsoDate) => {
    onClose()
    onSelect(day)
  }
  const picker = <CalendarPicker value={value} today={agendaToday()} onSelect={pick} />

  if (isXl) {
    if (!open) return null
    return (
      <div
        role="dialog"
        aria-label={t.dates.pickDate}
        className={`absolute top-full left-0 z-20 mt-2 rounded-2xl border-2 border-b-4 border-border bg-card p-3 shadow-md ${popoverClassName}`}
      >
        {picker}
      </div>
    )
  }
  return (
    <BottomSheet open={open} label={t.dates.pickDate} onClose={onClose}>
      <div className="flex justify-center pt-2">{picker}</div>
    </BottomSheet>
  )
}
