import { useEffect, useState } from 'react'
import { cn } from '../../lib/utils'

const lengthOf = (value: unknown) => (typeof value === 'string' || typeof value === 'number' ? String(value).length : 0)

type CharacterCountProps = {
  /** Id of the text input. */
  inputId: string
  /** Id of the text that describes the input. */
  id: string
  value: unknown
  defaultValue: unknown
  max?: number
  getText: (count: number, max?: number) => string
}

/**
 * The "12/200" under a TextField. Screen readers get it in words with the field's description, and hear it again, once
 * the typing stops, only when little room is left: a count on every key would talk over the user.
 */
export function CharacterCount({ inputId, id, value, defaultValue, max, getText }: CharacterCountProps) {
  const [typed, setTyped] = useState(() => lengthOf(defaultValue))
  const controlled = value !== undefined
  const count = controlled ? lengthOf(value) : typed

  // An uncontrolled field keeps its own text, so read it from the page. On the document, after React's own handlers:
  // a mask has already formatted the text by then.
  useEffect(() => {
    if (controlled) return
    const read = () => {
      const input = document.getElementById(inputId) as HTMLInputElement | HTMLTextAreaElement | null
      if (input) setTyped(input.value.length)
      return input
    }
    let timer = 0
    const onInput = (event: Event) => (event.target as Element).id === inputId && read()
    // The form empties its fields after the event.
    const onReset = () => {
      timer = window.setTimeout(read)
    }
    read()
    document.addEventListener('input', onInput)
    document.addEventListener('reset', onReset)
    return () => {
      window.clearTimeout(timer)
      document.removeEventListener('input', onInput)
      document.removeEventListener('reset', onReset)
    }
  }, [controlled, inputId])

  const text = getText(count, max)
  const near = max !== undefined && count >= max * 0.9
  const [announced, setAnnounced] = useState('')
  useEffect(() => {
    const focused = document.activeElement?.id === inputId
    const timer = window.setTimeout(() => setAnnounced(near && focused ? text : ''), 1000)
    return () => window.clearTimeout(timer)
  }, [near, text, inputId])

  return (
    <span className="shrink-0 text-xs tabular-nums">
      <span
        aria-hidden="true"
        className={cn(max !== undefined && count > max ? 'font-bold text-destructive-ink' : near ? 'font-bold' : 'text-muted-foreground')}
      >
        {max === undefined ? count : `${count}/${max}`}
      </span>
      {/* `hidden` still describes the field, and is not read a second time while browsing. */}
      <span id={id} hidden>
        {text}
      </span>
      <span role="status" className="sr-only">
        {announced}
      </span>
    </span>
  )
}
