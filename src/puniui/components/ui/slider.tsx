import { type CSSProperties, type ReactNode, useId } from 'react'
import { cn } from '../../lib/utils'
import { colorVars } from './button'
import type { ControlColor } from './checkbox'

export type SliderMark = { value: number; label?: ReactNode }

type Shared = {
  /** Name of the slider, shown above it. */
  label: ReactNode
  hideLabel?: boolean
  min?: number
  max?: number
  step?: number
  /** A dot at every step (`true`), or at the given values, optionally with a label under each. */
  marks?: boolean | readonly SliderMark[]
  /** The number over the knob: while it is used (`auto`, default), always (`on`) or never (`off`). */
  valueLabelDisplay?: 'auto' | 'on' | 'off'
  /** How a value is shown over the knob and next to the label, e.g. `(v) => \`€${v}\``. */
  formatValue?: (value: number) => string
  color?: ControlColor
  size?: 'small' | 'medium'
  disabled?: boolean
  className?: string
}

type Single = Shared & { value: number; onChange: (value: number) => void }
type Range = Shared & {
  /** Two values make a range with two knobs. */
  value: readonly [number, number]
  onChange: (value: [number, number]) => void
  /** Names of the two knobs for screen readers, after the label. */
  thumbLabels?: readonly [string, string]
}

export type SliderProps = Single | Range

const THUMB = { small: 16, medium: 20 }

// The knob, for WebKit/Blink and for Firefox. Written out in full so Tailwind can find the classes.
const input = cn(
  'absolute inset-x-0 m-0 h-full w-full cursor-pointer appearance-none bg-transparent outline-none disabled:cursor-not-allowed',
  '[&::-webkit-slider-runnable-track]:bg-transparent [&::-moz-range-track]:bg-transparent',
  '[&::-webkit-slider-thumb]:size-(--thumb) [&::-webkit-slider-thumb]:cursor-grab [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:border-[3px] [&::-webkit-slider-thumb]:border-solid',
  '[&::-webkit-slider-thumb]:border-[color:var(--btn)] [&::-webkit-slider-thumb]:bg-white [&::-webkit-slider-thumb]:shadow-[0_2px_0_var(--btn-shadow)] [&::-webkit-slider-thumb]:pointer-events-auto [&::-webkit-slider-thumb]:transition-transform',
  'hover:[&::-webkit-slider-thumb]:scale-110 active:[&::-webkit-slider-thumb]:cursor-grabbing',
  'focus-visible:[&::-webkit-slider-thumb]:outline-2 focus-visible:[&::-webkit-slider-thumb]:outline-offset-2 focus-visible:[&::-webkit-slider-thumb]:outline-ring focus-visible:[&::-webkit-slider-thumb]:outline-solid',
  '[&::-moz-range-thumb]:size-(--thumb) [&::-moz-range-thumb]:cursor-grab [&::-moz-range-thumb]:appearance-none [&::-moz-range-thumb]:rounded-full [&::-moz-range-thumb]:border-[3px] [&::-moz-range-thumb]:border-solid',
  '[&::-moz-range-thumb]:border-[color:var(--btn)] [&::-moz-range-thumb]:bg-white [&::-moz-range-thumb]:shadow-[0_2px_0_var(--btn-shadow)] [&::-moz-range-thumb]:pointer-events-auto [&::-moz-range-thumb]:transition-transform',
  'hover:[&::-moz-range-thumb]:scale-110 active:[&::-moz-range-thumb]:cursor-grabbing',
  'focus-visible:[&::-moz-range-thumb]:outline-2 focus-visible:[&::-moz-range-thumb]:outline-offset-2 focus-visible:[&::-moz-range-thumb]:outline-ring focus-visible:[&::-moz-range-thumb]:outline-solid',
)

/**
 * A value (or a range, with two values) picked by dragging along a track. Arrow keys move by `step`, PageUp/PageDown
 * by a tenth, Home/End to the ends, as with any native range input.
 */
export function Slider(props: SliderProps) {
  const {
    label,
    hideLabel,
    min = 0,
    max = 100,
    step = 1,
    marks,
    valueLabelDisplay = 'auto',
    formatValue = String,
    color = 'primary',
    size = 'medium',
    disabled,
    className,
  } = props
  const labelId = useId()
  const range = Array.isArray(props.value)
  const values: number[] = range ? [...(props.value as readonly [number, number])] : [props.value as number]
  const thumbSize = THUMB[size]
  const pct = (v: number) => ((v - min) / (max - min)) * 100
  // A native thumb travels between half its width from each end, not from 0 to 100% of the track.
  const at = (v: number) => `calc(${pct(v)}% + ${(0.5 - pct(v) / 100) * thumbSize}px)`
  const marksList: readonly SliderMark[] =
    marks === true ? Array.from({ length: Math.floor((max - min) / step) + 1 }, (_, i) => ({ value: min + i * step })) : marks || []
  const hasMarkLabels = marksList.some((mark) => mark.label !== undefined)
  const shown = values.map(formatValue).join(' – ')

  const change = (index: number, next: number) => {
    if (!range) return (props as Single).onChange(next)
    const [lo, hi] = values
    ;(props as Range).onChange(index === 0 ? [Math.min(next, hi), hi] : [lo, Math.max(next, lo)])
  }
  const thumbLabels = range ? ((props as Range).thumbLabels ?? ['minimum', 'maximum']) : []

  return (
    <div
      className={cn('flex w-full max-w-sm flex-col gap-1', disabled && 'opacity-60', colorVars[color], className)}
      style={{ '--thumb': `${thumbSize}px` } as CSSProperties}
    >
      <div className={cn('flex items-baseline justify-between gap-3 text-sm', hideLabel && 'sr-only')}>
        <span id={labelId} className="font-bold">
          {label}
        </span>
        <span aria-hidden="true" className="text-muted-foreground tabular-nums">
          {shown}
        </span>
      </div>
      <div className={cn('group relative flex h-11 items-center', hasMarkLabels && 'mb-5', valueLabelDisplay === 'on' && 'mt-5')}>
        <div
          className={cn('absolute inset-x-0 rounded-full bg-muted ring-2 ring-border ring-inset', size === 'small' ? 'h-1.5' : 'h-2.5')}
        />
        <div
          className={cn('absolute rounded-full bg-[color:var(--btn)]', size === 'small' ? 'h-1.5' : 'h-2.5')}
          style={{ left: range ? at(values[0]) : 0, right: `calc(100% - ${at(values[values.length - 1])})` }}
        />
        {marksList.map((mark) => {
          const inside = range ? mark.value >= values[0] && mark.value <= values[1] : mark.value <= values[0]
          return (
            <span key={mark.value} aria-hidden="true" className="absolute -translate-x-1/2" style={{ left: at(mark.value) }}>
              <span className={cn('block size-1 rounded-full', inside ? 'bg-[color:var(--btn-fg)]/70' : 'bg-muted-foreground/40')} />
              {mark.label !== undefined && (
                <span className="absolute top-5 left-1/2 -translate-x-1/2 text-xs whitespace-nowrap text-muted-foreground">
                  {mark.label}
                </span>
              )}
            </span>
          )
        })}
        {values.map((v, index) => (
          <input
            key={index}
            type="range"
            min={min}
            max={max}
            step={step}
            value={v}
            disabled={disabled}
            aria-labelledby={range ? undefined : labelId}
            aria-label={range ? `${typeof label === 'string' ? `${label}, ` : ''}${thumbLabels[index]}` : undefined}
            aria-valuetext={formatValue(v)}
            onChange={(event) => change(index, Number(event.target.value))}
            // Two knobs on one track: only the knobs take the pointer, so both can be grabbed. When they meet at
            // the top, the lower knob stays on top so it can still move down.
            className={cn(input, range && 'pointer-events-none', range && index === 0 && v > max - (max - min) / 10 && 'z-10')}
          />
        ))}
        {valueLabelDisplay !== 'off' &&
          values.map((v, index) => (
            <span
              key={index}
              aria-hidden="true"
              className={cn(
                'pointer-events-none absolute -top-6 -translate-x-1/2 rounded-lg bg-[color:var(--btn)] px-1.5 py-0.5 text-xs font-bold whitespace-nowrap text-[color:var(--btn-fg)] tabular-nums transition-opacity',
                valueLabelDisplay === 'auto' && 'opacity-0 group-focus-within:opacity-100 group-hover:opacity-100',
              )}
              style={{ left: at(v) }}
            >
              {formatValue(v)}
            </span>
          ))}
      </div>
    </div>
  )
}
