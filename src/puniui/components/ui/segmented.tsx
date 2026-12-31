import { type KeyboardEvent, type ReactNode, useLayoutEffect, useRef } from 'react'
import { cn } from '../../lib/utils'

export type SegmentedOption<T extends string> = {
  value: T
  label: string
  lang?: string
  /** Decorative icon before the text. */
  icon?: ReactNode
  /** Full primary colour even with `soft` (e.g. an "All" option); unselected, its text is primary. */
  primary?: boolean
}

export type SegmentedProps<T extends string> = {
  /** Accessible name of the group. */
  label: string
  options: readonly SegmentedOption<T>[]
  value: T
  onChange: (value: T) => void
  /** Selected option in light primary instead of full primary. */
  soft?: boolean
  className?: string
}

/**
 * Exclusive options (radiogroup) as buttons side by side in the card frame. A single highlight slides to the selected
 * one. One Tab stop, like native radios: the arrow keys select the next or previous option (wrapping), Home and End the
 * first and last.
 */
export function Segmented<T extends string>({ label, options, value, onChange, soft = false, className }: SegmentedProps<T>) {
  const groupRef = useRef<HTMLDivElement>(null)
  const pillRef = useRef<HTMLSpanElement>(null)
  const selectedIndex = options.findIndex((option) => option.value === value)
  const strong = (option?: SegmentedOption<T>) => !soft || !!option?.primary

  // The highlight is measured in the DOM and moved to the selected option (again whenever the group resizes). The
  // first placement skips the animation.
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
      pill.getBoundingClientRect() // forces a reflow, so the jump is not animated
      pill.style.transition = ''
      placed.current = true
    }
    const observer = new ResizeObserver(place)
    observer.observe(group)
    return () => observer.disconnect()
  }, [selectedIndex])

  const onKeyDown = (event: KeyboardEvent, index: number) => {
    if (event.ctrlKey || event.metaKey || event.altKey) return
    const last = options.length - 1
    const next = index === last ? 0 : index + 1
    const previous = index === 0 ? last : index - 1
    const target = { ArrowRight: next, ArrowDown: next, ArrowLeft: previous, ArrowUp: previous, Home: 0, End: last }[event.key]
    if (target === undefined) return
    event.preventDefault()
    groupRef.current?.querySelectorAll<HTMLElement>('[role="radio"]')[target]?.focus()
    if (options[target].value !== value) onChange(options[target].value)
  }

  return (
    <div
      ref={groupRef}
      role="radiogroup"
      aria-label={label}
      className={cn(
        'relative inline-flex max-w-full gap-1 overflow-x-auto rounded-2xl border-2 border-b-4 border-border bg-card p-1',
        className,
      )}
    >
      <span
        ref={pillRef}
        aria-hidden="true"
        className={cn(
          'absolute top-1 bottom-1 left-0 rounded-xl opacity-0 transition-[transform,width,background-color] duration-300 ease-out motion-reduce:transition-none',
          strong(options[selectedIndex]) ? 'bg-primary' : 'bg-primary/15',
        )}
      />
      {options.map((option, index) => {
        const selected = value === option.value
        return (
          <button
            key={option.value}
            type="button"
            role="radio"
            lang={option.lang}
            aria-checked={selected}
            tabIndex={selected || (selectedIndex < 0 && index === 0) ? 0 : -1}
            onKeyDown={(event) => onKeyDown(event, index)}
            onClick={() => onChange(option.value)}
            className={cn(
              'relative inline-flex h-10 min-w-0 flex-1 cursor-pointer items-center justify-center gap-2 rounded-xl px-2.5 text-sm sm:min-w-20 sm:px-3 font-bold whitespace-nowrap transition duration-300 focus-visible:outline-2 focus-visible:outline-ring',
              selected
                ? strong(option)
                  ? 'text-primary-foreground'
                  : 'text-primary-ink'
                : cn('hover:bg-accent', option.primary ? 'text-primary-ink' : 'text-muted-foreground hover:text-foreground'),
            )}
          >
            {option.icon}
            {option.label}
          </button>
        )
      })}
    </div>
  )
}
