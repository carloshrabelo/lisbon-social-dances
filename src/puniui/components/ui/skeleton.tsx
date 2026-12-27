import { createContext, type CSSProperties, type HTMLAttributes, type ReactNode, useContext } from 'react'
import { cn } from '../../lib/utils'
import { VisuallyHidden } from './visually-hidden'

export type SkeletonVariant = 'rounded' | 'rectangular' | 'circular' | 'text' | 'button' | 'chip' | 'input'
export type SkeletonAnimation = 'pulse' | 'wave' | 'none'

// The animation of every skeleton inside, so a whole placeholder (or a SkeletonRegion) changes it in one place.
const AnimationContext = createContext<SkeletonAnimation | undefined>(undefined)

/** Sets the animation of the skeletons inside it, unless one sets its own. */
export function SkeletonAnimationProvider({ animation, children }: { animation: SkeletonAnimation; children: ReactNode }) {
  return <AnimationContext value={animation}>{children}</AnimationContext>
}

export type SkeletonProps = Omit<HTMLAttributes<HTMLDivElement>, 'children'> & {
  /**
   * The shape: `rounded` (default), `rectangular`, `circular` (avatars), `text` (lines, see `lines`), `button` (with
   * the 3D base of the buttons), `chip`, or `input` (a label line over a field).
   */
  variant?: SkeletonVariant
  /** `pulse` (default) fades in and out, `wave` sweeps a light across, `none` stays still. Off with reduced motion. */
  animation?: SkeletonAnimation
  /** Width, e.g. `120` (px) or `'60%'`. A `w-*` class works too. */
  width?: number | string
  /** Height, e.g. `40` (px). An `h-*` class works too. */
  height?: number | string
  /** `text`: how many lines; the last one is shorter. */
  lines?: number
  /** `circular`, `button`, `chip` and `input`: the size of the real component it stands in for. */
  size?: 'small' | 'medium' | 'large'
  /**
   * With children: while `true`, the children are hidden (but keep their size and place) under a skeleton of the same
   * size; when `false`, the children show as they are.
   */
  loading?: boolean
  children?: ReactNode
}

const shape: Record<SkeletonVariant, string> = {
  rounded: 'rounded-lg',
  rectangular: 'rounded-none',
  circular: 'rounded-full',
  text: 'h-3.5 rounded-full',
  button: 'rounded-xl border-b-4 border-neutral-foreground/15',
  chip: 'rounded-xl',
  input: 'rounded-xl',
}

const sizes = {
  circular: { small: 'size-8', medium: 'size-10', large: 'size-14' },
  button: { small: 'h-9 w-20', medium: 'h-11 w-28', large: 'h-13 w-36' },
  chip: { small: 'h-6 w-14', medium: 'h-7 w-16', large: 'h-8 w-20' },
  input: { small: 'h-9', medium: 'h-11', large: 'h-13' },
}

const px = (value: number | string | undefined) => (typeof value === 'number' ? `${value}px` : value)

type BlockProps = Omit<SkeletonProps, 'lines' | 'loading' | 'children' | 'size' | 'width' | 'height'>

/** One block: the shape, the colour and the animation. */
function Block({ variant = 'rounded', animation, className, ...props }: BlockProps) {
  return (
    <div
      aria-hidden="true"
      {...props}
      className={cn(
        'relative block shrink-0 overflow-hidden bg-neutral',
        animation === 'pulse' && 'animate-pulse motion-reduce:animate-none',
        shape[variant],
        className,
      )}
    >
      {animation === 'wave' && (
        // A light band crossing the block; it reuses the indeterminate progress keyframes (-100% to 250% of its width).
        <span className="absolute inset-y-0 left-0 w-2/5 animate-progress-indeterminate bg-linear-to-r from-transparent via-white/60 to-transparent motion-reduce:hidden dark:via-white/10" />
      )}
    </div>
  )
}

/**
 * A placeholder for content that is loading. Give it the size and shape of what it stands in for, so nothing moves when
 * the content arrives. It is hidden from screen readers: say "Loading…" once for the whole region (see SkeletonRegion).
 */
export function Skeleton({
  variant = 'rounded',
  animation,
  width,
  height,
  lines = 1,
  size = 'medium',
  loading,
  children,
  className,
  style,
  ...props
}: SkeletonProps) {
  const inherited = useContext(AnimationContext)
  const motion = animation ?? inherited ?? 'pulse'
  const box: CSSProperties = { width: px(width), height: px(height), ...style }

  // Wrapping real content: it keeps its size, hidden and out of reach, under one skeleton.
  if (children !== undefined) {
    if (!loading) return <>{children}</>
    return (
      <div aria-busy="true" {...props} className={cn('relative w-fit max-w-full', className)}>
        <div className="invisible" inert>
          {children}
        </div>
        <Block variant={variant} animation={motion} className="absolute inset-0 size-full" />
      </div>
    )
  }

  if (variant === 'text') {
    if (lines <= 1) return <Block variant="text" animation={motion} style={box} className={cn('w-full', className)} {...props} />
    return (
      <div aria-hidden="true" {...props} style={box} className={cn('flex w-full flex-col gap-2', className)}>
        {Array.from({ length: lines }, (_, index) => (
          <Block key={index} variant="text" animation={motion} className={index === lines - 1 ? 'w-3/5' : 'w-full'} />
        ))}
      </div>
    )
  }

  if (variant === 'input') {
    return (
      <div aria-hidden="true" {...props} style={{ width: px(width), ...style }} className={cn('flex w-full flex-col gap-2', className)}>
        <Block variant="text" animation={motion} className="h-3 w-24" />
        <div
          style={{ height: px(height) }}
          className={cn('flex items-center rounded-xl border-2 border-neutral bg-card px-3', sizes.input[size])}
        >
          <Block variant="text" animation={motion} className="h-3 w-2/5" />
        </div>
      </div>
    )
  }

  const sized = variant === 'circular' || variant === 'button' || variant === 'chip' ? sizes[variant][size] : undefined
  return <Block variant={variant} animation={motion} {...props} style={box} className={cn(sized, className)} />
}

export type SkeletonRegionProps = HTMLAttributes<HTMLDivElement> & {
  /** While `true`, shows `skeleton` and tells screen readers the region is loading. */
  loading: boolean
  /** The placeholder shown while loading. */
  skeleton: ReactNode
  /** Read by screen readers when loading starts. */
  loadingText?: string
  /** The animation of every skeleton inside. */
  animation?: SkeletonAnimation
  children: ReactNode
}

/**
 * A region that shows its skeleton while loading and its content after. It is marked `aria-busy` while loading and
 * says `loadingText` once through a polite live region, so the skeleton blocks themselves stay silent.
 */
export function SkeletonRegion({
  loading,
  skeleton,
  loadingText = 'Loading…',
  animation,
  children,
  className,
  ...props
}: SkeletonRegionProps) {
  const placeholder = animation ? <SkeletonAnimationProvider animation={animation}>{skeleton}</SkeletonAnimationProvider> : skeleton
  return (
    <div aria-busy={loading} {...props} className={className}>
      <VisuallyHidden role="status">{loading ? loadingText : ''}</VisuallyHidden>
      {loading ? placeholder : children}
    </div>
  )
}
