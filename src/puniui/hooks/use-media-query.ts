import { useCallback, useSyncExternalStore } from 'react'

export type UseMediaQueryOptions = {
  /** The value on the server and during hydration, before the browser can be asked. Default: `false`. */
  defaultValue?: boolean
}

/** Whether the media query matches now. Updates when it changes. */
export function useMediaQuery(query: string, { defaultValue = false }: UseMediaQueryOptions = {}): boolean {
  const subscribe = useCallback(
    (onChange: () => void) => {
      const media = window.matchMedia(query)
      media.addEventListener('change', onChange)
      return () => media.removeEventListener('change', onChange)
    },
    [query],
  )
  return useSyncExternalStore(
    subscribe,
    () => window.matchMedia(query).matches,
    () => defaultValue,
  )
}

/** Tailwind's `xl` breakpoint (1280px). */
export const XL_QUERY = '(min-width: 80rem)'
