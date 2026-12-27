import { XIcon } from '@phosphor-icons/react'
import { type ReactNode, useEffect, useId, useRef } from 'react'
import { IconButton } from '../../../puniui/components/ui/button'
import { useModalTransition } from '../../../puniui/hooks/use-modal-transition'
import { track } from '../../../analytics/track'

/**
 * Drawer que entra pela direita (detalhes de uma pessoa ou de um local no Lab). `heading` recebe o id do
 * título (h2, focado ao abrir); `aside` vai à esquerda dele (foto). Esc, o X ou o fundo fecham; o Esc de um
 * drawer aberto por cima (o do evento) é dele.
 */
export function SideDrawer({
  heading,
  aside,
  onClose,
  children,
}: {
  heading: (id: string) => ReactNode
  aside?: ReactNode
  onClose: () => void
  children: ReactNode
}) {
  const headingId = useId()
  const dialogRef = useRef<HTMLDialogElement>(null)
  const { visible, requestClose } = useModalTransition(dialogRef, onClose)

  useEffect(() => {
    document.getElementById(headingId)?.focus({ preventScroll: true })
  }, [headingId])

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={headingId}
      onCancel={(event) => {
        event.preventDefault()
        if (event.target === event.currentTarget) requestClose()
      }}
      // Clique no próprio <dialog> (fora do painel) = clique no fundo escurecido.
      onClick={(event) => {
        if (event.target === event.currentTarget) requestClose()
      }}
      className={`fixed inset-y-0 right-0 left-auto m-0 h-dvh max-h-none w-full max-w-md bg-transparent p-0 text-foreground transition-transform duration-300 ease-out backdrop:bg-black/40 backdrop:transition-opacity backdrop:duration-300 ${
        visible ? 'translate-x-0 backdrop:opacity-100' : 'translate-x-full backdrop:opacity-0'
      }`}
    >
      <div className="flex h-full flex-col overflow-y-auto border-l-2 border-border bg-card pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)] shadow-xl">
        <header className="sticky top-0 z-10 flex items-start gap-3 border-b-2 border-border bg-card p-4">
          {aside}
          <div className="min-w-0 flex-1 space-y-1 pt-1">{heading(headingId)}</div>
          <IconButton
            {...track('lab.details-close')}
            label="Fechar"
            icon={<XIcon className="size-5" aria-hidden="true" />}
            onClick={requestClose}
          />
        </header>
        <div className="space-y-5 p-4">{children}</div>
      </div>
    </dialog>
  )
}

export function DrawerSection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="space-y-1.5">
      <h3 className="text-xs font-bold tracking-wide text-muted-foreground uppercase">{title}</h3>
      {children}
    </section>
  )
}
