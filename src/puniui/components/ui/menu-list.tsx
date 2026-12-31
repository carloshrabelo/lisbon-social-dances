import type { HTMLAttributes, LiHTMLAttributes, ReactNode } from 'react'
import { cn } from '../../lib/utils'
import { CheckIcon } from './icons'

export type MenuListProps = HTMLAttributes<HTMLUListElement> & {
  /** Opens under its positioned (`relative`) parent, at full width. Turn it off to place the list yourself. */
  floating?: boolean
}

/**
 * The list of options that Select and Autocomplete open: a `listbox` in a floating panel, at most 288px tall, that
 * scrolls. The focus stays on the control, which points at the active option with `aria-activedescendant`.
 */
export function MenuList({ floating = true, className, ...props }: MenuListProps) {
  return (
    <ul
      role="listbox"
      className={cn(
        'm-0 max-h-72 list-none overflow-y-auto rounded-xl border-2 border-border bg-popover p-1 text-popover-foreground shadow-md',
        floating && 'absolute top-full left-0 z-30 mt-1 w-full',
        className,
      )}
      {...props}
    />
  )
}

export type MenuItemProps = Omit<LiHTMLAttributes<HTMLLIElement>, 'onSelect'> & {
  /** Under the pointer or the arrow keys (`aria-selected`, or only highlighted with `multiple`). */
  active?: boolean
  /** The current value: bold, in primary, with a check. */
  chosen?: boolean
  disabled?: boolean
  icon?: ReactNode
  /**
   * In a multi-select list (`aria-multiselectable`), `aria-selected` tells the chosen options instead of the active
   * one, and the chosen ones get a checkbox.
   */
  multiple?: boolean
  onSelect?: () => void
}

/** One option of a MenuList. A mousedown on it does not take the focus from the control, so the list stays open. */
export function MenuItem({
  active = false,
  chosen = false,
  disabled = false,
  icon,
  multiple = false,
  onSelect,
  className,
  children,
  ...props
}: MenuItemProps) {
  return (
    <li
      role="option"
      aria-selected={multiple ? chosen : active}
      data-active={active || undefined}
      aria-disabled={disabled || undefined}
      data-chosen={chosen || undefined}
      onMouseDown={(event) => event.preventDefault()}
      onClick={() => !disabled && onSelect?.()}
      className={cn(
        'flex cursor-pointer items-center gap-2 rounded-lg px-2 py-2 text-sm data-active:bg-accent',
        chosen && 'font-bold text-primary-ink',
        disabled && 'cursor-not-allowed opacity-50',
        className,
      )}
      {...props}
    >
      {multiple && (
        <span
          aria-hidden="true"
          className={cn(
            'inline-flex size-4 shrink-0 items-center justify-center rounded-md border-2',
            chosen ? 'border-primary bg-primary text-primary-foreground' : 'border-input bg-card',
          )}
        >
          {chosen && <CheckIcon className="size-3" />}
        </span>
      )}
      {icon && <span className="inline-flex shrink-0">{icon}</span>}
      <span className="min-w-0 flex-1 truncate">{children}</span>
      {chosen && !multiple && <CheckIcon className="size-4 shrink-0" />}
    </li>
  )
}

/**
 * What screen readers hear about the list, e.g. that nothing matches. Keep it on the page, outside the list, and only
 * change its text: a live region added together with its text is often not read.
 */
export function MenuListStatus({ children }: { children: ReactNode }) {
  return (
    <div role="status" className="sr-only">
      {children}
    </div>
  )
}

/** The visible line of an empty list. Hidden from screen readers, which hear it from MenuListStatus. */
export function MenuListEmpty({ children }: { children: ReactNode }) {
  return (
    <li aria-hidden="true" className="px-2 py-1.5 text-sm text-muted-foreground">
      {children}
    </li>
  )
}
