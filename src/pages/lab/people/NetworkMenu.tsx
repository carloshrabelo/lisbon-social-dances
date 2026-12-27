import { CheckIcon, FunnelIcon, ProhibitIcon } from '@phosphor-icons/react'
import { useCallback, useRef, useState } from 'react'
import { useDismiss } from '../components/useDismiss'
import { COUNTS, type NetworkOption, OPTIONS } from './peopleData'
import { SOCIAL } from './socials'
import { track } from '../../../analytics/track'

/** Botão "Redes" ao lado do ordenar: abre a lista de redes com a contagem de cada uma, várias marcadas ao mesmo tempo. */
export function NetworkMenu({ selected, onChange }: { selected: readonly NetworkOption[]; onChange: (next: NetworkOption[]) => void }) {
  const [open, setOpen] = useState(false)
  const box = useRef<HTMLDivElement>(null)
  useDismiss(
    open,
    box,
    useCallback(() => setOpen(false), []),
  )
  const toggle = (option: NetworkOption) =>
    onChange(
      selected.includes(option)
        ? selected.filter((item) => item !== option)
        : OPTIONS.filter((item) => item === option || selected.includes(item)),
    )
  const label = selected.length === 0 ? 'Redes: todas' : `Redes: ${selected.length} marcada${selected.length > 1 ? 's' : ''}`

  return (
    <div ref={box} className="relative rounded-2xl border-2 border-b-4 border-border bg-card p-1">
      <button
        {...track('people.networks')}
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={label}
        title={label}
        onClick={() => setOpen((current) => !current)}
        className={`inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-xl px-3 text-sm font-bold transition hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-primary ${
          selected.length > 0 ? 'text-primary-ink' : 'text-muted-foreground'
        }`}
      >
        <FunnelIcon weight={selected.length > 0 ? 'fill' : 'bold'} className="size-5" aria-hidden="true" />
        <span className="max-sm:sr-only">Redes</span>
        {selected.length > 0 && (
          <span className="rounded-full bg-primary px-1.5 text-xs leading-5 text-white tabular-nums">{selected.length}</span>
        )}
      </button>
      {open && (
        <div
          role="menu"
          aria-label="Redes"
          className="absolute top-full left-0 z-20 mt-2 w-64 rounded-xl border-2 border-border bg-card p-1 shadow-md"
        >
          {OPTIONS.map((option) => {
            const checked = selected.includes(option)
            return (
              <button
                key={option}
                {...track('people.network', option)}
                type="button"
                role="menuitemcheckbox"
                aria-checked={checked}
                onClick={() => toggle(option)}
                className={`flex h-10 w-full cursor-pointer items-center gap-2 rounded-lg px-3 text-left text-sm font-bold [&_svg]:size-4 ${
                  checked ? 'bg-primary/15 text-primary-ink' : 'text-muted-foreground hover:bg-muted hover:text-foreground'
                } ${option === 'none' ? 'mt-1 border-t-2 border-border' : ''}`}
              >
                <CheckIcon weight="bold" className={checked ? '' : 'invisible'} aria-hidden="true" />
                {option === 'none' ? <ProhibitIcon aria-hidden="true" /> : SOCIAL[option].icon}
                <span className="flex-1">{option === 'none' ? 'Vazio (sem redes)' : SOCIAL[option].label}</span>
                <span className="font-normal tabular-nums">{COUNTS.get(option) ?? 0}</span>
              </button>
            )
          })}
          {selected.length > 0 && (
            <button
              {...track('people.networks-clear')}
              type="button"
              role="menuitem"
              onClick={() => onChange([])}
              className="mt-1 flex h-10 w-full cursor-pointer items-center justify-center rounded-lg border-t-2 border-border text-sm font-bold text-primary-ink hover:bg-muted"
            >
              Limpar (todas)
            </button>
          )}
        </div>
      )}
    </div>
  )
}
