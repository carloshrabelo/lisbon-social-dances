import { useQuery } from '@tanstack/react-query'
import { useParams } from 'react-router'
import { fetchEventById } from '../../../api/googleCalendar'
import { Card } from '../../../puniui/components/ui/card'
import { toDanceEvent } from '../../../domain/event'
import { BackToLab } from '../components/BackToLab'
import { EventForm } from './NewEvent'

/**
 * Editar evento (/edit/<id>): o formulário do /new com os dados do evento (buscado pelo id do Google, em
 * qualquer calendário e data). O Google Agenda não aceita alterações por link: o botão copia a descrição e abre
 * o evento lá (ver EventForm).
 */
export default function EditEvent() {
  const { id = '' } = useParams()
  const query = useQuery({
    queryKey: ['event-by-id', id],
    queryFn: async ({ signal }) => {
      const item = await fetchEventById(id, signal)
      return item ? toDanceEvent(item) : null
    },
    staleTime: Infinity,
  })
  if (query.data) return <EventForm key={id} edit={query.data} />
  return (
    <section className="mx-auto max-w-6xl space-y-4">
      <BackToLab />
      <Card className="text-sm text-muted-foreground">
        {query.isPending
          ? 'Carregando o evento…'
          : query.isError
            ? `Não deu para carregar o evento: ${query.error.message}`
            : 'Evento não encontrado (apagado, cancelado ou de outro calendário).'}
      </Card>
    </section>
  )
}
