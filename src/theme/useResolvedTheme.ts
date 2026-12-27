import { useSyncExternalStore } from 'react'

/** Tema aplicado agora ("light" | "dark"), lido da classe `dark` do <html>. Atualiza quando o tema muda. */
export function useResolvedTheme(): 'light' | 'dark' {
  return useSyncExternalStore(
    (onChange) => {
      const observer = new MutationObserver(onChange)
      observer.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] })
      return () => observer.disconnect()
    },
    () => (document.documentElement.classList.contains('dark') ? 'dark' : 'light'),
  )
}
