import { CheckIcon } from '@phosphor-icons/react'
import { useId, useState } from 'react'
import { ToggleChip } from '../../../components/ui/Chip'

type Option<T extends string> = { value: T; label: string }

/** Marcado: roxo da marca, como um filtro ligado. */
const PRESSED = 'bg-brand text-brand-fg'

/**
 * Grupo que liga e desliga (vários ao mesmo tempo). Visual `chips`: os chips dos filtros do app (ToggleChip).
 * Visual `buttons`: uma caixa com botões e ✓ nos ligados (os calendários da revisão).
 * Sempre fica pelo menos um ligado (com `alternate`, desligar o último liga os outros). Com `allLabel`, um chip no começo liga todos (e aparece ligado quando
 * todos estão); clicado de novo, volta à escolha de antes dele (ou só à primeira opção).
 */
export function ToggleGroup<T extends string>({
  label,
  options,
  selected,
  onChange,
  allLabel,
  look = 'chips',
  hideLabel = false,
  alternate = false,
  className = '',
}: {
  label: string
  options: readonly Option<T>[]
  selected: readonly T[]
  onChange: (selected: T[]) => void
  allLabel?: string
  look?: 'chips' | 'buttons'
  /** Rótulo só para leitor de tela (as opções já dizem o que é). */
  hideLabel?: boolean
  /** Clicar no único ligado liga os outros no lugar dele (com duas opções, elas alternam). */
  alternate?: boolean
  className?: string
}) {
  const id = useId()
  const values = options.map((option) => option.value)
  const allOn = values.every((value) => selected.includes(value))
  // Escolha antes de "Todos", para o segundo clique voltar a ela.
  const [beforeAll, setBeforeAll] = useState<T[] | null>(null)

  const toggle = (value: T) => {
    if (!selected.includes(value)) onChange(values.filter((item) => item === value || selected.includes(item)))
    else if (selected.length > 1) onChange(selected.filter((item) => item !== value))
    else if (alternate) onChange(values.filter((item) => item !== value))
  }
  const toggleAll = () => {
    if (!allOn) {
      setBeforeAll([...selected])
      onChange([...values])
    } else {
      setBeforeAll(null)
      onChange(beforeAll && beforeAll.length < values.length ? beforeAll : values.slice(0, 1))
    }
  }

  if (look === 'buttons') {
    const button = (key: string, text: string, pressed: boolean, onClick: () => void) => (
      <button
        key={key}
        type="button"
        aria-pressed={pressed}
        onClick={onClick}
        className={`inline-flex h-10 flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-xl px-3 text-sm font-bold whitespace-nowrap transition focus-visible:outline-2 focus-visible:outline-brand ${
          pressed ? 'bg-brand/15 text-brand' : 'text-fg-muted hover:bg-surface-muted hover:text-fg'
        }`}
      >
        {pressed ? <CheckIcon weight="bold" className="size-4" aria-hidden="true" /> : null}
        {text}
      </button>
    )
    return (
      <div
        role="group"
        aria-labelledby={id}
        className={`flex flex-wrap items-center gap-1 rounded-2xl border-2 border-b-4 border-border bg-surface p-1 ${className}`}
      >
        <span id={id} className={hideLabel ? 'sr-only' : 'px-3 text-xs font-semibold tracking-wide text-fg-muted uppercase'}>
          {label}
        </span>
        {allLabel && button('all', allLabel, allOn, toggleAll)}
        {options.map((option) => button(option.value, option.label, selected.includes(option.value), () => toggle(option.value)))}
      </div>
    )
  }

  return (
    <div role="group" aria-labelledby={id} className={`flex flex-wrap items-center gap-2 ${className}`}>
      <span id={id} className={hideLabel ? 'sr-only' : 'mr-1 text-xs font-semibold tracking-wide text-fg-muted uppercase'}>
        {label}
      </span>
      {allLabel && <ToggleChip variant="group" label={allLabel} pressed={allOn} colors={PRESSED} onClick={toggleAll} />}
      {options.map((option) => (
        <ToggleChip
          key={option.value}
          label={option.label}
          pressed={selected.includes(option.value)}
          colors={PRESSED}
          onClick={() => toggle(option.value)}
        />
      ))}
    </div>
  )
}
