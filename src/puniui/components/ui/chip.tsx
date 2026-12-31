import { type ButtonHTMLAttributes, type ReactNode } from 'react'
import { cn } from '../../lib/utils'
import { focusRing } from './button'
import { XIcon } from './icons'
import { LabelledButton } from './tooltip'

const base = 'inline-flex shrink-0 items-center px-3 text-xs whitespace-nowrap'

// 3D depth: a darker base in the chip's own colour (an inset shadow, not a grey shadow underneath). The text moves
// up 3px to stay centred on the top part.
const depth = 'pb-[3px] shadow-[inset_0_-3px_0_rgb(0_0_0/0.22)]'
// Neutral chip: the base in the border colour.
const depthNeutral = 'pb-[3px] shadow-[inset_0_-3px_0_var(--border)]'
// Sinks when pressed, like the buttons.
const press = 'active:translate-y-px active:pb-0 active:shadow-none'

const neutralColors = 'bg-neutral text-neutral-foreground'

type ChipContentProps = {
  /** Decorative icon or emoji before the text. */
  icon?: ReactNode
  children: ReactNode
  /** Background and text classes, e.g. `bg-red-700 text-white`. Without them the chip is neutral. */
  colorClassName?: string
}

function ChipContent({ icon, children }: Pick<ChipContentProps, 'icon' | 'children'>) {
  return (
    <>
      {icon && (
        <span aria-hidden="true" className="mr-1">
          {icon}
        </span>
      )}
      {children}
    </>
  )
}

export type ChipProps = ChipContentProps & {
  /** Shows an ✕ that calls it: a closable chip. */
  onClose?: () => void
  /** Accessible name of the ✕. Default: "Remove" and the chip's text. */
  closeLabel?: string
  /**
   * The ✕ is a Tab stop (default). Fields with chips turn it off: there the focus stays in the input, and Backspace
   * removes the last chip.
   */
  closeFocusable?: boolean
  /** `small`: 24px, for chips inside a field. */
  size?: 'small' | 'medium'
  className?: string
}

/** Read-only chip, 28px tall (24px small). With `onClose`, a closable chip with an ✕. */
export function Chip({
  icon,
  children,
  colorClassName,
  onClose,
  closeLabel,
  closeFocusable = true,
  size = 'medium',
  className,
}: ChipProps) {
  const name = closeLabel ?? `Remove ${typeof children === 'string' || typeof children === 'number' ? children : ''}`.trim()
  return (
    <span
      className={cn(
        base,
        'rounded-xl font-bold',
        size === 'small' ? 'h-6 px-2' : 'h-7',
        colorClassName ? depth : depthNeutral,
        colorClassName ?? neutralColors,
        onClose && (size === 'small' ? 'pr-0.5' : 'pr-1'),
        className,
      )}
    >
      <ChipContent icon={icon}>{children}</ChipContent>
      {onClose && (
        <LabelledButton
          label={name}
          tabIndex={closeFocusable ? undefined : -1}
          // Inside a field, a click on the ✕ leaves the focus in the input.
          onMouseDown={(event) => !closeFocusable && event.preventDefault()}
          onClick={(event) => {
            event.stopPropagation()
            onClose()
          }}
          className="touch-target ml-1 inline-flex size-5 cursor-pointer items-center justify-center rounded-full opacity-70 transition hover:bg-black/15 hover:opacity-100 focus-visible:outline-2 focus-visible:outline-ring motion-reduce:transition-none"
        >
          <XIcon className="size-3" />
        </LabelledButton>
      )}
    </span>
  )
}

export type ToggleChipProps = ChipContentProps &
  Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'type' | 'children'> & {
    pressed: boolean
    /** `group`: a chip for a whole group of options, with squarer corners and heavier text. */
    variant?: 'default' | 'group'
  }

/** Selectable filter chip, 32px tall. Unselected, it is neutral with a border. */
export function ToggleChip({ icon, children, colorClassName, pressed, variant = 'default', className, ...props }: ToggleChipProps) {
  const shape = variant === 'group' ? 'rounded-lg font-extrabold tracking-wide' : 'rounded-xl font-bold'
  // Selected, the border turns transparent instead of disappearing, so both states have the same size.
  const state = pressed
    ? cn('border border-transparent', colorClassName ?? neutralColors, colorClassName ? depth : depthNeutral)
    : cn('border border-border bg-card text-muted-foreground hover:text-foreground', depthNeutral)
  return (
    <button
      type="button"
      aria-pressed={pressed}
      className={cn(
        base,
        'h-8 cursor-pointer transition disabled:cursor-not-allowed disabled:opacity-60 disabled:active:translate-y-0',
        press,
        focusRing,
        shape,
        state,
        className,
      )}
      {...props}
    >
      <ChipContent icon={icon}>{children}</ChipContent>
    </button>
  )
}
