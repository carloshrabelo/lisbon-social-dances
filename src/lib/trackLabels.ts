import type { ReactNode } from 'react'

/** Clicáveis de um componente da PuniUI: botões, links, opções, abas, interruptores. */
export const CLICKABLE =
  'button, a[href], summary, [role="button"], [role="radio"], [role="tab"], [role="option"], [role="menuitem"], [role="switch"], [role="checkbox"], input[type="checkbox"]'

/** O texto visível de um elemento, sem espaços sobrando (para achar a opção pelo rótulo). */
export const textOf = (element: HTMLElement) => (element.textContent ?? '').replace(/\s+/g, ' ').trim()

/**
 * Valor da opção cujo rótulo é o texto do elemento: para Segmented, ToggleGroup, Tabs e Select. `extra` dá o valor de
 * botões que não são opções (o "Todos" de um ToggleGroup).
 */
export function byLabel(options: readonly { value: string; label: ReactNode }[], extra: Record<string, string> = {}) {
  return (element: HTMLElement) =>
    options.find(({ label }) => typeof label === 'string' && textOf(element) === label.trim())?.value ?? extra[textOf(element)]
}
