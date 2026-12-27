import { useId, useLayoutEffect, useRef, useState } from 'react'
import { cn } from '../../lib/utils'

export type ToggleGroupOption<T extends string> = { value: T; label: string }

export type ToggleGroupProps<T extends string> = {
  /** Name of the group. Shown before the options, or only to screen readers with `hideLabel`. */
  label: string
  options: readonly ToggleGroupOption<T>[]
  selected: readonly T[]
  onChange: (selected: T[]) => void
  /** Adds an "All" button first, in the primary colour, that selects every option. */
  allLabel?: string
  hideLabel?: boolean
  /** The card frame around the group. Turn it off inside a toolbar. */
  framed?: boolean
  /** The highlight slides to the new option when one selected option is swapped for another. Best for a few options. */
  animated?: boolean
  className?: string
}

/**
 * Multi-select group of toggle buttons in the Segmented frame, selected in light primary. At least one option always
 * stays selected. With `allLabel`, an "All" button selects everything; clicked again, it goes back to the selection
 * from before it (or to the first option).
 */
export function ToggleGroup<T extends string>({
  label,
  options,
  selected,
  onChange,
  allLabel,
  hideLabel = false,
  framed = true,
  animated = false,
  className,
}: ToggleGroupProps<T>) {
  const id = useId()
  const values = options.map((option) => option.value)
  const allOn = values.every((value) => selected.includes(value))
  // Selection before "All", for the second click to go back to it.
  const [beforeAll, setBeforeAll] = useState<T[] | null>(null)

  const toggle = (value: T) => {
    if (!selected.includes(value)) onChange(values.filter((item) => item === value || selected.includes(item)))
    else if (selected.length > 1) onChange(selected.filter((item) => item !== value))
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

  // Animated: one highlight per option. A selected option has its own underneath; an unselected one hides under the
  // first selected option. Only a swap (one selected option becomes another) slides; anything else changes at once.
  const groupRef = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const group = groupRef.current
    if (!group || !animated) return
    // Selected options are read from the DOM (aria-pressed), again whenever they or the group size change.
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
  }, [animated])

  const tone = (key: string, pressed: boolean) =>
    key === 'all'
      ? pressed
        ? 'bg-primary text-primary-foreground'
        : 'text-primary-ink hover:bg-accent'
      : pressed
        ? cn(!animated && 'bg-primary/15', 'text-primary-ink')
        : cn('text-muted-foreground hover:text-foreground', !animated && 'hover:bg-accent')
  const button = (key: string, text: string, pressed: boolean, onClick: () => void) => (
    <button
      key={key}
      data-option={key === 'all' ? undefined : key}
      type="button"
      aria-pressed={pressed}
      onClick={onClick}
      className={cn(
        'relative inline-flex h-10 min-w-20 flex-auto cursor-pointer items-center justify-center gap-1.5 rounded-xl px-3 text-sm font-bold whitespace-nowrap focus-visible:outline-2 focus-visible:outline-ring',
        !animated && 'transition',
        tone(key, pressed),
      )}
    >
      {text}
    </button>
  )
  return (
    <div
      ref={groupRef}
      role="group"
      aria-labelledby={id}
      className={cn(
        'relative flex flex-wrap items-center gap-1',
        framed && 'rounded-2xl border-2 border-b-4 border-border bg-card p-1',
        className,
      )}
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
