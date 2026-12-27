import { useEffect, useState } from 'react'

/**
 * Keeps something mounted while it animates out. `mounted` follows `open` at once on the way in and `duration` ms late
 * on the way out; `shown` turns on a frame after mounting (so the enter transition runs) and off at once on close.
 * With reduced motion, closing unmounts right away.
 */
export function usePresence(open: boolean, duration = 200) {
  const [mounted, setMounted] = useState(open)
  const [shown, setShown] = useState(false)
  if (open && !mounted) setMounted(true)

  useEffect(() => {
    if (open && mounted) {
      // Two frames: the first paints the hidden state, the second starts the transition.
      let frame = requestAnimationFrame(() => {
        frame = requestAnimationFrame(() => setShown(true))
      })
      return () => cancelAnimationFrame(frame)
    }
    if (!open && mounted) {
      setShown(false)
      const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
      const timer = window.setTimeout(() => setMounted(false), reduced ? 0 : duration)
      return () => window.clearTimeout(timer)
    }
  }, [open, mounted, duration])

  return { mounted, shown }
}
