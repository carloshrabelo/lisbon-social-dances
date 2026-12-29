import { ArrowsInSimpleIcon, ArrowsOutSimpleIcon, CaretLeftIcon, CalendarXIcon } from '@phosphor-icons/react'
import { useQuery } from '@tanstack/react-query'
import { useEffect, useId, useRef, useState } from 'react'
import { fetchEventById } from '../../../api/googleCalendar'
import { IconButton } from '../../../puniui/components/ui/button'
import { Skeleton } from '../../../puniui/components/ui/skeleton'
import { useModalTransition } from '../../../puniui/hooks/use-modal-transition'
import { type DanceEvent, toDanceEvent } from '../../../domain/event'
import { EventDetails, EventDetailsSkeleton } from '../../../features/events/EventDetails'
import { track } from '../../../analytics/track'

/**
 * Segundo drawer, por cima do da pessoa: os detalhes de um evento dela. Com o evento já carregado (período
 * recente), aparece direto; senão busca pelo id no Google (eventos antigos do diretório). A seta volta para a
 * pessoa; Esc e o fundo também. No tablet e no desktop, um botão expande o drawer para a tela toda.
 */
export function EventDrawer({ id, loaded, onClose }: { id: string; loaded?: DanceEvent; onClose: () => void }) {
  const headingId = useId()
  const dialogRef = useRef<HTMLDialogElement>(null)
  const { visible, requestClose } = useModalTransition(dialogRef, onClose)
  const [expanded, setExpanded] = useState(false)
  const query = useQuery({
    queryKey: ['event-by-id', id],
    queryFn: async ({ signal }) => {
      const item = await fetchEventById(id, signal)
      return item ? toDanceEvent(item) : null
    },
    enabled: !loaded,
    staleTime: Infinity,
  })
  const event = loaded ?? (query.isPending ? undefined : (query.data ?? null))

  useEffect(() => {
    document.getElementById(headingId)?.focus({ preventScroll: true })
  }, [headingId])

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={headingId}
      // stopPropagation: no React, o cancel e o clique sobem até o drawer da pessoa (que fecharia junto).
      onCancel={(cancel) => {
        cancel.preventDefault()
        cancel.stopPropagation()
        requestClose()
      }}
      onClick={(click) => {
        click.stopPropagation()
        if (click.target === click.currentTarget) requestClose()
      }}
      className={`fixed inset-y-0 right-0 left-auto m-0 h-dvh max-h-none w-full bg-transparent p-0 text-foreground transition-[translate,max-width] duration-300 ease-out backdrop:bg-black/30 backdrop:transition-opacity backdrop:duration-300 motion-reduce:transition-none ${expanded ? 'max-w-full' : 'max-w-xl'} ${
        visible ? 'translate-x-0 backdrop:opacity-100' : 'translate-x-full backdrop:opacity-0'
      }`}
    >
      <div className="flex h-full flex-col overflow-y-auto border-l-2 border-border bg-background pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)] shadow-xl">
        <header className="sticky top-0 z-10 border-b-2 border-border bg-header text-header-fg">
          {/* Expandido, o título alinha com o texto da coluna (max-w-3xl menos borda e px-4); os botões ficam nas bordas. */}
          <div
            className={`flex min-h-14 items-center gap-2 px-2 py-1 ${expanded ? 'xl:grid xl:grid-cols-[1fr_minmax(0,45.75rem)_1fr] xl:gap-0' : ''}`}
          >
            <IconButton
              {...track('lab.details-close')}
              label="Voltar"
              icon={<CaretLeftIcon className="size-6" aria-hidden="true" weight="bold" />}
              onClick={requestClose}
              className="shrink-0 text-header-fg hover:bg-white/10 hover:text-header-fg"
            />
            <h2 id={headingId} tabIndex={-1} className="line-clamp-2 min-w-0 flex-1 text-lg leading-snug font-semibold outline-none">
              {event === undefined ? <Skeleton className="h-6 w-3/4" /> : event === null ? 'Evento não encontrado' : event.title}
            </h2>
            {/* No celular o drawer já ocupa a tela toda. */}
            <IconButton
              {...track('lab.details-expand', expanded ? 'collapse' : 'expand')}
              label={expanded ? 'Reduzir detalhes' : 'Expandir detalhes'}
              icon={
                expanded ? (
                  <ArrowsInSimpleIcon className="size-5" aria-hidden="true" weight="bold" />
                ) : (
                  <ArrowsOutSimpleIcon className="size-5" aria-hidden="true" weight="bold" />
                )
              }
              onClick={() => setExpanded(!expanded)}
              className="hidden shrink-0 text-header-fg hover:bg-white/10 hover:text-header-fg sm:inline-flex xl:justify-self-end"
            />
          </div>
        </header>
        {/* O fundo das barras fixas de EventDetails: o do card a partir de `xl`. */}
        <div
          className={`mx-auto flex w-full max-w-3xl flex-1 flex-col border-border px-4 pt-4 xl:bg-card ${expanded ? 'xl:border-x-2' : ''}`}
        >
          {event === undefined ? (
            <EventDetailsSkeleton />
          ) : event === null ? (
            <div className="flex flex-col items-center gap-2 py-12 text-center text-muted-foreground">
              <CalendarXIcon className="size-12" aria-hidden="true" />
              <p className="text-sm">
                {query.isError ? `Erro ao buscar o evento: ${query.error.message}` : 'Não está mais no calendário (apagado ou cancelado).'}
              </p>
            </div>
          ) : (
            <EventDetails event={event} showTitle={false} />
          )}
        </div>
      </div>
    </dialog>
  )
}
