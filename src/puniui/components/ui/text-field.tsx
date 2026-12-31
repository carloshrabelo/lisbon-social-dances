import {
  type ChangeEvent,
  type CSSProperties,
  type InputHTMLAttributes,
  type KeyboardEvent,
  type ReactNode,
  type Ref,
  type RefObject,
  type TextareaHTMLAttributes,
  useCallback,
  useId,
  useLayoutEffect,
  useRef,
  useState,
} from 'react'
import { applyMaskedEdit, formatMasked, isNumericMask, type Mask, unmask } from '../../lib/mask'
import { cn } from '../../lib/utils'
import { CharacterCount } from './character-count'
import { bareInput, Field, type FieldOwnProps, inputBoxVariants } from './field'
import { LabelledButton } from './tooltip'

type Shared = FieldOwnProps & {
  size?: 'small' | 'medium'
  /** Element before the text, such as an icon or a unit. */
  startAdornment?: ReactNode
  /** Element after the text, such as a unit or an icon button. */
  endAdornment?: ReactNode
  /** Classes of the outer element (label, box and helper text). */
  className?: string
  /** Classes of the box around the input. */
  inputClassName?: string
  /**
   * The label sits inside the field, like a placeholder, and moves up when the field has focus or a value. A
   * `placeholder` then only shows while the field has focus.
   */
  floatingLabel?: boolean
  /** Shows how many characters the field has, out of `maxLength` when it is set: "12/200". */
  showCount?: boolean
  /** The count in words, for screen readers. For translation. */
  getCountText?: (count: number, max?: number) => string
}

type SingleLine = Shared &
  Omit<InputHTMLAttributes<HTMLInputElement>, 'size' | 'children' | 'className'> & {
    multiline?: false
    /**
     * A search field: Enter and a search button at the end call it with the text. The input gets `type="search"`
     * unless you set another type.
     */
    onSearch?: (value: string) => void
    /** Accessible name of the search button. */
    searchLabel?: string
    /** With `type="password"`, a button that shows and hides the password (default). */
    passwordToggle?: boolean
    /** Accessible name of the password button, which is pressed while the password shows. For translation. */
    showPasswordLabel?: string
    /**
     * Formats the text as it is typed: `9` takes a digit, `A` a letter, `*` either, and the rest is written by the
     * mask, e.g. "(99) 99999-9999". A function picks the pattern from the raw text. `onChange` then sees the
     * formatted value, and `onValueChange` also gets the raw one.
     */
    mask?: Mask
    /** With `mask`: called on every change with the raw text (without the mask's characters) and the formatted one. */
    onValueChange?: (raw: string, formatted: string) => void
  }
type MultiLine = Shared &
  Omit<TextareaHTMLAttributes<HTMLTextAreaElement>, 'children' | 'className'> & {
    /** A `<textarea>`: one the user can resize, or one that grows with its text with `minRows` or `maxRows`. */
    multiline: true
    /** Starting height in lines, for a textarea the user can resize. */
    rows?: number
    /** Grows with the text, from this many lines (2 when only `maxRows` is set). */
    minRows?: number
    /** Grows with the text up to this many lines, then scrolls. No limit when only `minRows` is set. */
    maxRows?: number
    ref?: Ref<HTMLTextAreaElement>
  }

export type TextFieldProps = SingleLine | MultiLine

type Native<T> = Omit<T, keyof Shared | 'id'>
const withoutMultiline = <T extends { multiline?: boolean }>({ multiline: _, ...props }: T) => props

const iconClass = 'size-5'
const EyeIcon = ({ crossed }: { crossed: boolean }) => (
  <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" className={iconClass}>
    <path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z" />
    <circle cx="12" cy="12" r="3" />
    {crossed && <path d="M4 4l16 16" />}
  </svg>
)
const SearchIcon = () => (
  <svg
    aria-hidden="true"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth={2.25}
    strokeLinecap="round"
    className={iconClass}
  >
    <circle cx="11" cy="11" r="7" />
    <path d="M20 20l-3.5-3.5" />
  </svg>
)
// The floating label: inside the box, over the text, and up and smaller while the input (its `peer`) has focus or a
// value. A field always has a placeholder (a space if none is given) so that `:placeholder-shown` means "empty".
const floatingInput = 'peer placeholder:text-transparent focus:placeholder:text-muted-foreground'
function floatingLabelClass(size: 'small' | 'medium', multiline: boolean, error: boolean) {
  return cn(
    'pointer-events-none absolute left-0 max-w-full origin-left truncate text-muted-foreground transition-[top,translate,font-size] duration-150 ease-out motion-reduce:transition-none',
    multiline ? 'top-3' : 'top-1/2 -translate-y-1/2',
    size === 'small' ? 'text-sm' : 'text-base',
    'peer-focus:translate-y-0 peer-focus:font-bold peer-[:not(:placeholder-shown)]:translate-y-0 peer-[:not(:placeholder-shown)]:font-bold',
    size === 'small'
      ? 'peer-focus:top-1 peer-focus:text-[11px] peer-[:not(:placeholder-shown)]:top-1 peer-[:not(:placeholder-shown)]:text-[11px]'
      : 'peer-focus:top-1.5 peer-focus:text-xs peer-[:not(:placeholder-shown)]:top-1.5 peer-[:not(:placeholder-shown)]:text-xs',
    error ? 'text-destructive-ink peer-focus:text-destructive-ink' : 'peer-focus:text-primary-ink',
  )
}
function FloatingWrap({
  label,
  htmlFor,
  required,
  className,
  children,
}: {
  label: ReactNode
  htmlFor: string
  required?: boolean
  className: string
  children: ReactNode
}) {
  return (
    <div className="relative flex min-w-0 flex-1 self-stretch">
      {children}
      <label htmlFor={htmlFor} className={className}>
        {label}
        {required && (
          <span aria-hidden="true" className="ml-0.5 text-destructive-ink">
            *
          </span>
        )}
      </label>
    </div>
  )
}

const inlineButton =
  'inline-flex size-8 shrink-0 cursor-pointer items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-accent hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring disabled:cursor-default disabled:opacity-60 -mr-1.5'

/**
 * Text input with a label, adornments and helper text. With `multiline`, a textarea, which can grow with its text. A password field gets a button
 * that shows the password, and `onSearch` makes a search field.
 */
export function TextField(props: TextFieldProps) {
  const [revealed, setRevealed] = useState(false)
  const inputRef = useRef<HTMLInputElement>(null)
  const autoId = useId()
  const {
    label,
    hideLabel,
    helperText,
    error = false,
    required,
    fullWidth,
    size = 'medium',
    startAdornment,
    endAdornment,
    className,
    inputClassName,
    floatingLabel = false,
    showCount = false,
    getCountText = (count, max) => (max === undefined ? `${count} characters` : `${count} of ${max} characters`),
    id = autoId,
    ...rest
  } = props
  const countId = `${id}-count`
  const floating = floatingLabel && label !== undefined && !hideLabel
  return (
    <Field
      id={id}
      label={floating ? undefined : label}
      hideLabel={hideLabel}
      helperText={helperText}
      error={error}
      required={required}
      fullWidth={fullWidth}
      className={className}
      helperEnd={
        showCount && (
          <CharacterCount
            id={countId}
            inputId={id}
            value={rest.value}
            defaultValue={rest.defaultValue}
            max={rest.maxLength}
            getText={getCountText}
          />
        )
      }
    >
      {({ id: inputId, describedBy }) => {
        const common = {
          id: inputId,
          required,
          'aria-invalid': error || undefined,
          'aria-describedby': cn(describedBy, showCount && countId, rest['aria-describedby']) || undefined,
          ...(floating && { placeholder: rest.placeholder || ' ' }),
        }
        const labelClass = floatingLabelClass(size, !!rest.multiline, error)
        return (
          <div
            className={cn(
              inputBoxVariants({ size, error }),
              rest.multiline && 'items-start',
              floating && (size === 'small' ? 'min-h-12' : 'min-h-14'),
              inputClassName,
            )}
          >
            {startAdornment && <span className="inline-flex shrink-0 items-center text-muted-foreground">{startAdornment}</span>}
            {rest.multiline ? (
              floating ? (
                <FloatingWrap label={label} htmlFor={inputId} required={required} className={labelClass}>
                  <MultiLineInput {...withoutMultiline(rest as Native<MultiLine>)} {...common} floating />
                </FloatingWrap>
              ) : (
                <MultiLineInput {...withoutMultiline(rest as Native<MultiLine>)} {...common} />
              )
            ) : (
              <SingleLineInput
                props={withoutMultiline(rest as Native<SingleLine>)}
                common={common}
                inputRef={inputRef}
                revealed={revealed}
                onReveal={() => setRevealed(!revealed)}
                endAdornment={endAdornment}
                floating={floating ? { label, required, className: labelClass, small: size === 'small' } : undefined}
              />
            )}
            {(rest.multiline || !needsOwnEnd(rest as Native<SingleLine>)) && endAdornment && (
              <span className="inline-flex shrink-0 items-center text-muted-foreground">{endAdornment}</span>
            )}
          </div>
        )
      }}
    </Field>
  )
}

/** Whether the browser sizes a textarea to its content by itself (`field-sizing: content`). */
const fieldSizing = typeof CSS !== 'undefined' && CSS.supports('field-sizing', 'content')

/**
 * The textarea. With `minRows` or `maxRows` it grows with its text: with CSS `field-sizing: content` where the browser
 * has it, and by measuring the text elsewhere.
 */
function MultiLineInput({
  minRows,
  maxRows,
  rows = 3,
  floating = false,
  ref,
  style,
  onInput,
  ...props
}: Omit<Native<MultiLine>, 'multiline'> & { floating?: boolean }) {
  const grows = minRows !== undefined || maxRows !== undefined
  const min = minRows ?? Math.min(2, maxRows ?? 2)
  const inner = useRef<HTMLTextAreaElement | null>(null)
  const setRef = (element: HTMLTextAreaElement | null) => {
    inner.current = element
    if (typeof ref === 'function') ref(element)
    else if (ref) ref.current = element
  }

  // Without `field-sizing`: the height that fits the text, within the limits.
  const resize = useCallback(() => {
    const element = inner.current
    if (!grows || fieldSizing || !element) return
    const computed = getComputedStyle(element)
    const line = parseFloat(computed.lineHeight) || parseFloat(computed.fontSize) * 1.5
    const padding = parseFloat(computed.paddingTop) + parseFloat(computed.paddingBottom)
    const tallest = maxRows ? maxRows * line + padding : Number.POSITIVE_INFINITY
    element.style.height = 'auto'
    const content = element.scrollHeight
    element.style.height = `${Math.min(tallest, Math.max(min * line + padding, content))}px`
    element.style.overflowY = content > tallest ? 'auto' : 'hidden'
  }, [grows, min, maxRows])
  useLayoutEffect(resize, [resize, props.value])

  // `lh` is the textarea's own line height; the rest is its vertical padding, taller under a floating label.
  const padding = floating ? '2rem' : '1rem'
  const limits = {
    fieldSizing: 'content',
    minHeight: `calc(${min}lh + ${padding})`,
    maxHeight: maxRows ? `calc(${maxRows}lh + ${padding})` : undefined,
  } as CSSProperties
  return (
    <textarea
      {...props}
      ref={setRef}
      rows={grows ? min : rows}
      onInput={(event) => {
        resize()
        onInput?.(event)
      }}
      style={{ ...(grows && fieldSizing ? limits : undefined), ...style }}
      className={cn(bareInput, floating && floatingInput, grows ? 'resize-none' : 'min-h-16 resize-y', floating && 'w-full pt-6')}
    />
  )
}

const needsOwnEnd = (props: Native<SingleLine>) => !!props.onSearch || (props.type === 'password' && props.passwordToggle !== false)

function SingleLineInput({
  props,
  common,
  inputRef,
  revealed,
  onReveal,
  endAdornment,
  floating,
}: {
  floating?: { label: ReactNode; required?: boolean; className: string; small: boolean }
  props: Omit<Native<SingleLine>, 'multiline'>
  common: Record<string, unknown>
  inputRef: RefObject<HTMLInputElement | null>
  revealed: boolean
  onReveal: () => void
  endAdornment?: ReactNode
}) {
  const {
    onSearch,
    searchLabel = 'Search',
    passwordToggle = true,
    showPasswordLabel = 'Show password',
    type,
    onKeyDown,
    mask,
    onValueChange,
    onChange,
    value,
    defaultValue,
    inputMode,
    ...inputProps
  } = props
  const password = type === 'password' && passwordToggle
  // With a mask, the given value is shown formatted, and each change is formatted before anyone sees it.
  const asText = (text: unknown) =>
    typeof text === 'string' || typeof text === 'number' ? String(text) : Array.isArray(text) ? text.join(',') : ''
  const format = (text: unknown) => (mask && text != null ? formatMasked(mask, unmask(mask, asText(text))) : text)
  const shownValue = format(value) as typeof value
  const lastValue = useRef(asText(shownValue ?? format(defaultValue)))
  if (shownValue !== undefined) lastValue.current = asText(shownValue)
  const handleChange = (event: ChangeEvent<HTMLInputElement>) => {
    if (mask) {
      const input = event.currentTarget
      const inputType = (event.nativeEvent as InputEvent).inputType ?? ''
      const edit = applyMaskedEdit(
        mask,
        lastValue.current,
        input.value,
        input.selectionStart ?? input.value.length,
        inputType === 'deleteContentBackward',
      )
      input.value = edit.value
      if (document.activeElement === input) input.setSelectionRange(edit.caret, edit.caret)
      lastValue.current = edit.value
      onValueChange?.(edit.raw, edit.value)
    }
    onChange?.(event)
  }
  const search = () => onSearch?.(inputRef.current?.value ?? '')
  const input = (
    <input
      ref={inputRef}
      type={password && revealed ? 'text' : (type ?? (onSearch ? 'search' : undefined))}
      inputMode={inputMode ?? (mask && isNumericMask(mask) ? 'numeric' : undefined)}
      value={shownValue}
      defaultValue={format(defaultValue) as typeof defaultValue}
      onChange={handleChange}
      {...inputProps}
      {...common}
      onKeyDown={(event: KeyboardEvent<HTMLInputElement>) => {
        onKeyDown?.(event)
        if (onSearch && event.key === 'Enter' && !event.defaultPrevented) {
          event.preventDefault()
          search()
        }
      }}
      className={cn(
        bareInput,
        onSearch && '[&::-webkit-search-cancel-button]:cursor-pointer',
        floating && cn(floatingInput, 'w-full pb-1.5', floating.small ? 'pt-4' : 'pt-5'),
      )}
    />
  )
  return (
    <>
      {floating ? (
        <FloatingWrap label={floating.label} htmlFor={common.id as string} required={floating.required} className={floating.className}>
          {input}
        </FloatingWrap>
      ) : (
        input
      )}
      {endAdornment && (password || onSearch) && (
        <span className="inline-flex shrink-0 items-center text-muted-foreground">{endAdornment}</span>
      )}
      {password && (
        // Not a toggle of the form: the button only changes how the field shows its text.
        <LabelledButton
          label={showPasswordLabel}
          aria-pressed={revealed}
          aria-controls={common.id as string}
          disabled={inputProps.disabled}
          onClick={onReveal}
          className={inlineButton}
        >
          <EyeIcon crossed={revealed} />
        </LabelledButton>
      )}
      {onSearch && (
        <LabelledButton label={searchLabel} disabled={inputProps.disabled} onClick={search} className={inlineButton}>
          <SearchIcon />
        </LabelledButton>
      )}
    </>
  )
}
