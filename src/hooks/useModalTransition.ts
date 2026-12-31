import { type RefObject, useCallback, useEffect, useRef, useState } from 'react'

/** Duração das animações de entrada e saída (a mesma do `duration-300` dos drawers). */
const MODAL_TRANSITION_MS = 300

/**
 * Abre um <dialog> como modal, com animação de entrada e saída, para os drawers próprios do app (os da PuniUI abrem
 * com `open` e já animam sozinhos).
 * - Entrada: monta "fechado" (fora da tela) e fica `visible` no quadro seguinte.
 * - Saída: `requestClose` põe `visible = false`, espera a transição e só então chama `onClose`, que desmonta.
 * Também trava a rolagem da página enquanto está aberto. Com movimento reduzido, fecha na hora.
 */
export function useModalTransition(dialogRef: RefObject<HTMLDialogElement | null>, onClose: () => void) {
  const [visible, setVisible] = useState(false)
  const closing = useRef(false)
  // Sempre o onClose mais recente, sem repetir o efeito que abre.
  const onCloseRef = useRef(onClose)
  useEffect(() => {
    onCloseRef.current = onClose
  }, [onClose])

  useEffect(() => {
    const dialog = dialogRef.current
    if (!dialog) return
    if (!dialog.open) dialog.showModal()
    const root = document.documentElement
    const previous = root.style.overflow
    root.style.overflow = 'hidden'
    // Dois quadros: o primeiro pinta o estado inicial, o segundo começa a transição.
    let frame = requestAnimationFrame(() => {
      frame = requestAnimationFrame(() => setVisible(true))
    })
    // O navegador pode fechar o <dialog> sem o evento `cancel`: o Chrome no Android faz isso no gesto de voltar quando
    // não houve toque desde que abriu. Avisa quem o abriu, que senão acharia que continua aberto.
    const onBrowserClose = () => {
      if (closing.current) return
      closing.current = true
      onCloseRef.current()
    }
    dialog.addEventListener('close', onBrowserClose)
    return () => {
      cancelAnimationFrame(frame)
      dialog.removeEventListener('close', onBrowserClose)
      root.style.overflow = previous
    }
  }, [dialogRef])

  const requestClose = useCallback(() => {
    if (closing.current) return
    closing.current = true
    setVisible(false)
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    window.setTimeout(() => onCloseRef.current(), reduced ? 0 : MODAL_TRANSITION_MS)
  }, [])

  return { visible, requestClose }
}
