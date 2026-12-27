import { type KeyboardEvent, type ReactNode, useId, useLayoutEffect, useRef } from 'react'
import { cn } from '../../lib/utils'

export type TabItem<T extends string> = {
  value: T
  label: string
  icon?: ReactNode
  disabled?: boolean
  /** The panel shown while the tab is selected. Leave it out to show the content yourself. */
  content?: ReactNode
}

export type TabsProps<T extends string> = {
  /** Accessible name of the tab list. */
  label: string
  tabs: readonly TabItem<T>[]
  value: T
  onChange: (value: T) => void
  /** A line under the tabs with a sliding indicator, or the Segmented card with a sliding pill. */
  variant?: 'underline' | 'segmented'
  /** The tabs share the whole width. */
  fullWidth?: boolean
  /** `automatic`: arrow keys select the tab they reach. `manual`: they only move the focus; Enter or Space selects. */
  activation?: 'automatic' | 'manual'
  className?: string
  panelClassName?: string
}

/**
 * Switches between views of the same page. ←/→ move between tabs (wrapping, skipping disabled ones), Home/End jump
 * to the ends; Tab goes from the selected tab into its panel. Many tabs scroll sideways.
 */
export function Tabs<T extends string>({
  label,
  tabs,
  value,
  onChange,
  variant = 'underline',
  fullWidth = false,
  activation = 'automatic',
  className,
  panelClassName,
}: TabsProps<T>) {
  const id = useId()
  const listRef = useRef<HTMLDivElement>(null)
  const indicatorRef = useRef<HTMLSpanElement>(null)
  const selected = tabs.findIndex((tab) => tab.value === value)
  const segmented = variant === 'segmented'

  // The indicator follows the selected tab (and the tab list's size). The first placement skips the animation.
  const placed = useRef(false)
  useLayoutEffect(() => {
    const list = listRef.current
    const indicator = indicatorRef.current
    if (!list || !indicator) return
    const place = () => {
      const tab = list.querySelectorAll<HTMLElement>('[role="tab"]')[selected]
      if (!tab) return (indicator.style.opacity = '0')
      indicator.style.transform = `translateX(${tab.offsetLeft}px)`
      indicator.style.width = `${tab.offsetWidth}px`
      indicator.style.opacity = '1'
    }
    if (!placed.current) {
      indicator.style.transition = 'none'
      place()
      indicator.getBoundingClientRect() // forces a reflow, so the jump is not animated
      indicator.style.transition = ''
      placed.current = true
    } else place()
    const observer = new ResizeObserver(place)
    observer.observe(list)
    return () => observer.disconnect()
  }, [selected])

  const onKeyDown = (event: KeyboardEvent<HTMLButtonElement>, index: number) => {
    const enabled = tabs.flatMap((tab, i) => (tab.disabled ? [] : [i]))
    const at = enabled.indexOf(index)
    const target = {
      ArrowRight: enabled[(at + 1) % enabled.length],
      ArrowLeft: enabled[(at - 1 + enabled.length) % enabled.length],
      Home: enabled[0],
      End: enabled[enabled.length - 1],
    }[event.key]
    if (target !== undefined) {
      event.preventDefault()
      const button = listRef.current?.querySelectorAll<HTMLButtonElement>('[role="tab"]')[target]
      button?.focus()
      button?.scrollIntoView({ block: 'nearest', inline: 'nearest' })
      if (activation === 'automatic') onChange(tabs[target].value)
    } else if (activation === 'manual' && (event.key === 'Enter' || event.key === ' ')) {
      event.preventDefault()
      onChange(tabs[index].value)
    }
  }

  const panel = tabs[selected]
  return (
    <div className={className}>
      <div className={cn('overflow-x-auto', segmented ? 'inline-flex max-w-full' : 'border-b-2 border-border', fullWidth && 'flex')}>
        <div
          ref={listRef}
          role="tablist"
          aria-label={label}
          className={cn(
            'relative flex',
            segmented ? 'gap-1 rounded-2xl border-2 border-b-4 border-border bg-card p-1' : 'gap-1',
            fullWidth && 'w-full',
          )}
        >
          <span
            ref={indicatorRef}
            aria-hidden="true"
            className={cn(
              'pointer-events-none absolute left-0 opacity-0 transition-[transform,width] duration-300 ease-out motion-reduce:transition-none',
              segmented ? 'top-1 bottom-1 rounded-xl bg-primary' : '-bottom-0.5 h-1 rounded-full bg-primary',
            )}
          />
          {tabs.map((tab, index) => {
            const isSelected = index === selected
            return (
              <button
                key={tab.value}
                id={`${id}-tab-${tab.value}`}
                type="button"
                role="tab"
                aria-selected={isSelected}
                aria-controls={tab.content !== undefined ? `${id}-panel-${tab.value}` : undefined}
                tabIndex={isSelected || (selected < 0 && index === 0) ? 0 : -1}
                disabled={tab.disabled}
                onClick={() => onChange(tab.value)}
                onKeyDown={(event) => onKeyDown(event, index)}
                className={cn(
                  'relative z-10 inline-flex shrink-0 cursor-pointer items-center justify-center gap-2 text-sm font-bold whitespace-nowrap transition-colors disabled:cursor-not-allowed disabled:opacity-40',
                  'focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring',
                  segmented ? 'h-10 rounded-xl px-4' : 'h-12 rounded-t-xl px-4',
                  fullWidth && 'flex-1',
                  isSelected ? (segmented ? 'text-primary-foreground' : 'text-primary-ink') : 'text-muted-foreground hover:text-foreground',
                  !segmented && !isSelected && 'hover:bg-accent',
                )}
              >
                {tab.icon && <span className="inline-flex shrink-0">{tab.icon}</span>}
                {tab.label}
              </button>
            )
          })}
        </div>
      </div>
      {panel?.content !== undefined && (
        <div
          id={`${id}-panel-${panel.value}`}
          role="tabpanel"
          aria-labelledby={`${id}-tab-${panel.value}`}
          tabIndex={0}
          className={cn(
            'pt-4 focus-visible:rounded-xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring',
            panelClassName,
          )}
        >
          {panel.content}
        </div>
      )}
    </div>
  )
}
