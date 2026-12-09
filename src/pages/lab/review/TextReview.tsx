import { CheckIcon, CopyIcon } from '@phosphor-icons/react'
import { useMemo, useState } from 'react'
import { Button } from '../../../components/ui/Button'
import { Card } from '../../../components/ui/Card'
import { CALENDAR_SOURCES, CALENDARS, type CalendarSource } from '../../../domain/calendarSources'
import { IGNORED_WORDS } from '../../../domain/spelling'
import { RangeFields } from '../../../features/range/RangeFields'
import { useEventsInRange } from '../../../features/range/useEventsInRange'
import { ReviewCard } from '../../../features/review/ReviewCard'
import { CheckField, ReviewCardSkeleton, SpellingProgress } from '../../../features/review/ReviewParts'
import { DuplicateCard } from '../../../features/review/DuplicateCard'
import { buildReport, type FieldIssue, findDuplicates, findIssues, groupEvents, VENUE_WORDS } from '../../../features/review/review'
import { useSpellcheck } from '../../../features/review/useSpellcheck'
import { useIgnoredWords } from '../../../features/review/ignoredWords'
import { copyText } from '../../../lib/clipboard'

/**
 * O que verificar: ortografia (LanguageTool, mais lento), perfis escritos errado e eventos repetidos. Ao
 * abrir, sempre sem a ortografia (não fica salvo).
 */
type Checks = { spelling: boolean; aliases: boolean; duplicates: boolean }
const DEFAULT_CHECKS: Checks = { spelling: false, aliases: true, duplicates: true }
/** Calendários revisados ao abrir: só o principal; cada responsável marca o seu. */
const DEFAULT_SOURCES: CalendarSource[] = ['pasdedeux']

/**
 * Aba "Texto" da revisão (/review): erros de ortografia (LanguageTool) e perfis do Instagram
 * escritos errado (aliases de promoters.json), com o texto corrigido para copiar e o link de cada
 * evento no Google Agenda. Fica na raiz, mas faz parte do laboratório. As regras ficam em
 * features/review/review.ts.
 */
export default function TextReview() {
  const { query, ...range } = useEventsInRange(90)
  // Palavras ignoradas: salvas no aparelho de quem revisa.
  const ignored = useIgnoredWords((state) => state.words)
  const setIgnored = useIgnoredWords((state) => state.setWords)
  const [checks, setChecks] = useState(DEFAULT_CHECKS)
  const toggle = (key: keyof Checks) => (on: boolean) => setChecks((current) => ({ ...current, [key]: on }))
  const [sources, setSources] = useState<CalendarSource[]>(DEFAULT_SOURCES)
  const toggleSource = (source: CalendarSource) => (on: boolean) =>
    setSources((current) => (on ? [...current, source] : current.filter((item) => item !== source)))
  const [choices, setChoices] = useState<Record<string, string | null>>({})
  const [copied, setCopied] = useState(false)

  // Eventos do período por calendário (para a contagem ao lado de cada caixa).
  const perSource = useMemo(
    () =>
      Object.fromEntries(CALENDAR_SOURCES.map((source) => [source, (query.data ?? []).filter((event) => event.source === source).length])),
    [query.data],
  )
  const groups = useMemo(() => groupEvents(query.data ?? [], sources), [query.data, sources])
  const texts = useMemo(() => [...new Set(groups.flatMap((group) => group.texts.map((text) => text.plain.text)))], [groups])
  const spelling = useSpellcheck(texts, checks.spelling)

  const ignoredSet = useMemo(() => new Set([...IGNORED_WORDS, ...VENUE_WORDS, ...ignored]), [ignored])
  const reviewed = useMemo(
    () => findIssues(groups, { aliases: checks.aliases, spelling: checks.spelling ? spelling.data : undefined, ignored: ignoredSet }),
    [groups, checks, spelling.data, ignoredSet],
  )
  const duplicates = useMemo(
    () => (checks.duplicates ? findDuplicates(query.data ?? [], sources) : []),
    [query.data, sources, checks.duplicates],
  )
  const valueOf = (issue: FieldIssue) => (issue.id in choices ? choices[issue.id] : issue.suggestions[0])

  const copyAll = async () => {
    const calendars = sources.map((source) => CALENDARS[source].label)
    if (!(await copyText(buildReport(reviewed, valueOf, { calendars, from: range.from, to: range.to, duplicates }), 'Copie o relatório:')))
      return
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  const checkingSpelling = checks.spelling && spelling.isFetching
  // Skeleton enquanto os eventos chegam, e no fim da lista enquanto a ortografia ainda não voltou.
  const skeletons = query.isPending ? 3 : checkingSpelling ? 2 : 0
  const aliasCount = reviewed.filter(({ issues }) => issues.some((issue) => issue.kind === 'alias')).length
  const status = query.isPending
    ? 'Carregando eventos…'
    : query.isError
      ? `Erro: ${query.error.message}`
      : [
          `${groups.reduce((sum, group) => sum + group.events.length, 0)} de ${query.data.length} eventos (${groups.length} textos diferentes)`,
          !checks.spelling
            ? null
            : spelling.isError
              ? `ortografia: erro (${spelling.error.message})`
              : spelling.isFetching
                ? 'verificando ortografia…'
                : null,
          checks.duplicates ? `${duplicates.length} repetidos no mesmo dia` : null,
          `${reviewed.length} com correções (${aliasCount} com perfil errado)`,
        ]
          .filter(Boolean)
          .join(' · ')

  return (
    <section className="max-w-5xl space-y-4">
      <Card className="space-y-3">
        <h2 className="text-lg font-semibold">Revisão do texto dos eventos</h2>
        <p className="text-sm text-fg-muted">
          Erros de ortografia (LanguageTool, em português de Portugal e do Brasil, inglês e espanhol: só conta a palavra que todos marcam) e
          perfis do Instagram escritos errado, e eventos com o mesmo nome no mesmo dia (cadastrados duas vezes). Eventos que se repetem com
          o mesmo texto aparecem uma vez só.
        </p>
        <RangeFields {...range} />
        <p className="text-sm text-fg-muted" aria-live="polite">
          {status}
        </p>
        {checkingSpelling && <SpellingProgress done={spelling.progress} total={spelling.total} />}
        <fieldset className="flex flex-wrap gap-x-5 gap-y-2 text-sm">
          <legend className="mb-1 text-xs font-medium text-fg-muted">Calendários</legend>
          {CALENDAR_SOURCES.map((source) => (
            <CheckField
              key={source}
              label={`${CALENDARS[source].label} (${query.data ? perSource[source] : '…'})`}
              checked={sources.includes(source)}
              onChange={toggleSource(source)}
            />
          ))}
        </fieldset>
        <fieldset className="flex flex-wrap gap-x-5 gap-y-2 text-sm">
          <legend className="mb-1 text-xs font-medium text-fg-muted">Verificar</legend>
          <CheckField label="Perfis escritos errado (aliases)" checked={checks.aliases} onChange={toggle('aliases')} />
          <CheckField label="Ortografia (LanguageTool)" checked={checks.spelling} onChange={toggle('spelling')} />
          <CheckField label="Repetidos no mesmo dia" checked={checks.duplicates} onChange={toggle('duplicates')} />
        </fieldset>
        <div className="flex flex-wrap items-center gap-3">
          <Button onClick={() => void copyAll()} disabled={reviewed.length === 0 && duplicates.length === 0}>
            {copied ? <CheckIcon className="size-4" aria-hidden="true" /> : <CopyIcon className="size-4" aria-hidden="true" />}
            {copied ? 'Copiado' : 'Copiar tudo corrigido, com os links'}
          </Button>
          {ignored.length > 0 && (
            <Button variant="ghost" onClick={() => setIgnored([])}>
              Voltar a mostrar {ignored.length} palavras ignoradas
            </Button>
          )}
        </div>
      </Card>

      {duplicates.map((events) => (
        <DuplicateCard key={events.map((event) => event.id).join()} events={events} />
      ))}
      {reviewed.map(({ group, issues }) => (
        <ReviewCard
          key={group.key}
          group={group}
          issues={issues}
          chosenValue={valueOf}
          onChoose={(issue, value) => setChoices((current) => ({ ...current, [issue.id]: value }))}
          onIgnore={(word) => setIgnored([...new Set([...ignored, word.toLowerCase()])])}
        />
      ))}
      {Array.from({ length: skeletons }, (_, index) => (
        <ReviewCardSkeleton key={index} />
      ))}
    </section>
  )
}
