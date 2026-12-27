import { CheckIcon, CopyIcon } from '@phosphor-icons/react'
import { useMemo, useState } from 'react'
import { Button } from '../../../puniui/components/ui/button'
import { Card } from '../../../puniui/components/ui/card'
import { CALENDARS } from '../../../domain/calendarSources'
import { IGNORED_WORDS } from '../../../domain/spelling'
import { DateRangeField } from '../../../features/range/DateRangeField'
import { useEventsInRange } from '../../../features/range/useEventsInRange'
import { ReviewCard } from '../../../features/review/ReviewCard'
import { ToggleGroup } from '../../../puniui/components/ui/toggle-group'
import { Loading, ReviewCardSkeleton, SpellingProgress } from '../../../features/review/ReviewParts'
import { DuplicateCard } from '../../../features/review/DuplicateCard'
import { buildReport, type FieldIssue, findDuplicates, findIssues, groupEvents, VENUE_WORDS } from '../../../features/review/review'
import { useSpellcheck } from '../../../features/review/useSpellcheck'
import { useIgnoredWords } from '../../../features/review/ignoredWords'
import { copyText } from '../../../lib/clipboard'
import { useReviewSources } from './reviewSources'
import { TrackArea } from '../../../components/TrackArea'
import { byLabel } from '../../../lib/trackLabels'
import { track } from '../../../analytics/track'

/**
 * O que verificar: ortografia (LanguageTool, mais lento), perfis escritos errado e eventos repetidos. Ao
 * abrir, sempre sem a ortografia (não fica salvo).
 */
type Checks = { spelling: boolean; aliases: boolean; duplicates: boolean }
const DEFAULT_CHECKS: Checks = { spelling: false, aliases: true, duplicates: true }

/**
 * Aba "Texto" da revisão (/review): erros de ortografia (LanguageTool) e perfis do Instagram
 * escritos errado (aliases de promoters.json), com o texto corrigido para copiar e o link de cada
 * evento no Google Agenda. Fica na raiz, mas faz parte do laboratório. As regras ficam em
 * features/review/review.ts.
 */
const CHECK_OPTIONS: { value: keyof Checks; label: string }[] = [
  { value: 'aliases', label: 'Perfis escritos errado' },
  { value: 'spelling', label: 'Ortografia' },
  { value: 'duplicates', label: 'Repetidos no dia' },
]

export default function TextReview() {
  const { query, ...range } = useEventsInRange(90)
  // Palavras ignoradas: salvas no aparelho de quem revisa.
  const ignored = useIgnoredWords((state) => state.words)
  const setIgnored = useIgnoredWords((state) => state.setWords)
  const [checks, setChecks] = useState(DEFAULT_CHECKS)
  // Calendários marcados na revisão (ReviewLayout).
  const sources = useReviewSources()
  const [choices, setChoices] = useState<Record<string, string | null>>({})
  const [copied, setCopied] = useState(false)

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
  const skeletons = query.isLoading ? 3 : checkingSpelling ? 2 : 0
  const aliasCount = reviewed.filter(({ issues }) => issues.some((issue) => issue.kind === 'alias')).length
  const status = query.isLoading
    ? null
    : query.isPending
      ? 'Escolha um período válido.'
      : query.isError
        ? `Erro: ${query.error.message}`
        : [
            `${groups.reduce((sum, group) => sum + group.events.length, 0)} eventos (${groups.length} textos diferentes)`,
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
        <p className="text-sm text-muted-foreground">
          Erros de ortografia (LanguageTool, em português de Portugal e do Brasil, inglês e espanhol: só conta a palavra que todos marcam) e
          perfis do Instagram escritos errado, e eventos com o mesmo nome no mesmo dia (cadastrados duas vezes). Eventos que se repetem com
          o mesmo texto aparecem uma vez só.
        </p>
        <DateRangeField {...range} />
        <p className="text-sm text-muted-foreground" aria-live="polite">
          {status ?? <Loading />}
        </p>
        {checkingSpelling && <SpellingProgress done={spelling.progress} total={spelling.total} />}
        {/* Vários ao mesmo tempo, no visual do Segmented (pelo menos um fica ligado). */}
        <TrackArea id="lab.filter" selector="button" value={byLabel(CHECK_OPTIONS)}>
          <ToggleGroup
            label="Verificar"
            hideLabel
            className="w-max max-w-full"
            options={CHECK_OPTIONS}
            selected={CHECK_OPTIONS.filter(({ value }) => checks[value]).map(({ value }) => value)}
            onChange={(on) =>
              setChecks({ aliases: on.includes('aliases'), spelling: on.includes('spelling'), duplicates: on.includes('duplicates') })
            }
          />
        </TrackArea>
        <div className="flex flex-wrap items-center gap-3">
          <Button
            {...track('review.copy-all')}
            onClick={() => void copyAll()}
            disabled={reviewed.length === 0 && duplicates.length === 0}
            startIcon={copied ? <CheckIcon className="size-4" aria-hidden="true" /> : <CopyIcon className="size-4" aria-hidden="true" />}
          >
            {copied ? 'Copiado' : 'Copiar tudo corrigido, com os links'}
          </Button>
          {ignored.length > 0 && (
            <Button {...track('review.clear-ignored')} variant="ghost" onClick={() => setIgnored([])}>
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
