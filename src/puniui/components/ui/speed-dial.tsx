import { type KeyboardEvent, type ReactNode, useId, useRef } from 'react'
import { useClickAway } from '../../hooks/use-click-away'
import { useHotkey } from '../../hooks/use-hotkey'
import { useControllableState } from '../../hooks/use-controllable-state'
import { cn } from '../../lib/utils'
import { Fab, type FabProps } from './fab'
import { XIcon } from './icons'
import { Spinner } from './spinner'

export type SpeedDialAction = {
  label: string
  icon: ReactNode
  onClick: () => void
  disabled?: boolean
}

export type SpeedDialProps = {
  /** Accessible name of the main button, e.g. "Share". */
  label: string
  /** Icon of the closed button. It turns into `openIcon` (✕ by default) when open. */
  icon: ReactNode
  openIcon?: ReactNode
  /** The actions, from the one nearest the button upwards. */
  actions: readonly SpeedDialAction[]
  /** A speech bubble next to the closed button saying what it does. */
  hint?: ReactNode
  /** Shows a spinner on the button and disables it, e.g. while an action runs. */
  loading?: boolean
  color?: FabProps['color']
  open?: boolean
  defaultOpen?: boolean
  onOpenChange?: (open: boolean) => void
  /** Classes of the outer element, e.g. to place it (`fixed right-4 bottom-20`). */
  className?: string
}

/** Delay between two actions coming in (and out), for the cascade. */
const CASCADE_MS = 40

/**
 * A floating button that opens a column of smaller ones, each with its label, in a cascade. Picking one, Esc or a
 * click outside closes it. ↑ from the button goes to the actions (↑/↓ move between them). Place it yourself.
 */
export function SpeedDial({
  label,
  icon,
  openIcon = <XIcon className="size-6" />,
  actions,
  hint,
  loading = false,
  color = 'primary',
  open: controlled,
  defaultOpen = false,
  onOpenChange,
  className,
}: SpeedDialProps) {
  const [open, setOpen] = useControllableState({ value: controlled, defaultValue: defaultOpen, onChange: onOpenChange })
  const rootRef = useRef<HTMLDivElement>(null)
  const fabRef = useRef<HTMLButtonElement>(null)
  const menuId = useId()

  const set = (next: boolean) => setOpen(next)

  useClickAway(rootRef, () => set(false), { enabled: open })

  useHotkey(
    'escape',
    () => {
      set(false)
      fabRef.current?.focus()
    },
    { enabled: open, enableInFields: true, preventDefault: false },
  )

  const run = (action: SpeedDialAction) => {
    set(false)
    fabRef.current?.focus()
    action.onClick()
  }

  const actionButtons = () => [...(rootRef.current?.querySelectorAll<HTMLButtonElement>('[data-action]') ?? [])]
  const onKeyDown = (event: KeyboardEvent) => {
    if (!open || (event.key !== 'ArrowUp' && event.key !== 'ArrowDown')) return
    event.preventDefault()
    const buttons = actionButtons().filter((button) => !button.disabled)
    const at = buttons.indexOf(document.activeElement as HTMLButtonElement)
    if (event.key === 'ArrowUp') buttons[Math.min(buttons.length - 1, at + 1)]?.focus()
    else if (at <= 0) fabRef.current?.focus()
    else buttons[at - 1]?.focus()
  }

  // The three icons on top of each other, swapping with a turn and a fade.
  const state = loading ? 'loading' : open ? 'open' : 'closed'
  const layer = (name: typeof state) =>
    cn(
      'absolute inset-0 flex items-center justify-center transition duration-300 ease-out motion-reduce:transition-none',
      state === name
        ? 'scale-100 rotate-0 opacity-100'
        : name === 'open'
          ? 'scale-50 -rotate-90 opacity-0'
          : 'scale-50 rotate-90 opacity-0',
    )

  return (
    <div ref={rootRef} onKeyDown={onKeyDown} className={cn('relative inline-flex', className)}>
      {hint !== undefined && (
        <span
          aria-hidden="true"
          className={cn(
            'pointer-events-none absolute top-1/2 right-full mr-3 -translate-y-1/2 rounded-xl border-2 border-border bg-card px-3 py-1.5 text-sm font-bold whitespace-nowrap text-card-foreground shadow-md transition duration-200 motion-reduce:transition-none',
            'after:absolute after:top-1/2 after:-right-[7px] after:size-3 after:-translate-y-1/2 after:rotate-45 after:border-t-2 after:border-r-2 after:border-border after:bg-card',
            open ? 'translate-x-2 opacity-0' : 'opacity-100',
          )}
        >
          {hint}
        </span>
      )}
      <Fab
        ref={fabRef}
        label={label}
        color={color}
        disabled={loading}
        aria-expanded={open}
        aria-controls={menuId}
        onClick={() => set(!open)}
        className={cn('transition duration-200 disabled:cursor-wait disabled:opacity-100', open && 'scale-95')}
        icon={
          <span className="relative size-7">
            <span className={layer('closed')}>{icon}</span>
            <span className={layer('open')}>{openIcon}</span>
            <span className={layer('loading')}>
              <Spinner size="medium" />
            </span>
          </span>
        }
      />
      {/* After the button in the DOM, so Tab goes from it to the nearest action; shown above it, from the bottom up.
          Always rendered (inert when closed) so the cascade animates in and out. */}
      <ul
        id={menuId}
        aria-label={label}
        inert={!open}
        className="absolute right-2 bottom-full m-0 mb-3 flex list-none flex-col-reverse items-end gap-3 p-0"
      >
        {actions.map((action, index) => (
          <li
            key={action.label}
            style={{ transitionDelay: `${(open ? index : actions.length - 1 - index) * CASCADE_MS}ms` }}
            className={cn(
              'flex origin-bottom-right items-center gap-3 transition duration-200 ease-out motion-reduce:transition-none',
              open ? 'translate-y-0 scale-100 opacity-100' : 'translate-y-3 scale-75 opacity-0',
            )}
          >
            {/* The label is clickable too (the button next to it carries the name for the keyboard and readers). */}
            <span
              aria-hidden="true"
              onClick={() => !action.disabled && run(action)}
              className={cn(
                'cursor-pointer rounded-lg border-2 border-border bg-card px-2 py-1 text-sm font-bold whitespace-nowrap text-card-foreground shadow-md',
                action.disabled && 'cursor-not-allowed text-muted-foreground',
              )}
            >
              {action.label}
            </span>
            <Fab
              data-action
              label={action.label}
              color="default"
              size="small"
              icon={action.icon}
              disabled={action.disabled}
              onClick={() => run(action)}
              className="text-primary-ink"
            />
          </li>
        ))}
      </ul>
    </div>
  )
}
