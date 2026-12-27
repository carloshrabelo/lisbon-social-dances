import { type ReactNode, useLayoutEffect, useRef } from 'react'
import { track, type TrackId } from '../../analytics/track'

type Option<T extends string> = {
  value: T
  label: string
  lang?: string
  /** Ícone decorativo antes do texto. */
  icon?: ReactNode
  /** Cor primária mesmo com `soft` (a opção "Todos"): roxo cheio quando marcada; desmarcada, o texto roxo. */
  primary?: boolean
}

type Props<T extends string> = {
  label: string
  options: readonly Option<T>[]
  value: T
  onChange: (value: T) => void
  /** Nome para analytics (data-track); o valor de cada opção vai em data-track-value. */
  trackId?: TrackId
  /** Marcada em roxo claro (como os botões de ligar e desligar do Lab), em vez do roxo cheio. */
  soft?: boolean
  className?: string
}

/** Grupo de opções exclusivas (radiogroup) em forma de botões lado a lado, na moldura do tema; a opção marcada fica roxa. */
export function Segmented<T extends string>({ label, options, value, onChange, className = '', trackId, soft = false }: Props<T>) {
  const groupRef = useRef<HTMLDivElement>(null)
  const pillRef = useRef<HTMLSpanElement>(null)
  const selectedIndex = options.findIndex((option) => option.value === value)
  const strong = (option?: Option<T>) => !soft || !!option?.primary
  const bgOf = (option?: Option<T>) => (strong(option) ? 'bg-primary' : 'bg-primary/15')
  const textOf = (option?: Option<T>) => (strong(option) ? 'text-primary-foreground' : 'text-primary-ink')

  // O fundo da marcada é um só, que desliza até a nova ao trocar (medido no DOM, e de novo quando o grupo muda de
  // tamanho). Na primeira vez vai direto, sem animação.
  const placed = useRef(false)
  useLayoutEffect(() => {
    const group = groupRef.current
    const pill = pillRef.current
    if (!group || !pill) return
    const place = () => {
      const button = group.querySelectorAll<HTMLElement>('[role="radio"]')[selectedIndex]
      if (!button) return
      pill.style.transform = `translateX(${button.offsetLeft}px)`
      pill.style.width = `${button.offsetWidth}px`
      pill.style.opacity = '1'
    }
    if (placed.current) place()
    else {
      pill.style.transition = 'none'
      place()
      void pill.offsetWidth
      pill.style.transition = ''
      placed.current = true
    }
    const observer = new ResizeObserver(place)
    observer.observe(group)
    return () => observer.disconnect()
  }, [selectedIndex])

  return (
    <div
      ref={groupRef}
      role="radiogroup"
      aria-label={label}
      className={`relative inline-flex gap-1 rounded-2xl border-2 border-b-4 border-border bg-card p-1 ${className}`}
    >
      <span
        ref={pillRef}
        aria-hidden="true"
        className={`absolute top-1 bottom-1 left-0 rounded-xl opacity-0 transition-[transform,width,background-color] duration-300 ease-out motion-reduce:transition-none ${bgOf(options[selectedIndex])}`}
      />
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          role="radio"
          {...(trackId && track(trackId, option.value))}
          lang={option.lang}
          aria-checked={value === option.value}
          onClick={() => onChange(option.value)}
          className={`relative inline-flex h-10 min-w-20 flex-1 cursor-pointer items-center justify-center gap-2 rounded-xl px-3 text-sm font-bold whitespace-nowrap transition duration-300 focus-visible:outline-2 focus-visible:outline-primary ${
            value === option.value
              ? textOf(option)
              : `hover:bg-muted ${option.primary ? 'text-primary-ink' : 'text-muted-foreground hover:text-foreground'}`
          }`}
        >
          {option.icon}
          {option.label}
        </button>
      ))}
    </div>
  )
}
