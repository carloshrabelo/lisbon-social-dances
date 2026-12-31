import { cva, type VariantProps } from 'class-variance-authority'
import type { ComponentProps, HTMLAttributes, ReactNode } from 'react'
import { cn } from '../../lib/utils'

// A card with a CardActionArea inside is clickable: a darker border on hover and, with the 3D border, a press on click.
const hover = 'has-[[data-card-action]:hover]:border-muted-foreground/40'
const press = 'has-[[data-card-action]:active]:translate-y-0.5 has-[[data-card-action]:active]:border-b-2'

export const cardVariants = cva(
  'relative rounded-2xl text-card-foreground transition-[border-color,translate] motion-reduce:transition-none',
  {
    variants: {
      variant: {
        // Default surface: 2px border, thicker at the bottom.
        card: cn('border-2 border-b-4 border-border bg-card', hover, press),
        // Flat border, for dense lists and cards inside other surfaces.
        outlined: cn('border-2 border-border bg-card', hover),
        // No border, on the muted background: a group inside a card or a quiet block on the page.
        filled: 'bg-muted has-[[data-card-action]:hover]:bg-accent',
        // Floating panel (popover, map popup): the theme's only shadow, a soft one, because it sits over the content.
        panel: cn('border-2 border-b-4 border-border bg-card shadow-md', hover, press),
      },
      selected: {
        true: 'ring-2 ring-primary',
        false: '',
      },
      /** No inner space: a plain surface, e.g. around a table or a map. `CardMedia` needs the space. */
      disablePadding: { true: '', false: 'p-4' },
    },
    defaultVariants: { variant: 'card', selected: false, disablePadding: false },
  },
)

export type CardProps = HTMLAttributes<HTMLElement> &
  VariantProps<typeof cardVariants> & {
    as?: 'article' | 'section' | 'aside' | 'div' | 'form' | 'li'
  }

/**
 * Default surface: 2px border, thicker at the bottom, very rounded corners, no shadow. With a CardActionArea inside,
 * the whole card is clickable.
 */
export function Card({ as: Tag = 'div', variant, selected, disablePadding, className, ...props }: CardProps) {
  return <Tag className={cn(cardVariants({ variant, selected, disablePadding }), className)} {...props} />
}

export type CardHeaderProps = {
  title: ReactNode
  /** A second line under the title, e.g. a date. */
  subheader?: ReactNode
  /** On the left, e.g. an Avatar. */
  avatar?: ReactNode
  /** On the right, e.g. an IconButton with a menu. It stays clickable over a CardActionArea. */
  action?: ReactNode
  /** The title's element. */
  titleAs?: 'h2' | 'h3' | 'h4' | 'p'
  className?: string
}

/** Title row: an avatar, the title and a subheader, and an action on the right. */
export function CardHeader({ title, subheader, avatar, action, titleAs: Title = 'h3', className }: CardHeaderProps) {
  return (
    <div className={cn('flex items-center gap-3', className)}>
      {avatar && <div className="shrink-0">{avatar}</div>}
      <div className="min-w-0 flex-1">
        <Title className="m-0 truncate text-lg font-semibold">{title}</Title>
        {subheader && <p className="m-0 truncate text-sm text-muted-foreground">{subheader}</p>}
      </div>
      {action && <div className="relative z-10 -my-2 -mr-2 shrink-0">{action}</div>}
    </div>
  )
}

export type CardMediaProps = HTMLAttributes<HTMLDivElement> & {
  /** Picture to show. Leave it out to put your own element in the children. */
  src?: string
  /** Alt text of the picture; empty when it only decorates. */
  alt?: string
}

/**
 * A picture that bleeds to the card's edges. As the first child it fills the top, rounded like the card; as the last,
 * the bottom. Set the height with `className` (e.g. `h-40`).
 */
export function CardMedia({ src, alt = '', className, children, ...props }: CardMediaProps) {
  return (
    <div
      className={cn('-mx-4 overflow-hidden bg-muted first:-mt-4 first:rounded-t-[14px] last:-mb-4 last:rounded-b-[14px_12px]', className)}
      {...props}
    >
      {src ? <img src={src} alt={alt} className="size-full object-cover" /> : children}
    </div>
  )
}

/** Buttons at the bottom of the card. They stay clickable over a CardActionArea. */
export function CardActions({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return <div className={cn('relative z-10 flex flex-wrap items-center gap-2', className)} {...props} />
}

export type CardActionAreaProps = ({ href: string } & ComponentProps<'a'>) | ({ href?: undefined } & ComponentProps<'button'>)

const actionArea =
  'cursor-pointer text-left outline-none after:absolute after:inset-0 after:rounded-2xl focus-visible:after:outline-2 focus-visible:after:outline-offset-2 focus-visible:after:outline-ring'

/**
 * Makes the whole card clickable. Wrap the text that names the destination (usually the title): for screen readers
 * the link or button is that text, and for the pointer it stretches over the card. CardHeader actions and
 * CardActions stay on top and keep working.
 */
export function CardActionArea(props: CardActionAreaProps) {
  if (props.href !== undefined) {
    const { className, ...rest } = props
    return <a data-card-action="" className={cn(actionArea, 'text-inherit no-underline', className)} {...rest} />
  }
  const { className, type = 'button', ...rest } = props
  return <button data-card-action="" type={type} className={cn(actionArea, 'block w-full', className)} {...rest} />
}
