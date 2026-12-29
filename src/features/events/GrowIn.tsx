import { type ReactNode, useLayoutEffect, useRef } from 'react'

/** Duração do crescimento; a curva é a mola do tema (--ease-spring, em index.css). */
const GROW_MS = 350

/**
 * Card que chega depois de um skeleton: monta com a altura `from` (a do skeleton que ocupava o lugar, ou 0
 * para um card a mais) e cresce até a própria altura com a mola, em vez de pular. Terminado, volta a
 * `height: auto` (o ring de seleção e a sombra não ficam cortados e o redimensionamento não anima).
 * Sem `from`, ou com "reduzir movimento", só desenha o conteúdo.
 */
export function GrowIn({ from, children }: { from?: number; children: ReactNode }) {
  const outer = useRef<HTMLDivElement>(null)
  // Vale a altura da montagem (a chegada do card): mudanças depois não animam de novo.
  const start = useRef(from)

  // Antes de pintar: fixa a altura de partida, força o layout e muda para a altura do conteúdo (a
  // transição do CSS anima a diferença). Imperativo de propósito: nenhum render a mais por card.
  useLayoutEffect(() => {
    const element = outer.current
    const content = element?.firstElementChild as HTMLElement | null
    const from = start.current
    if (from === undefined || !element || !content) return
    const target = content.offsetHeight
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    if (reduce || target === from) return
    const release = () => {
      element.style.height = ''
      element.style.overflow = ''
      element.style.transition = ''
    }
    element.style.overflow = 'hidden'
    element.style.height = `${from}px`
    // Lê a medida para o navegador aplicar a altura inicial antes da transição.
    element.getBoundingClientRect()
    element.style.transition = `height ${GROW_MS}ms var(--ease-spring)`
    element.style.height = `${target}px`
    // transitionend não chega se a aba estiver em segundo plano: o timer garante a volta ao auto.
    const timer = setTimeout(release, GROW_MS + 100)
    // Só a transição do wrapper: a das cores do card (hover) também borbulha até aqui.
    const onEnd = (end: TransitionEvent) => {
      if (end.target === element) release()
    }
    element.addEventListener('transitionend', onEnd)
    return () => {
      clearTimeout(timer)
      element.removeEventListener('transitionend', onEnd)
      release()
    }
  }, [])

  return (
    <div ref={outer}>
      {/* grid: o card estica na altura da linha (2 colunas), como sem o wrapper. */}
      <div className="grid h-full">{children}</div>
    </div>
  )
}
