import { type SetStateAction, useCallback, useRef, useState } from 'react'
import { useLatest } from './use-latest'

export type UseControllableStateOptions<T> = {
  /** The controlled value. Leave it `undefined` to let the hook keep the state. */
  value?: T
  /** The first value when uncontrolled. */
  defaultValue: T
  /** Called with every new value, controlled or not. Not called when the value does not change. */
  onChange?: (value: T) => void
}

/**
 * State that the owner can control (`value` + `onChange`) or leave to the component (`defaultValue`), the pattern of
 * every PuniUI input. Returns `[value, setValue]`; `setValue` takes a value or an updater, like `useState`.
 */
export function useControllableState<T>({ value, defaultValue, onChange }: UseControllableStateOptions<T>) {
  const [internal, setInternal] = useState(defaultValue)
  const controlled = value !== undefined
  const current = controlled ? value : internal
  const latest = useLatest({ current, controlled, onChange })
  // The newest value set in this tick, so two updaters in a row build on each other even when controlled.
  const pending = useRef(current)
  pending.current = current

  const setValue = useCallback(
    (next: SetStateAction<T>) => {
      const { controlled, onChange } = latest.current
      const resolved = typeof next === 'function' ? (next as (previous: T) => T)(pending.current) : next
      if (Object.is(resolved, pending.current)) return
      pending.current = resolved
      if (!controlled) setInternal(resolved)
      onChange?.(resolved)
    },
    [latest],
  )

  return [current, setValue] as const
}
