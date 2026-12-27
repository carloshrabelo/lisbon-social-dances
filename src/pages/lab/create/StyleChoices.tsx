import { genreColorClasses, OTHER_COLOR_CLASSES } from '../../../components/ui/genreColors'
import { sameTag, type TagGroup, tagGenres } from './styleTags'
import { track } from '../../../analytics/track'

type Props = {
  /** Grupos já filtrados pela busca (matchingGroups). */
  groups: readonly TagGroup[]
  onPick: (tag: string) => void
  /** Estilo marcado (o do chip sendo trocado). */
  current?: string
  /** Não tira o foco da descrição ao clicar (inserir no cursor). */
  keepFocus?: boolean
  /** Motivo para um estilo não poder ser escolhido (fica apagado, com o motivo no title); undefined = pode. */
  blocked?: (tag: string) => string | undefined
}

/** Estilos que temos, por grupo, nas cores de cada um: o balão do chip de estilo e o botão Estilos da barra. */
export function StyleChoices({ groups, onPick, current, keepFocus, blocked }: Props) {
  return (
    <div className="max-h-72 space-y-2 overflow-y-auto">
      {groups.map((group) => (
        <div key={group.label}>
          <p className="mb-1 text-xs font-semibold tracking-wide text-muted-foreground uppercase">
            {group.emoji && <span aria-hidden="true">{group.emoji} </span>}
            {group.label}
          </p>
          <div className="flex flex-wrap gap-1.5">
            {group.tags.map((tag) => {
              const [genre] = tagGenres(tag)
              const reason = blocked?.(tag)
              return (
                <button
                  key={tag}
                  {...track('new.style', tag)}
                  type="button"
                  aria-pressed={current === undefined ? undefined : sameTag(tag, current)}
                  onMouseDown={keepFocus ? (event) => event.preventDefault() : undefined}
                  disabled={!!reason}
                  title={reason}
                  onClick={() => onPick(tag)}
                  className={`cursor-pointer rounded-lg disabled:cursor-not-allowed disabled:opacity-35 px-2 py-1 text-xs font-bold aria-pressed:ring-2 aria-pressed:ring-primary aria-pressed:ring-offset-1 ${
                    genre ? genreColorClasses(genre) : OTHER_COLOR_CLASSES
                  }`}
                >
                  {tag}
                </button>
              )
            })}
          </div>
        </div>
      ))}
      {groups.length === 0 && <p className="text-xs text-muted-foreground">Nenhum estilo com esse nome.</p>}
    </div>
  )
}
