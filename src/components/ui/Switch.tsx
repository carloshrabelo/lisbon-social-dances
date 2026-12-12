import type { ReactNode } from 'react'
import { FOCUS } from './buttonStyles'

type Props = {
  checked: boolean
  onChange: (checked: boolean) => void
  /** Texto ao lado do switch, num <label>: tocar nele também liga/desliga. */
  label?: ReactNode
  /** Ou o id de um elemento com o nome do switch, quando o texto fica em outro lugar (aria-labelledby). */
  labelledBy?: string
  describedBy?: string
}

/** Liga/desliga (role="switch"): trilho roxo quando ligado, bolinha que desliza. */
export function Switch({ checked, onChange, label, labelledBy, describedBy }: Props) {
  const control = (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-labelledby={labelledBy}
      aria-describedby={describedBy}
      onClick={() => onChange(!checked)}
      className={`relative h-7 w-12 shrink-0 cursor-pointer rounded-full border-2 transition-colors ${FOCUS} ${
        checked ? 'border-brand bg-brand' : 'border-border bg-surface-muted'
      }`}
    >
      <span
        aria-hidden="true"
        className={`absolute top-0.5 left-0.5 size-5 rounded-full bg-white shadow transition-transform ${checked ? 'translate-x-5' : ''}`}
      />
    </button>
  )
  if (label === undefined) return control
  return (
    <label className="inline-flex min-h-11 cursor-pointer items-center gap-3 text-sm font-medium">
      {control}
      {label}
    </label>
  )
}
