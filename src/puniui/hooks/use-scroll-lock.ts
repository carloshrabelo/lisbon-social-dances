import { useEffect } from 'react'

// Several overlays can lock at once (a drawer with a dialog inside): the page unlocks when the last one closes.
let locks = 0
let saved: { overflow: string; paddingRight: string } | null = null

/**
 * Stops the page from scrolling while `locked`, e.g. under a custom overlay. The scrollbar's width is kept as padding,
 * so the content does not jump. Native modal dialogs from PuniUI already lock it.
 */
export function useScrollLock(locked = true) {
  useEffect(() => {
    if (!locked) return
    const root = document.documentElement
    if (locks === 0) {
      saved = { overflow: root.style.overflow, paddingRight: root.style.paddingRight }
      const scrollbar = window.innerWidth - root.clientWidth
      root.style.overflow = 'hidden'
      if (scrollbar > 0) root.style.paddingRight = `${scrollbar}px`
    }
    locks++
    return () => {
      locks--
      if (locks === 0 && saved) {
        root.style.overflow = saved.overflow
        root.style.paddingRight = saved.paddingRight
        saved = null
      }
    }
  }, [locked])
}
