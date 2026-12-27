import { useInsertionEffect, useRef } from 'react'

/**
 * A ref that always holds the latest `value`. Read it in effects and event handlers to use the newest callback or
 * props without re-running the effect or re-adding a listener.
 */
export function useLatest<T>(value: T) {
  const ref = useRef(value)
  // Updated before any layout effect or event handler of this render runs.
  useInsertionEffect(() => {
    ref.current = value
  })
  return ref
}
