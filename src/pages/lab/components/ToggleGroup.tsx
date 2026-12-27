import { useId, useLayoutEffect, useRef, useState } from 'react'

type Option<T extends string> = { value: T; label: string }

/** "Todos" ligado: roxo cheio, a cor primária. */
const ALL_ON = 'bg-primary text-primary-foreground'

/**
 * Grupo que liga e desliga (vários ao mesmo tempo), na moldura e nos botões do Segmented, com o ligado em roxo claro
 * (só a cor distingue). Sempre fica pelo menos um ligado (com `alternate`, desligar o último liga os outros). Com
 * `allLabel`, um botão "Todos" no começo, na cor primária, liga todos (e aparece ligado quando
 * todos estão); clicado de novo, volta à escolha de antes dele (ou só à primeira opção).
 */
export function ToggleGroup<T extends string>({
  label,
  options,
  selected,
  onChange,
  allLabel,
  hideLabel = false,
  alternate = false,
  framed = true,
  animated = false,
  className = '',
}: {
  label: string
  options: readonly Option<T>[]
  selected: readonly T[]
  onChange: (selected: T[]) => void
  allLabel?: string
  /** Rótulo só para leitor de tela (as opções já dizem o que é). */
  hideLabel?: boolean
  /** Clicar no único ligado liga os outros no lugar dele (com duas opções, elas alternam). */
  alternate?: boolean
  /** A caixa em volta (sem ela, dentro de uma barra, como a CalendarBar). */
  framed?: boolean
  /**
   * O fundo das ligadas desliza de uma para a outra ao trocar, como o Segmented animado. Para poucas
   * opções lado a lado (Aulas: Tem aula / Talvez).
   */
  animated?: boolean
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

  // Animado: um fundo por opção. A ligada tem o seu embaixo dela; o da desligada fica escondido embaixo da primeira
  // ligada. Só ao alternar (uma ligada vira outra, o toggle) o fundo desliza: o da que desliga vai até a que liga
  // sumindo, e o da que liga sai de lá aparecendo. Ligar ou desligar mais uma (e o "Todos") troca na hora, sem animação.
  const groupRef = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const group = groupRef.current
    if (!group) return
    // As ligadas são lidas do DOM (aria-pressed): refeito quando mudam e quando o grupo muda de tamanho.
    let before = ''
    const place = () => {
      const buttons = [...group.querySelectorAll<HTMLElement>('[data-option]')]
      const onKeys = buttons.filter((button) => button.getAttribute('aria-pressed') === 'true').map((button) => button.dataset.option)
      const now = onKeys.join()
      const swap = before !== '' && now !== before && onKeys.length === 1 && !before.includes(',')
      before = now
      const firstOn = buttons.find((button) => button.getAttribute('aria-pressed') === 'true')
      for (const pill of group.querySelectorAll<HTMLElement>('[data-pill]')) {
        pill.style.transition = swap ? '' : 'none'
        const own = buttons.find((button) => button.dataset.option === pill.dataset.pill)
        const on = own?.getAttribute('aria-pressed') === 'true'
        const at = on ? own : (firstOn ?? own)
        if (!at) continue
        pill.style.transform = `translate(${at.offsetLeft}px, ${at.offsetTop}px)`
        pill.style.width = `${at.offsetWidth}px`
        pill.style.height = `${at.offsetHeight}px`
        pill.style.opacity = on ? '1' : '0'
      }
    }
    place()
    const resize = new ResizeObserver(place)
    resize.observe(group)
    const pressed = new MutationObserver(place)
    pressed.observe(group, { subtree: true, attributeFilter: ['aria-pressed'] })
    return () => {
      resize.disconnect()
      pressed.disconnect()
    }
  }, [])

  // "Todos" na cor primária: roxo cheio quando liga todos; desligado, o texto roxo.
  const tone = (key: string, pressed: boolean) =>
    key === 'all'
      ? pressed
        ? ALL_ON
        : 'text-primary-ink hover:bg-muted'
      : pressed
        ? `${animated ? '' : 'bg-primary/15'} text-primary-ink`
        : `text-muted-foreground hover:text-foreground ${animated ? '' : 'hover:bg-muted'}`
  const button = (key: string, text: string, pressed: boolean, onClick: () => void) => (
    <button
      key={key}
      data-option={key === 'all' ? undefined : key}
      type="button"
      aria-pressed={pressed}
      onClick={onClick}
      className={`relative inline-flex h-10 min-w-20 flex-auto cursor-pointer items-center justify-center gap-1.5 rounded-xl px-3 text-sm font-bold whitespace-nowrap ${animated ? '' : 'transition'} focus-visible:outline-2 focus-visible:outline-primary ${tone(key, pressed)}`}
    >
      {text}
    </button>
  )
  return (
    <div
      ref={groupRef}
      role="group"
      aria-labelledby={id}
      className={`relative flex flex-wrap items-center gap-1 ${framed ? 'rounded-2xl border-2 border-b-4 border-border bg-card p-1' : ''} ${className}`}
    >
      <span id={id} className={hideLabel ? 'sr-only' : 'px-3 text-xs font-semibold tracking-wide text-muted-foreground uppercase'}>
        {label}
      </span>
      {animated &&
        options.map((option) => (
          <span
            key={option.value}
            data-pill={option.value}
            aria-hidden="true"
            className="absolute top-0 left-0 rounded-xl bg-primary/15 opacity-0 transition-[transform,width,opacity] duration-300 ease-out motion-reduce:transition-none"
          />
        ))}
      {allLabel && button('all', allLabel, allOn, toggleAll)}
      {options.map((option) => button(option.value, option.label, selected.includes(option.value), () => toggle(option.value)))}
    </div>
  )
}
