import type { FieldIssue } from './review'
import { Select } from '../../puniui/components/ui/select'
import { TrackArea } from '../../components/TrackArea'
import { track } from '../../analytics/track'

/** Opção "Não corrigir" (o Select da PuniUI não tem valor vazio escolhível). */
const NO_FIX = '__nao-corrigir__'

/** Um erro: o trecho em volta, a palavra errada e a correção escolhida (ou "não corrigir"). */
export function IssueRow({
  issue,
  text,
  value,
  onChange,
  onIgnore,
}: {
  issue: FieldIssue
  text: string
  value: string | null
  onChange: (value: string | null) => void
  onIgnore?: () => void
}) {
  const before = text
    .slice(Math.max(0, issue.offset - 40), issue.offset)
    .replace(/^\S*\s/, '…')
    .replaceAll('\n', ' ')
  const after = text
    .slice(issue.offset + issue.length, issue.offset + issue.length + 40)
    .replace(/\s\S*$/, '…')
    .replaceAll('\n', ' ')
  const prefix = issue.kind === 'alias' ? '@' : ''
  return (
    <li className="flex flex-wrap items-center gap-x-3 gap-y-1">
      <span className="rounded bg-muted px-1.5 text-xs text-muted-foreground">
        {issue.kind === 'alias' ? 'perfil' : 'ortografia'}
        {issue.field === 'title' ? ' · título' : ''}
      </span>
      <span className="min-w-0 break-words">
        <span className="text-muted-foreground">{before}</span>
        <s className="text-red-600 dark:text-red-400">{issue.word}</s>
        <span className="text-muted-foreground">{after}</span>
      </span>
      <span aria-hidden="true">→</span>
      {issue.suggestions.length > 1 || issue.kind === 'spelling' ? (
        <TrackArea id="review.fix">
          <Select
            label={`Correção de ${issue.word}`}
            hideLabel
            size="small"
            value={value ?? NO_FIX}
            onChange={(next) => onChange(next === NO_FIX ? null : next)}
            options={[
              ...issue.suggestions.map((suggestion) => ({ value: suggestion, label: `${prefix}${suggestion}` })),
              { value: NO_FIX, label: 'Não corrigir' },
            ]}
            searchLabel="Buscar"
            noOptionsText="Nenhuma sugestão"
            className="w-auto min-w-40"
          />
        </TrackArea>
      ) : (
        <span className="font-medium">
          {prefix}
          {value}
        </span>
      )}
      {onIgnore && (
        <button
          {...track('review.ignore')}
          type="button"
          onClick={onIgnore}
          className="cursor-pointer text-xs text-muted-foreground hover:underline"
        >
          Ignorar “{issue.word}” sempre
        </button>
      )}
    </li>
  )
}
