import { CalendarBlankIcon, CaretDownIcon } from '@phosphor-icons/react'
import { type ReactNode, useState } from 'react'
import { readJson, writeJson } from '../../../lib/storage'
import { track } from '../../../analytics/track'

/** Chave no localStorage: oculta numa página, oculta nas outras (Revisão, Locais, Pessoas). */
const KEY = 'lab:calendar-bar-hidden'

/**
 * Barra dos calendários como um segundo rodapé: de ponta a ponta da área da página, presa embaixo da tela enquanto a
 * lista rola, logo acima da barra de navegação (até `xl`; dali em diante, no pé da tela). As margens negativas
 * desfazem o recuo do `<main>` (AppLayout), dos lados e embaixo, para a barra encostar nas bordas e na navegação.
 * Um botão a oculta; oculta, vira um FAB com o ícone de calendário e quantos estão marcados, que a mostra de novo.
 */
export function CalendarBar({ count, children }: { count: number; children: ReactNode }) {
  const [hidden, setHidden] = useState(() => readJson(KEY, false, (value): value is boolean => typeof value === 'boolean'))
  const toggle = (next: boolean) => {
    setHidden(next)
    writeJson(KEY, next)
  }

  if (hidden)
    return (
      <div className="pointer-events-none sticky bottom-[calc(5rem+env(safe-area-inset-bottom))] z-10 h-0 xl:bottom-6">
        <button
          {...track('lab.calendars', 'show')}
          type="button"
          onClick={() => toggle(false)}
          aria-label={`Mostrar calendários (${count} marcados)`}
          title="Mostrar calendários"
          className="pointer-events-auto absolute right-0 bottom-0 inline-flex size-14 cursor-pointer items-center justify-center rounded-full border-2 border-[var(--primary-shadow)] bg-primary text-primary-foreground shadow-[0_4px_0_var(--primary-shadow),0_8px_20px_rgb(0_0_0/0.25)] transition hover:brightness-105 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary active:translate-y-0.5"
        >
          <CalendarBlankIcon weight="bold" className="size-7" aria-hidden="true" />
          <span
            aria-hidden="true"
            className="absolute -top-1 -right-1 inline-flex size-6 items-center justify-center rounded-full border-2 border-card bg-badge text-xs font-extrabold text-badge-foreground"
          >
            {count}
          </span>
        </button>
      </div>
    )

  return (
    <div className="sticky bottom-[calc(4rem+env(safe-area-inset-bottom))] z-10 -mx-4 -mb-4 flex items-center gap-2 border-t border-border bg-card/95 px-4 py-2 backdrop-blur md:-mx-6 md:px-6 xl:bottom-0 xl:-mx-8 xl:-mb-8 xl:px-8">
      <div className="min-w-0 flex-1">{children}</div>
      <button
        {...track('lab.calendars', 'hide')}
        type="button"
        onClick={() => toggle(true)}
        aria-label="Ocultar calendários"
        title="Ocultar calendários"
        className="inline-flex size-10 shrink-0 cursor-pointer items-center justify-center rounded-xl text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-primary"
      >
        <CaretDownIcon weight="bold" className="size-5" aria-hidden="true" />
      </button>
    </div>
  )
}
