import { cva, type VariantProps } from 'class-variance-authority'
import { type ComponentProps, createContext, type ReactNode, useContext } from 'react'
import { cn } from '../../lib/utils'
import { Spinner } from './spinner'

export const focusRing = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring'

// Each colour sets the button's own variables; the variants read them and fall back to the default look when no colour
// is chosen (primary fill, cyan secondary text, grey ghost text).
//   --btn: fill   --btn-fg: text on the fill   --btn-shadow: 3D base   --btn-ink: the colour as text
/** Colour variables (`--btn`, `--btn-fg`, `--btn-shadow`, `--btn-ink`) of each colour. Form controls use them too. */
export const colorVars = {
  primary:
    '[--btn:var(--primary)] [--btn-fg:var(--primary-foreground)] [--btn-shadow:var(--primary-shadow)] [--btn-ink:var(--primary-ink)]',
  success:
    '[--btn:var(--success)] [--btn-fg:var(--success-foreground)] [--btn-shadow:var(--success-shadow)] [--btn-ink:var(--success-ink)]',
  error:
    '[--btn:var(--destructive)] [--btn-fg:var(--destructive-foreground)] [--btn-shadow:var(--destructive-shadow)] [--btn-ink:var(--destructive-ink)]',
  warning:
    '[--btn:var(--warning)] [--btn-fg:var(--warning-foreground)] [--btn-shadow:var(--warning-shadow)] [--btn-ink:var(--warning-ink)]',
  info: '[--btn:var(--info)] [--btn-fg:var(--info-foreground)] [--btn-shadow:var(--info-shadow)] [--btn-ink:var(--info-ink)]',
}

// 3D buttons: a 2px border and a solid base underneath that disappears when pressed, so the button sinks.
// Class names are written out in full so Tailwind can find them.
const variant = {
  primary:
    'border-2 border-[color:var(--btn-shadow,var(--primary-shadow))] bg-[color:var(--btn,var(--primary))] text-[color:var(--btn-fg,var(--primary-foreground))] shadow-[0_4px_0_var(--btn-shadow,var(--primary-shadow))] hover:brightness-105 active:translate-y-1 active:shadow-none',
  secondary:
    'border-2 border-border bg-secondary text-[color:var(--btn-ink,var(--secondary-foreground))] shadow-[0_4px_0_var(--border)] hover:bg-accent active:translate-y-1 active:shadow-none',
  ghost: 'text-[color:var(--btn-ink,var(--muted-foreground))] hover:bg-accent hover:text-[color:var(--btn-ink,var(--accent-foreground))]',
  // Toolbar button with the card frame (2px border, 4px base). Pressed or expanded, it takes the colour.
  tool: [
    'border-2 border-b-4 border-border bg-card text-card-foreground hover:bg-accent active:translate-y-0.5 active:border-b-2',
    'aria-pressed:border-[color:var(--btn,var(--primary))] aria-pressed:border-b-[color:var(--btn-shadow,var(--primary-shadow))] aria-pressed:bg-[color:var(--btn,var(--primary))] aria-pressed:text-[color:var(--btn-fg,var(--primary-foreground))]',
    'aria-expanded:border-[color:var(--btn,var(--primary))] aria-expanded:border-b-[color:var(--btn-shadow,var(--primary-shadow))] aria-expanded:bg-[color:var(--btn,var(--primary))] aria-expanded:text-[color:var(--btn-fg,var(--primary-foreground))]',
  ].join(' '),
}

// Flat: no 3D base and no sinking.
const flat = 'shadow-none active:translate-y-0 active:border-b-2'

/** Classes of the text button. Also for other elements that should look like a button. */
export const buttonVariants = cva(
  `relative inline-flex cursor-pointer items-center justify-center rounded-2xl font-extrabold tracking-wide uppercase transition select-none disabled:cursor-default disabled:opacity-60 aria-disabled:pointer-events-none aria-disabled:opacity-60 ${focusRing}`,
  {
    variants: {
      variant,
      color: colorVars,
      size: {
        small: 'h-9 gap-1.5 px-3 text-xs',
        medium: 'h-11 gap-2 px-4 text-sm',
        large: 'h-13 gap-2.5 px-6 text-base',
      },
      fullWidth: { true: 'w-full' },
      disableElevation: { true: flat },
    },
    defaultVariants: { variant: 'primary', size: 'medium' },
  },
)

export const iconButtonVariants = cva(
  `relative inline-flex shrink-0 cursor-pointer items-center justify-center rounded-2xl transition disabled:cursor-default disabled:opacity-60 ${focusRing}`,
  {
    variants: {
      variant,
      color: colorVars,
      size: { small: 'size-9', medium: 'size-11', large: 'size-13' },
      // Negative margin so the icon lines up with the content edge, as in MUI.
      edge: { start: '-ml-3', end: '-mr-3' },
      disableElevation: { true: flat },
    },
    defaultVariants: { variant: 'ghost', size: 'medium' },
  },
)

type ButtonOwnProps = VariantProps<typeof buttonVariants> & {
  /** Element before the text. */
  startIcon?: ReactNode
  /** Element after the text. */
  endIcon?: ReactNode
  /** Shows the loading indicator and disables the button. */
  loading?: boolean
  /** Replaces the default spinner. */
  loadingIndicator?: ReactNode
  /** Where the indicator goes: over the text (`center`) or in place of `startIcon` / `endIcon`. */
  loadingPosition?: 'start' | 'end' | 'center'
  disabled?: boolean
  children?: ReactNode
}

type NativeButtonProps = Omit<ComponentProps<'button'>, 'color' | keyof ButtonOwnProps> & { href?: undefined }
type NativeLinkProps = Omit<ComponentProps<'a'>, 'color' | keyof ButtonOwnProps> & {
  /** Renders a link (`<a>`) that looks like the button. */
  href: string
}

export type ButtonProps = ButtonOwnProps & (NativeButtonProps | NativeLinkProps)

/** Defaults that a ButtonGroup gives the buttons inside it. A button's own props win. */
export type ButtonGroupDefaults = Pick<ButtonOwnProps, 'variant' | 'color' | 'size' | 'disableElevation' | 'disabled'>
export const ButtonGroupContext = createContext<ButtonGroupDefaults>({})

/** Button with text: 36, 44 (default) or 52px tall. With `href`, it renders a link. */
export function Button(props: ButtonProps) {
  const group = useContext(ButtonGroupContext)
  const {
    variant = group.variant,
    color = group.color,
    size = group.size,
    fullWidth,
    disableElevation = group.disableElevation,
    startIcon,
    endIcon,
    loading = false,
    loadingIndicator,
    loadingPosition = 'center',
    disabled = group.disabled ?? false,
    className,
    children,
    ...rest
  } = props
  const indicator = loadingIndicator ?? <Spinner size={size === 'small' ? 'small' : 'medium'} />
  const showStart = loading && loadingPosition === 'start' ? indicator : startIcon
  const showEnd = loading && loadingPosition === 'end' ? indicator : endIcon
  const centered = loading && loadingPosition === 'center'
  const content = (
    <>
      {showStart && <span className="inline-flex shrink-0">{showStart}</span>}
      {/* Centered loading keeps the text in place, transparent, so the button keeps its width and its accessible name. */}
      <span className={cn('inline-flex items-center', centered && 'opacity-0')}>{children}</span>
      {showEnd && <span className="inline-flex shrink-0">{showEnd}</span>}
      {centered && <span className="absolute inset-0 inline-flex items-center justify-center">{indicator}</span>}
    </>
  )
  const classes = cn(buttonVariants({ variant, color, size, fullWidth, disableElevation }), className)

  if (rest.href !== undefined) {
    const { href, ...link } = rest as NativeLinkProps
    const inactive = disabled || loading
    return (
      <a
        {...link}
        href={inactive ? undefined : href}
        aria-disabled={inactive || undefined}
        aria-busy={loading || undefined}
        tabIndex={inactive ? -1 : link.tabIndex}
        className={classes}
      >
        {content}
      </a>
    )
  }

  const { type = 'button', ...button } = rest as NativeButtonProps
  return (
    <button {...button} type={type} disabled={disabled || loading} aria-busy={loading || undefined} className={classes}>
      {content}
    </button>
  )
}

export type IconButtonProps = Omit<ComponentProps<'button'>, 'children' | 'color'> &
  VariantProps<typeof iconButtonVariants> & {
    /** Accessible name and native tooltip: the button only shows the icon. */
    label: string
    icon: ReactNode
    /** Shows the loading indicator in place of the icon and disables the button. */
    loading?: boolean
    loadingIndicator?: ReactNode
  }

/** Icon-only button: 36, 44 (default, the minimum comfortable touch target) or 52px square. */
export function IconButton({
  label,
  icon,
  variant: ownVariant,
  color: ownColor,
  size: ownSize,
  edge,
  disableElevation: ownDisableElevation,
  loading = false,
  loadingIndicator,
  disabled: ownDisabled,
  type = 'button',
  className,
  ...props
}: IconButtonProps) {
  const group = useContext(ButtonGroupContext)
  const variant = ownVariant ?? group.variant
  const color = ownColor ?? group.color
  const size = ownSize ?? group.size
  const disableElevation = ownDisableElevation ?? group.disableElevation
  const disabled = ownDisabled ?? group.disabled
  return (
    <button
      type={type}
      aria-label={label}
      title={label}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={cn(iconButtonVariants({ variant, color, size, edge, disableElevation }), className)}
      {...props}
    >
      {loading ? (loadingIndicator ?? <Spinner size={size === 'small' ? 'small' : 'medium'} />) : icon}
    </button>
  )
}
