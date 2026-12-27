import { CalendarBlankIcon } from '@phosphor-icons/react'
import { useCallback, useId, useRef, useState } from 'react'
import { useI18n } from '../../i18n/useI18n'
import type { IsoDate } from '../../lib/dates'
import { DatePickerPopup } from '../dates/DatePickerPopup'
import { formatShortDay } from '../events/format'
import type { useEventsInRange } from './useEventsInRange'

// Campos "De" e "Até" do período (Revisão e páginas de teste).

type Range = Pick<ReturnType<typeof useEventsInRange>, 'from' | 'setFrom' | 'to' | 'setTo'>

export function RangeFields({ from, setFrom, to, setTo }: Range) {
  return (
    <div className="flex flex-wrap items-end gap-3 text-sm">
      <DateField label="De" value={from} onChange={setFrom} />
      <DateField label="Até" value={to} onChange={setTo} />
    </div>
  )
}

/**
 * Data num botão com a cara de campo ("Qua, 16/12/2026"), que abre o calendário do app (o mesmo da faixa de dias:
 * popover a partir de `xl`, folha de baixo antes disso).
 */
function DateField({ label, value, onChange }: { label: string; value: IsoDate; onChange: (value: IsoDate) => void }) {
  const { locale } = useI18n()
  const [open, setOpen] = useState(false)
  const containerRef = useRef<HTMLDivElement>(null)
  const labelId = useId()
  const close = useCallback(() => setOpen(false), [])
  return (
    <div ref={containerRef} className="relative flex flex-col gap-1">
      <span id={labelId} className="text-muted-foreground">
        {label}
      </span>
      <button
        type="button"
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-describedby={labelId}
        onClick={() => setOpen((current) => !current)}
        className="inline-flex h-11 cursor-pointer items-center gap-2 rounded-lg border border-border bg-card px-3 tabular-nums hover:bg-muted focus-visible:outline-2 focus-visible:outline-primary"
      >
        <CalendarBlankIcon className="size-5 text-muted-foreground" aria-hidden="true" />
        <span>
          <span className="sr-only">{label}: </span>
          {`${formatShortDay(value, locale)}/${value.slice(0, 4)}`}
        </span>
      </button>
      {open && <DatePickerPopup value={value} onSelect={onChange} onClose={close} containerRef={containerRef} popoverClassName="w-80" />}
    </div>
  )
}
