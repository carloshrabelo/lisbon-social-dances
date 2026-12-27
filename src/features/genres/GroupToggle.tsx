import { GENRE_EMOJI, type Genre } from '../../domain/genres'
import { track } from '../../analytics/track'
import { Checkbox } from '../../puniui/components/ui/checkbox'

type Props = {
  /** Conjunto (Latinas, Afro, BR): nome e bandeira vêm do gênero. */
  genre?: Genre
  /** Ou um rótulo livre (ex.: "Outros estilos"). */
  label?: string
  /** `mixed`: só parte do grupo está marcada. */
  pressed: boolean | 'mixed'
  onClick: () => void
  title?: string
  id?: string
}

/**
 * Título clicável de uma seção do filtro: o Checkbox da PuniUI (intermediário com só parte do grupo marcada), que
 * marca o grupo todo. Diferente dos chips de estilo logo abaixo, que são as opções do grupo.
 */
export function GroupToggle({ genre, label, pressed, onClick, title, id }: Props) {
  const emoji = genre ? GENRE_EMOJI[genre] : undefined
  return (
    <Checkbox
      id={id}
      {...track('filters.group', genre ?? 'other-styles')}
      checked={pressed === true}
      indeterminate={pressed === 'mixed'}
      onChange={onClick}
      title={title}
      size="small"
      className="-mx-1 min-h-8 shrink-0 gap-2 rounded-lg px-1 text-sm font-extrabold tracking-wide whitespace-nowrap uppercase hover:bg-muted"
      label={
        <>
          {emoji && <span aria-hidden="true">{emoji} </span>}
          {label ?? genre}
        </>
      }
    />
  )
}
