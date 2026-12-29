import { type ReactNode, useEffect, useId, useLayoutEffect, useRef, useState } from 'react'
import { usePrefersReducedMotion } from '../../hooks/use-prefers-reduced-motion'
import { useHotkey } from '../../hooks/use-hotkey'
import { cn } from '../../lib/utils'
import { Button, IconButton } from './button'
import { Popper, type Placement } from './popper'
import { Portal } from './portal'

const CloseIcon = () => (
  <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.75} strokeLinecap="round" className="size-4">
    <path d="M6 6l12 12M18 6L6 18" />
  </svg>
)

/** Focuses what `find` returns as soon as it exists (floating layers fill their portal a frame or two late). */
function focusSoon(find: () => HTMLElement | null | undefined) {
  let tries = 0
  let frame = 0
  const attempt = () => {
    const element = find()
    if (element) element.focus()
    else if (tries++ < 10) frame = requestAnimationFrame(attempt)
  }
  frame = requestAnimationFrame(attempt)
  return () => cancelAnimationFrame(frame)
}

export type TourStep = {
  /** The element to point at: the element itself or a function that finds it. Leave it out for a centred step. */
  target?: HTMLElement | null | (() => HTMLElement | null)
  title: ReactNode
  description?: ReactNode
  /** Side of the target the card goes on. */
  placement?: Placement
}

export type TourCloseReason = 'escapeKeyDown' | 'closeButton' | 'finish'

export type TourProps = {
  open: boolean
  onClose: (reason: TourCloseReason) => void
  steps: readonly TourStep[]
  /** The current step, when you keep it yourself (with `onChange`). */
  current?: number
  onChange?: (step: number) => void
  /** Dims the page around the target. */
  mask?: boolean
  /** Space around the target inside the spotlight, in px. */
  padding?: number
  nextText?: string
  prevText?: string
  finishText?: string
  closeLabel?: string
  /** "2 of 4", read by screen readers and shown with the dots. */
  stepLabel?: (step: number, total: number) => string
  className?: string
}

const resolve = (target: TourStep['target']) => (typeof target === 'function' ? target() : (target ?? null))

/** The target's box on screen, kept up to date on scroll, resize and size changes. */
function useRect(element: HTMLElement | null) {
  const [rect, setRect] = useState<DOMRect | null>(null)
  useLayoutEffect(() => {
    if (!element) {
      setRect(null)
      return
    }
    const update = () => setRect(element.getBoundingClientRect())
    update()
    window.addEventListener('scroll', update, true)
    window.addEventListener('resize', update)
    const observer = new ResizeObserver(update)
    observer.observe(element)
    return () => {
      window.removeEventListener('scroll', update, true)
      window.removeEventListener('resize', update)
      observer.disconnect()
    }
  }, [element])
  return rect
}

/**
 * A guided tour of a screen: step by step, it highlights an element in a spotlight and explains it in a card next to
 * it, with Back, Next and Finish. The page behind is dimmed and cannot be clicked. The focus moves into the card and
 * stays there; ← and → change steps, Esc ends the tour, and the focus goes back where it was.
 */
export function Tour({
  open,
  onClose,
  steps,
  current: currentProp,
  onChange,
  mask = true,
  padding = 6,
  nextText = 'Next',
  prevText = 'Back',
  finishText = 'Finish',
  closeLabel = 'Close the tour',
  stepLabel = (step, total) => `${step} of ${total}`,
  className,
}: TourProps) {
  const reducedMotion = usePrefersReducedMotion()
  const id = useId()
  const [currentState, setCurrentState] = useState(0)
  const current = Math.min(currentProp ?? currentState, steps.length - 1)
  const step = steps[current]
  const [target, setTarget] = useState<HTMLElement | null>(null)
  const rect = useRect(open ? target : null)
  const cardRef = useRef<HTMLDivElement>(null)
  const onCloseRef = useRef(onClose)
  onCloseRef.current = onClose

  const go = (next: number) => {
    if (next < 0 || next >= steps.length) return
    if (currentProp === undefined) setCurrentState(next)
    onChange?.(next)
  }
  const last = current === steps.length - 1

  // Find the step's target and bring it into view.
  useEffect(() => {
    if (!open || !step) return
    const element = resolve(step.target)
    setTarget(element)
    element?.scrollIntoView({ block: 'center', inline: 'nearest', behavior: reducedMotion ? 'auto' : 'smooth' })
  }, [open, step, reducedMotion])

  // Focus: into the card on open and on each step, back where it was on close.
  useEffect(() => {
    if (!open) return
    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null
    return () => {
      if (opener?.isConnected) opener.focus()
    }
  }, [open])
  useEffect(() => {
    if (!open) return
    return focusSoon(() => cardRef.current?.querySelector<HTMLElement>('[data-tour-primary]'))
  }, [open, current, target])

  // preventDefault: Esc ends only the tour, not a dialog the target is in.
  useHotkey('escape', () => onCloseRef.current('escapeKeyDown'), { enabled: open, enableInFields: true })

  if (!open || !step) return null

  const card = (
    <div
      ref={cardRef}
      role="dialog"
      aria-modal="true"
      aria-labelledby={`${id}-title`}
      aria-describedby={step.description ? `${id}-description` : undefined}
      onKeyDown={(event) => {
        if (event.key === 'ArrowRight' && !last) go(current + 1)
        else if (event.key === 'ArrowLeft') go(current - 1)
        else if (event.key === 'Tab') {
          // Keep the focus inside the card.
          const focusable = [...(cardRef.current?.querySelectorAll<HTMLElement>('button:not(:disabled), [href]') ?? [])]
          const first = focusable[0]
          const final = focusable[focusable.length - 1]
          if (event.shiftKey && document.activeElement === first) {
            event.preventDefault()
            final?.focus()
          } else if (!event.shiftKey && document.activeElement === final) {
            event.preventDefault()
            first?.focus()
          }
        }
      }}
      className={cn(
        'w-80 max-w-[calc(100vw-1rem)] rounded-2xl border-2 border-b-4 border-border bg-popover p-4 text-popover-foreground shadow-md',
        className,
      )}
    >
      <div className="flex items-start gap-2">
        <h2 id={`${id}-title`} className="m-0 min-w-0 flex-1 text-lg font-bold">
          {step.title}
        </h2>
        <IconButton label={closeLabel} icon={<CloseIcon />} size="small" className="-mt-1 -mr-2" onClick={() => onClose('closeButton')} />
      </div>
      {step.description && (
        <div id={`${id}-description`} className="mt-1 text-sm text-muted-foreground">
          {step.description}
        </div>
      )}
      <div className="mt-4 flex items-center gap-2">
        <div className="flex flex-1 items-center gap-1" aria-label={stepLabel(current + 1, steps.length)} role="img">
          {steps.map((_, index) => (
            <span
              key={index}
              className={cn(
                'h-2 rounded-full transition-all motion-reduce:transition-none',
                index === current ? 'w-5 bg-primary' : 'w-2 bg-muted-foreground/30',
              )}
            />
          ))}
        </div>
        {current > 0 && (
          <Button size="small" variant="secondary" onClick={() => go(current - 1)}>
            {prevText}
          </Button>
        )}
        <Button size="small" data-tour-primary="" onClick={() => (last ? onClose('finish') : go(current + 1))}>
          {last ? finishText : nextText}
        </Button>
      </div>
    </div>
  )

  const hole = rect && {
    top: rect.top - padding,
    left: rect.left - padding,
    width: rect.width + padding * 2,
    height: rect.height + padding * 2,
  }

  return (
    // A target inside a modal <dialog> takes the tour into the dialog: the page around it is inert and behind it.
    <Portal container={target?.closest('dialog')}>
      {/* Blocks the page; the spotlight is a hole cut by a huge shadow around the target. */}
      <div aria-hidden="true" className="fixed inset-0 z-50">
        {hole ? (
          <div
            className={cn(
              'absolute rounded-2xl transition-all duration-300 ease-out motion-reduce:transition-none',
              mask ? 'shadow-[0_0_0_9999px_rgb(0_0_0/0.5)]' : 'ring-2 ring-primary',
            )}
            style={hole}
          />
        ) : (
          mask && <div className="absolute inset-0 bg-black/50" />
        )}
      </div>
      {target ? (
        <Popper open anchorEl={target} placement={step.placement ?? 'bottom'} offset={padding + 10} className="z-50">
          {card}
        </Popper>
      ) : (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">{card}</div>
      )}
    </Portal>
  )
}
