import { ArrowSquareOutIcon, CopyIcon, MapPinIcon, TrashIcon } from '@phosphor-icons/react'
import { type ReactNode, useEffect, useId, useMemo, useRef, useState } from 'react'
import { Button } from '../../../components/ui/Button'
import { Card } from '../../../components/ui/Card'
import venues from '../../../content/venues.json'
import { CALENDAR_SOURCES, CALENDARS } from '../../../domain/calendarSources'
import { toDanceEvent } from '../../../domain/event'
import { EventCard } from '../../../features/events/EventCard'
import { copyText } from '../../../lib/clipboard'
import { agendaToday } from '../../../lib/dates'
import { readJson, writeJson, writeText } from '../../../lib/storage'
import { BackToLab } from '../components/BackToLab'
import { DescriptionEditor, type DescriptionEditorHandle } from './DescriptionEditor'
import {
  checkPrice,
  descriptionPriceLine,
  draftAsText,
  draftPrice,
  type DraftStyle,
  draftStyles,
  draftSummary,
  draftTitleTag,
  draftToGCalEvent,
  emptyDraft,
  type EventDraft,
  googleCalendarCreateUrl,
  placeStyle,
} from './eventDraft'
import { PriceTag } from './PriceTag'
import { StylePicker } from './StylePicker'
import { effectiveTags, sameTag } from './styleTags'

const STORAGE_KEY = 'lab.newEvent.draft'
const KNOWN_VENUES = Object.keys(venues)

/** Rascunho salvo com todos os campos de hoje (um salvo antes de um campo novo volta ao vazio). */
const isDraft = (value: unknown): value is EventDraft =>
  typeof value === 'object' && value !== null && Object.keys(emptyDraft('')).every((key) => key in value)

const INPUT = 'h-11 w-full rounded-lg border border-border bg-surface px-3'

/**
 * Criar evento (/lab/new-event): formulário com o card do app ao lado, montado pelo mesmo caminho dos
 * eventos do calendário (toDanceEvent). "Criar no Google Agenda" abre a agenda já preenchida; "Copiar
 * tudo" copia título, data, local, descrição e o link. O rascunho fica salvo no navegador.
 */
export default function NewEvent() {
  const [draft, setDraft] = useState<EventDraft>(() => readJson(STORAGE_KEY, emptyDraft(agendaToday()), isDraft))
  const [copied, setCopied] = useState(false)
  // A descrição não é controlada: "Limpar" troca a key para ela recomeçar vazia.
  const [editorKey, setEditorKey] = useState(0)
  const editorRef = useRef<DescriptionEditorHandle>(null)
  const set = <K extends keyof EventDraft>(key: K, value: EventDraft[K]) => setDraft((current) => ({ ...current, [key]: value }))

  useEffect(() => writeJson(STORAGE_KEY, draft), [draft])

  const event = useMemo(() => {
    const gcal = draftToGCalEvent(draft)
    return gcal ? toDanceEvent(gcal) : undefined
  }, [draft])
  const url = googleCalendarCreateUrl(draft)
  const styles = draftStyles(draft)
  const tag = draftTitleTag(draft)
  const shownPrice = draftPrice(draft)
  const priceError = !!draft.price.trim() && checkPrice(draft.price, !!tag).level === 'error'
  const nameError = draft.name.includes(' • ') ? 'Com " • " no nome, o app pode ler parte dele como preço.' : undefined
  const canSubmit = !!url && !!draft.name.trim() && !priceError
  const knownVenue = KNOWN_VENUES.includes(draft.location.trim())

  const copyAll = async () => {
    if (!(await copyText(draftAsText(draft), 'Copie:'))) return
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  // Estilo novo: fica na tag do título se ainda couber; senão vai para a descrição (ver placeStyle).
  const addStyle = (picked: string) => {
    const { tags, toDescription } = placeStyle(draft, picked)
    set('tags', tags)
    for (const style of toDescription) editorRef.current?.insertTag(style)
  }
  const removeStyle = (style: DraftStyle) => {
    if (style.source === 'tag')
      set(
        'tags',
        draft.tags.filter((other) => !sameTag(other, style.tag)),
      )
    else if (style.source === 'description') editorRef.current?.removeTag(style.tag)
  }

  // Preço: no título se couber; senão numa linha da descrição.
  const setPrice = (price: string) => set('price', price)
  const priceToDescription = (price: string) => {
    set('price', '')
    editorRef.current?.appendLine(descriptionPriceLine(price))
  }
  const movePriceFromName = () => {
    const found = draft.name.match(/\s*(?:\d+(?:[.,]\d+)?\s*€|€\s*\d+(?:[.,]\d+)?)/u)
    if (!found || !shownPrice) return
    set('name', draft.name.replace(found[0], '').trim())
    if (checkPrice(shownPrice.price, !!tag).level === 'error') priceToDescription(shownPrice.price)
    else setPrice(shownPrice.price)
  }

  const clear = () => {
    writeText(STORAGE_KEY, null)
    setDraft(emptyDraft(agendaToday()))
    setEditorKey((key) => key + 1)
  }

  return (
    <section className="mx-auto max-w-6xl space-y-4">
      <BackToLab />
      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,24rem)]">
        <Card
          as="form"
          className="space-y-4"
          onSubmit={(submit) => {
            submit.preventDefault()
            if (canSubmit && url) window.open(url, '_blank', 'noopener,noreferrer')
          }}
        >
          <div>
            <h2 className="text-lg font-semibold">Novo evento</h2>
            <p className="text-sm text-fg-muted">
              O título vai para o calendário como <code className="rounded bg-surface-muted px-1">Tag • Nome • Preço</code>, o formato que o
              app lê. Estilos e preço que não cabem no título vão para a descrição.
            </p>
          </div>

          <Field label="Nome do evento" error={nameError}>
            {(id) => <input id={id} required value={draft.name} onChange={(e) => set('name', e.target.value)} className={INPUT} />}
          </Field>

          <Field label="Estilos" hint={titleHint(styles, tag)}>
            {(id) => <StylePicker id={id} styles={styles} onPick={addStyle} onRemove={removeStyle} />}
          </Field>

          <div className="space-y-1">
            <span className="text-sm font-medium">Preço</span>
            <PriceTag
              shown={shownPrice}
              withTag={!!tag}
              onChange={setPrice}
              onToDescription={priceToDescription}
              onMoveFromName={movePriceFromName}
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <Field label="Data">
              {(id) => (
                <input id={id} type="date" required value={draft.date} onChange={(e) => set('date', e.target.value)} className={INPUT} />
              )}
            </Field>
            <Field label="Início">
              {(id) => (
                <input
                  id={id}
                  type="time"
                  required={!draft.allDay}
                  disabled={draft.allDay}
                  value={draft.startTime}
                  onChange={(e) => set('startTime', e.target.value)}
                  className={`${INPUT} disabled:opacity-50`}
                />
              )}
            </Field>
            <Field
              label="Fim"
              hint={!draft.allDay && draft.endTime && draft.endTime <= draft.startTime ? 'Termina no dia seguinte.' : undefined}
            >
              {(id) => (
                <input
                  id={id}
                  type="time"
                  disabled={draft.allDay}
                  value={draft.endTime}
                  onChange={(e) => set('endTime', e.target.value)}
                  className={`${INPUT} disabled:opacity-50`}
                />
              )}
            </Field>
          </div>
          <div className="flex flex-wrap gap-x-6 gap-y-2">
            <label className="inline-flex min-h-11 items-center gap-2 text-sm">
              <input type="checkbox" checked={draft.allDay} onChange={(e) => set('allDay', e.target.checked)} className="size-5" />
              Dia inteiro
            </label>
            <label className="inline-flex min-h-11 items-center gap-2 text-sm">
              Situação
              <select
                value={draft.status}
                onChange={(e) => set('status', e.target.value as EventDraft['status'])}
                className="h-11 rounded-lg border border-border bg-surface px-2"
              >
                <option value="">Confirmado</option>
                <option value="cancelled">Cancelado</option>
                <option value="postponed">Adiado</option>
              </select>
            </label>
          </div>

          <Field
            label="Local"
            hint={
              draft.location.trim()
                ? knownVenue
                  ? 'Local conhecido: aparece no mapa.'
                  : 'Local novo: sem coordenadas até entrar em src/content/venues.json.'
                : 'Nome, endereço (como no Google Maps). A lista sugere os locais já conhecidos.'
            }
          >
            {(id) => (
              <>
                <div className="relative">
                  <MapPinIcon
                    className={`pointer-events-none absolute top-3 left-3 size-5 ${knownVenue ? 'text-brand' : 'text-fg-muted'}`}
                    aria-hidden="true"
                  />
                  <input
                    id={id}
                    list={`${id}-venues`}
                    value={draft.location}
                    onChange={(e) => set('location', e.target.value)}
                    className={`${INPUT} pl-10`}
                    autoComplete="off"
                  />
                </div>
                <datalist id={`${id}-venues`}>
                  {KNOWN_VENUES.map((venue) => (
                    <option key={venue} value={venue} />
                  ))}
                </datalist>
              </>
            )}
          </Field>

          <Field
            label="Descrição"
            hint="Os estilos viram chips ao digitar (pode repetir) e os que não cabem no título entram aqui; arraste um chip para movê-lo. Links, @ dos organizadores, professores, DJs."
          >
            {(id) => (
              <DescriptionEditor
                key={editorKey}
                ref={editorRef}
                id={id}
                titleHasTag={!!tag}
                initialValue={draft.description}
                onChange={(description) => set('description', description)}
              />
            )}
          </Field>

          <Field label="Calendário" hint="Pré-seleciona o calendário no Google Agenda (só para quem pode editá-lo).">
            {(id) => (
              <select
                id={id}
                value={draft.calendar}
                onChange={(e) => set('calendar', e.target.value as EventDraft['calendar'])}
                className={INPUT}
              >
                <option value="">O meu (padrão)</option>
                {CALENDAR_SOURCES.map((source) => (
                  <option key={source} value={source}>
                    {CALENDARS[source].label} ({CALENDARS[source].calendarId})
                  </option>
                ))}
              </select>
            )}
          </Field>

          <div className="flex flex-wrap gap-2 border-t border-border pt-4">
            <Button type="submit" disabled={!canSubmit}>
              <ArrowSquareOutIcon className="size-5" aria-hidden="true" />
              Criar no Google Agenda
            </Button>
            <Button variant="secondary" onClick={() => void copyAll()}>
              <CopyIcon className="size-5" aria-hidden="true" />
              {copied ? 'Copiado!' : 'Copiar tudo'}
            </Button>
            <Button variant="ghost" onClick={clear}>
              <TrashIcon className="size-5" aria-hidden="true" />
              Limpar
            </Button>
          </div>
        </Card>

        <aside className="space-y-3 lg:sticky lg:top-4" aria-label="Prévia">
          <h2 className="text-sm font-semibold tracking-wide text-fg-muted uppercase">Prévia no app</h2>
          {event ? (
            <EventCard event={event} onOpen={() => undefined} />
          ) : (
            <Card className="text-sm text-fg-muted">Preencha a data e a hora para ver o card.</Card>
          )}
          <Card className="space-y-1 text-sm">
            <p className="text-fg-muted">Título no calendário</p>
            <code className="block break-words">{draftSummary(draft) || '—'}</code>
          </Card>
        </aside>
      </div>
    </section>
  )
}

/** O que os estilos fazem com o título. */
function titleHint(styles: readonly DraftStyle[], tag: string | undefined): string {
  const effective = effectiveTags(styles.map((style) => style.tag))
  if (effective.length === 0)
    return 'Os estilos citados no nome aparecem aqui. Os grupos incluem os estilos: com Latinas, Salsa e Bachata já estão incluídas.'
  if (tag && effective.length === 1) return `Um estilo: vai na tag do título ("${tag} • Nome • Preço").`
  if (tag) return `${effective.join(' + ')} formam ${tag}: vai na tag do título ("${tag} • Nome • Preço").`
  return `Vários estilos (${effective.join(', ')}): o título fica sem tag; os que não estão no nome vão para a descrição.`
}

function Field({ label, hint, error, children }: { label: string; hint?: string; error?: string; children: (id: string) => ReactNode }) {
  const id = useId()
  return (
    <div className="space-y-1">
      <label id={`${id}-label`} htmlFor={id} className="text-sm font-medium">
        {label}
      </label>
      {children(id)}
      {error ? <p className="text-xs text-red-700 dark:text-red-400">{error}</p> : hint && <p className="text-xs text-fg-muted">{hint}</p>}
    </div>
  )
}
