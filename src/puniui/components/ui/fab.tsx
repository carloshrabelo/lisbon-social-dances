import { type ComponentProps, type ReactNode, type RefObject, useEffect, useState } from 'react'
import { usePrefersReducedMotion } from '../../hooks/use-prefers-reduced-motion'
import { cn } from '../../lib/utils'
import { buttonVariants, colorVars } from './button'
import { usePresence } from '../../hooks/use-presence'
import { useLabelTooltip } from './tooltip'

export type FabProps = Omit<ComponentProps<'button'>, 'color' | 'children'> & {
  /** Accessible name and tooltip of a round button; the visible text of an extended one. The badge is added to the name. */
  label: string
  icon: ReactNode
  /** Round with only the icon (default), or a pill with the icon and the label. */
  variant?: 'circular' | 'extended'
  /** `default` is the white secondary look; the others fill the button with the colour. */
  color?: 'default' | keyof typeof colorVars
  size?: 'small' | 'medium' | 'large'
  /** A small counter on the corner, e.g. how many filters are on. It is part of the name: "Filters, 3". */
  badge?: ReactNode
  /** What screen readers hear for the badge instead of its text, e.g. "3 on" for a badge showing 3. */
  badgeLabel?: string
}

const circular = { small: 'size-10 p-0', medium: 'size-14 p-0', large: 'size-16 p-0' }
const extended = { small: 'h-10 px-4 text-xs', medium: 'h-12 px-5 text-sm', large: 'h-14 px-6 text-base' }

/**
 * Floating action button: the main action of a screen, in a round 3D button with a soft shadow, since it floats over
 * the content. Place it yourself (e.g. `fixed`), or let FabBar do it.
 */
export function Fab({
  label,
  icon,
  variant = 'circular',
  color = 'primary',
  size = 'medium',
  badge,
  badgeLabel,
  type = 'button',
  className,
  ...own
}: FabProps) {
  const round = variant === 'circular'
  const { props, tooltip } = useLabelTooltip(round ? label : undefined, own)
  const plain = color === 'default'
  return (
    <button
      type={type}
      className={cn(
        buttonVariants({ variant: plain ? 'secondary' : 'primary', color: plain ? undefined : color }),
        'rounded-full',
        plain
          ? 'shadow-[0_4px_0_var(--border),0_8px_20px_rgb(0_0_0/0.18)]'
          : 'shadow-[0_4px_0_var(--btn-shadow,var(--primary-shadow)),0_8px_20px_rgb(0_0_0/0.25)]',
        round ? circular[size] : extended[size],
        className,
      )}
      {...props}
    >
      <span className="inline-flex shrink-0">{icon}</span>
      {/* The name is the label then the badge, built from the content so the visible count is part of it. */}
      {round ? <span className="sr-only">{label}</span> : label}
      {badge !== undefined && (
        <>
          <span className="sr-only">, {badgeLabel}</span>
          <span
            aria-hidden={badgeLabel ? true : undefined}
            className="absolute -top-1 -right-1 inline-flex h-6 min-w-6 items-center justify-center rounded-full border-2 border-card bg-badge px-1 text-xs font-extrabold text-badge-foreground tabular-nums"
          >
            {badge}
          </span>
        </>
      )}
      {tooltip}
    </button>
  )
}

export type ScrollTopFabProps = Omit<FabProps, 'label' | 'icon' | 'onClick'> & {
  /** Accessible name and tooltip. */
  label?: string
  icon?: ReactNode
  /** How far the page must scroll, in pixels, before the button shows. */
  visibilityHeight?: number
  /** A scrolling element to watch and scroll, instead of the page. */
  target?: RefObject<HTMLElement | null>
}

const ArrowUpIcon = () => (
  <svg
    aria-hidden="true"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth={2.5}
    strokeLinecap="round"
    strokeLinejoin="round"
    className="size-6"
  >
    <path d="M12 19V5M5 12l7-7 7 7" />
  </svg>
)

/**
 * Back to top: a small FAB that pops in once the page has scrolled past `visibilityHeight`, and scrolls back up
 * (smoothly, unless the user asked for less motion). Place it yourself, e.g. `fixed right-4 bottom-4`.
 */
export function ScrollTopFab({
  label = 'Back to top',
  icon = <ArrowUpIcon />,
  visibilityHeight = 400,
  target,
  color = 'default',
  size = 'small',
  className,
  ...props
}: ScrollTopFabProps) {
  const reducedMotion = usePrefersReducedMotion()
  const [visible, setVisible] = useState(false)
  const { mounted, shown } = usePresence(visible, 200)

  useEffect(() => {
    const scroller: HTMLElement | Window = target?.current ?? window
    const update = () => setVisible((target?.current?.scrollTop ?? window.scrollY) > visibilityHeight)
    update()
    scroller.addEventListener('scroll', update, { passive: true })
    return () => scroller.removeEventListener('scroll', update)
  }, [target, visibilityHeight])

  if (!mounted) return null
  return (
    <Fab
      label={label}
      icon={icon}
      color={color}
      size={size}
      onClick={() => {
        ;(target?.current ?? window).scrollTo({ top: 0, behavior: reducedMotion ? 'auto' : 'smooth' })
      }}
      className={cn(
        'transition-[opacity,scale] duration-200 motion-reduce:transition-none',
        shown ? 'scale-100 opacity-100' : 'pointer-events-none scale-75 opacity-0',
        className,
      )}
      {...props}
    />
  )
}

export type FabGroupProps = {
  /** Accessible name of the group. */
  label: string
  /** `stacked`: separate buttons with space between them. `joined`: one pill holding every button. */
  variant?: 'stacked' | 'joined'
  orientation?: 'vertical' | 'horizontal'
  /** Fabs, usually round ones of the same size. */
  children: ReactNode
  className?: string
}

/**
 * A few floating buttons kept together, e.g. zoom in and out over a map. Place it yourself like a Fab. In a joined
 * group, give the Fabs `color="default"`.
 */
export function FabGroup({ label, variant = 'stacked', orientation = 'vertical', children, className }: FabGroupProps) {
  const vertical = orientation === 'vertical'
  return (
    <div
      role="group"
      aria-label={label}
      className={cn(
        'inline-flex',
        vertical ? 'flex-col' : 'flex-row',
        variant === 'stacked'
          ? 'gap-3'
          : [
              // One card-like pill: the buttons lose their own frame and shadow, with a line between them.
              'overflow-hidden rounded-full border-2 border-b-4 border-border bg-card shadow-[0_8px_20px_rgb(0_0_0/0.18)]',
              '[&>*]:rounded-none [&>*]:border-0 [&>*]:bg-transparent [&>*]:shadow-none [&>*:active]:translate-y-0',
              '[&>*:focus-visible]:-outline-offset-4',
              vertical ? '[&>*:not(:first-child)]:border-t-2' : '[&>*:not(:first-child)]:border-l-2',
              '[&>*:not(:first-child)]:border-border',
            ],
        className,
      )}
    >
      {children}
    </div>
  )
}
