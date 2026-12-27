import { useMediaQuery } from './use-media-query'

/** The media query of the system setting that asks for less motion. */
export const REDUCED_MOTION_QUERY = '(prefers-reduced-motion: reduce)'

/**
 * Whether the user asked their system for less motion. Updates when they change the setting. On the server and during
 * hydration it is `false`, so animations start as designed and stop as soon as the browser answers.
 */
export function usePrefersReducedMotion(): boolean {
  return useMediaQuery(REDUCED_MOTION_QUERY)
}
