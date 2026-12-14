import { ArrowCounterClockwiseIcon, ArrowSquareOutIcon, CopyIcon, MagicWandIcon, MapPinIcon, TrashIcon } from '@phosphor-icons/react'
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
import { type DescriptionFields, FIELD_LABEL, fieldsFromDescription, fillFromDescription } from './descriptionFields'
import { DESCRIPTION_SAMPLES } from './descriptionSamples'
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
/** Calendário escolhido, guardado à parte do rascunho: vale para os próximos eventos (e depois de "Limpar"). */
const CALENDAR_KEY = 'lab.newEvent.calendar'
const DEFAULT_CALENDAR: EventDraft['calendar'] = 'pasdedeux'
const isCalendar = (value: unknown): value is EventDraft['calendar'] =>
  value === '' || (CALENDAR_SOURCES as readonly unknown[]).includes(value)
const KNOWN_VENUES = Object.keys(venues)

/** Rascunho salvo com todos os campos de hoje (um salvo antes de um campo novo volta ao vazio). */
const isDraft = (value: unknown): value is EventDraft =>
  typeof value === 'object' && value !== null && Object.keys(emptyDraft('')).every((key) => key in value)

const LINK_BUTTON =
  'inline-flex cursor-pointer items-center gap-1 rounded font-semibold text-brand hover:underline disabled:cursor-default disabled:opacity-40 disabled:hover:no-underline focus-visible:outline-2 focus-visible:outline-brand'

const INPUT = 'h-11 w-full rounded-lg border border-border bg-surface px-3'

/**
 * Criar evento (/new): formulário com o card do app ao lado, montado pelo mesmo caminho dos
 * eventos do calendário (toDanceEvent). "Criar no Google Agenda" abre a agenda já preenchida; "Copiar
 * tudo" copia título, data, local, descrição e o link. O rascunho fica salvo no navegador.
 */
export default function NewEvent() {
  const [draft, setDraft] = useState<EventDraft>(() => ({
    ...readJson(STORAGE_KEY, emptyDraft(agendaToday()), isDraft),
    calendar: readJson(CALENDAR_KEY, DEFAULT_CALENDAR, isCalendar),
  }))
  const [copied, setCopied] = useState(false)
  // Último preenchimento pela descrição: os campos trocados e os valores de antes (para desfazer).
  const [filled, setFilled] = useState<{ keys: (keyof DescriptionFields)[]; before: DescriptionFields & { allDay: boolean } } | null>(null)
  // A descrição não é controlada: "Limpar" troca a key para ela recomeçar vazia.
  const [editorKey, setEditorKey] = useState(0)
  const editorRef = useRef<DescriptionEditorHandle>(null)
  const set = <K extends keyof EventDraft>(key: K, value: EventDraft[K]) => setDraft((current) => ({ ...current, [key]: value }))

  useEffect(() => writeJson(STORAGE_KEY, draft), [draft])
  useEffect(() => writeJson(CALENDAR_KEY, draft.calendar), [draft.calendar])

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

  // Descrição colada (ou exemplo): nome, data, horário e local saem dela (descriptionFields). Ao colar, só
  // os campos vazios ou no valor padrão; o botão "Preencher pela descrição" troca todos os encontrados.
  const fillFrom = (text: string, overwrite: boolean) => {
    const result = fillFromDescription(draft, fieldsFromDescription(text, agendaToday()), emptyDraft(agendaToday()), overwrite)
    if (!result.filled.length) {
      setFilled(null)
      return
    }
    const before = Object.fromEntries(result.filled.map((key) => [key, draft[key]]))
    setFilled({ keys: result.filled, before: { ...before, allDay: draft.allDay } })
    const changes = Object.fromEntries(result.filled.map((key) => [key, result.draft[key]]))
    setDraft((current) => ({ ...current, ...changes, allDay: result.draft.allDay }))
  }
  const undoFill = () => {
    if (!filled) return
    const { before } = filled
    setDraft((current) => ({ ...current, ...before }))
    setFilled(null)
  }

  // Exemplo de descrição (samples/*.md): recomeça o formulário (só o calendário escolhido fica) e preenche
  // tudo o que a descrição traz. Assim, trocar de exemplo troca também o nome, a data, o local e o título.
  const applySample = (text: string) => {
    const empty = emptyDraft(agendaToday())
    const start = { ...empty, calendar: draft.calendar }
    const result = fillFromDescription(start, fieldsFromDescription(text, agendaToday()), empty, true)
    setDraft({ ...result.draft, description: text })
    setFilled(
      result.filled.length
        ? {
            keys: result.filled,
            before: { ...Object.fromEntries(result.filled.map((key) => [key, start[key]])), allDay: start.allDay } as DescriptionFields & {
              allDay: boolean
            },
          }
        : null,
    )
    editorRef.current?.replaceText(text)
  }

  const clear = () => {
    writeText(STORAGE_KEY, null)
    setDraft({ ...emptyDraft(agendaToday()), calendar: draft.calendar })
    setEditorKey((key) => key + 1)
    setFilled(null)
  }

  return (
    <section className="mx-auto max-w-6xl space-y-4">
      <BackToLab />
      <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,24rem)]">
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

          {/* Passo 1: a descrição preenche o resto (nome, data, horário, local, estilos e preço). */}
          <div className="space-y-3">
            <Step number={1} title="Comece pela descrição">
              Cole a descrição de onde o evento foi divulgado (Instagram, site, WhatsApp) ou escreva aqui: nome, data, horário, local,
              estilos e preço saem dela.
            </Step>
            <Field
              label="Descrição"
              hint="O que o app identifica vira chip ao digitar: estilos (pode repetir), @perfis com o papel (promotor, DJ, professor), o local na linha do 📍 e o preço. Os estilos que não cabem no título entram aqui; arraste um chip para movê-lo."
            >
              {(id) => (
                <>
                  <div className="flex flex-wrap items-center gap-1.5 pb-1 text-xs">
                    <span className="text-fg-muted">Exemplos:</span>
                    {DESCRIPTION_SAMPLES.map((sample) => (
                      <button
                        key={sample.name}
                        type="button"
                        title={sample.text}
                        onClick={() => applySample(sample.text)}
                        className="cursor-pointer rounded-lg border border-dashed border-border px-2 py-1 font-semibold text-fg-muted hover:border-fg-muted/40 hover:text-fg focus-visible:outline-2 focus-visible:outline-brand"
                      >
                        {sample.name}
                      </button>
                    ))}
                  </div>
                  <DescriptionEditor
                    key={editorKey}
                    ref={editorRef}
                    id={id}
                    titleHasTag={!!tag}
                    hasLocation={!!draft.location.trim()}
                    initialValue={draft.description}
                    onChange={(description) => set('description', description)}
                    onPaste={(text) => fillFrom(text, false)}
                  />
                  <div className="flex flex-wrap items-center gap-2 pt-1.5 text-xs" aria-live="polite">
                    {filled ? (
                      <>
                        <span className="text-fg-muted">
                          Preenchido pela descrição: <b className="text-fg">{filled.keys.map((key) => FIELD_LABEL[key]).join(', ')}</b>.
                        </span>
                        <button type="button" onClick={undoFill} className={LINK_BUTTON}>
                          <ArrowCounterClockwiseIcon className="size-3.5" aria-hidden="true" />
                          Desfazer
                        </button>
                      </>
                    ) : null}
                    <button
                      type="button"
                      disabled={!draft.description.trim()}
                      onClick={() => fillFrom(draft.description, true)}
                      className={LINK_BUTTON}
                      title="Lê nome, data, início, fim e local da descrição e troca os campos (estilos e preço já vêm dela)"
                    >
                      <MagicWandIcon className="size-3.5" aria-hidden="true" />
                      Preencher os campos pela descrição
                    </button>
                  </div>
                </>
              )}
            </Field>
          </div>

          <Step number={2} title="Confira e complete o que faltar">
            Os campos abaixo vêm da descrição; preencha os que ficaram vazios e corrija o que o app leu errado.
          </Step>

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

          {/* Limpar à esquerda; à direita, Copiar tudo e a ação principal (Criar no Google Agenda) por último. Sem
              espaço numa linha, o que quebra fica à direita (justify-end). Presa embaixo enquanto o formulário rola:
              acima da barra de navegação (h-16) até `xl`, no fim da janela depois. Ocupa a largura do card (-mx-4)
              com o fundo dele, para os campos passarem por baixo. */}
          {/* No celular, só os ícones (o texto fica para o leitor de tela e no title): tudo numa linha. */}
          <div className="sticky bottom-[calc(4rem+env(safe-area-inset-bottom))] z-[5] -mx-4 -mb-4 flex justify-end gap-2 rounded-b-2xl border-t border-border bg-surface p-4 sm:flex-wrap xl:bottom-0">
            <Button variant="ghost" onClick={clear} className="mr-auto" title="Limpar">
              <TrashIcon className="size-5" aria-hidden="true" />
              <span className="max-sm:sr-only">Limpar</span>
            </Button>
            <Button variant="secondary" onClick={() => void copyAll()} title={copied ? 'Copiado!' : 'Copiar tudo'}>
              <CopyIcon className="size-5" aria-hidden="true" />
              <span className="max-sm:sr-only">{copied ? 'Copiado!' : 'Copiar tudo'}</span>
            </Button>
            <Button type="submit" disabled={!canSubmit} title="Criar no Google Agenda">
              <ArrowSquareOutIcon className="size-5" aria-hidden="true" />
              <span className="max-sm:sr-only">Criar no Google Agenda</span>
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

/** Passo do formulário: número na bolinha roxa, título e uma linha de explicação. */
function Step({ number, title, children }: { number: number; title: string; children: ReactNode }) {
  return (
    <div className="flex gap-2.5">
      <span aria-hidden="true" className="grid size-6 shrink-0 place-items-center rounded-full bg-brand text-xs font-bold text-brand-fg">
        {number}
      </span>
      <div>
        <h3 className="text-sm font-semibold">
          <span className="sr-only">{number}. </span>
          {title}
        </h3>
        <p className="text-xs text-fg-muted">{children}</p>
      </div>
    </div>
  )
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
