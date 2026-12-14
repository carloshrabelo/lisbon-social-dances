import { ArrowCounterClockwiseIcon, ArrowSquareOutIcon, CopyIcon, InfoIcon, MagicWandIcon, TrashIcon } from '@phosphor-icons/react'
import { type ReactNode, useEffect, useId, useMemo, useRef, useState } from 'react'
import { Button } from '../../../components/ui/Button'
import { Card } from '../../../components/ui/Card'
import { CALENDAR_SOURCES, CALENDARS } from '../../../domain/calendarSources'
import { toDanceEvent } from '../../../domain/event'
import { EventCard } from '../../../features/events/EventCard'
import { copyText } from '../../../lib/clipboard'
import { agendaToday } from '../../../lib/dates'
import { readJson, writeJson, writeText } from '../../../lib/storage'
import { useLocation, useNavigate } from 'react-router'
import type { DanceEvent } from '../../../domain/event'
import { BackToLab } from '../components/BackToLab'
import { DescriptionEditor, type DescriptionEditorHandle } from './DescriptionEditor'
import { type DescriptionFields, FIELD_LABEL, fieldsFromDescription, fillFromDescription } from './descriptionFields'
import { DESCRIPTION_SAMPLES } from './descriptionSamples'
import {
  checkPrice,
  descriptionPriceLine,
  draftAsText,
  draftFromEvent,
  draftPrice,
  type DraftStyle,
  draftStyles,
  draftSummary,
  draftTitleTag,
  draftToGCalEvent,
  emptyDraft,
  type EventDraft,
  googleCalendarCreateUrl,
  pickTitleStyle,
  withName,
  placeStyle,
} from './eventDraft'
import { PriceTag } from './PriceTag'
import { NameField } from './NameField'
import { StylePicker } from './StylePicker'
import { VenueInput } from './VenueInput'
import { KNOWN_VENUES } from './venueSearch'
import { effectiveTags, sameTag } from './styleTags'

const STORAGE_KEY = 'lab.newEvent.draft'
/** Calendário escolhido, guardado à parte do rascunho: vale para os próximos eventos (e depois de "Limpar"). */
const CALENDAR_KEY = 'lab.newEvent.calendar'
const DEFAULT_CALENDAR: EventDraft['calendar'] = 'pasdedeux'
const isCalendar = (value: unknown): value is EventDraft['calendar'] =>
  value === '' || (CALENDAR_SOURCES as readonly unknown[]).includes(value)

/** Edição em andamento (/edit/<id>): uma só, com o id do evento; abrir outro evento recomeça dele. */
const EDIT_KEY = 'lab.editEvent.draft'
type SavedEdit = { id: string; draft: EventDraft }

/** Rascunho salvo com todos os campos de hoje (um salvo antes de um campo novo volta ao vazio). */
const isDraft = (value: unknown): value is EventDraft =>
  typeof value === 'object' && value !== null && Object.keys(emptyDraft('')).every((key) => key in value)

const isSavedEdit = (value: unknown): value is SavedEdit =>
  typeof value === 'object' && value !== null && 'id' in value && 'draft' in value && isDraft(value.draft)

const LINK_BUTTON =
  'inline-flex cursor-pointer items-center gap-1 rounded font-semibold text-brand hover:underline disabled:cursor-default disabled:opacity-40 disabled:hover:no-underline focus-visible:outline-2 focus-visible:outline-brand'

const INPUT = 'h-11 w-full rounded-lg border border-border bg-surface px-3'

/** Criar evento (/new). */
export default function NewEvent() {
  return <EventForm />
}

/**
 * Formulário do evento com o card do app ao lado, montado pelo mesmo caminho dos eventos do calendário
 * (toDanceEvent). Criando: "Criar no Google Agenda" abre a agenda já preenchida. Editando (`edit`, em
 * /edit/<id>): começa com os dados do evento e "Editar no Google Agenda" copia a descrição e abre o evento lá
 * (o Google não aceita alterações por link). "Copiar tudo" copia título, data, local, descrição e o link. O
 * rascunho fica salvo no navegador.
 */
export function EventForm({ edit }: { edit?: DanceEvent }) {
  // "Duplicar" nos detalhes de um evento chega aqui com o evento no state da navegação: ele vira o rascunho.
  const location = useLocation()
  const navigate = useNavigate()
  const duplicateOf = (location.state as { duplicateOf?: DanceEvent } | null)?.duplicateOf
  const [draft, setDraft] = useState<EventDraft>(() => {
    if (edit) {
      const saved = readJson<SavedEdit | null>(EDIT_KEY, null, isSavedEdit)
      return saved?.id === edit.id ? saved.draft : draftFromEvent(edit)
    }
    if (duplicateOf) return draftFromEvent(duplicateOf)
    return {
      ...readJson(STORAGE_KEY, emptyDraft(agendaToday()), isDraft),
      calendar: readJson(CALENDAR_KEY, DEFAULT_CALENDAR, isCalendar),
    }
  })
  // Usado o evento, o state sai do histórico: recarregar a página fica com o rascunho editado, não volta à cópia.
  useEffect(() => {
    if (duplicateOf) void navigate('.', { replace: true, state: null })
  }, [duplicateOf, navigate])
  const [copied, setCopied] = useState(false)
  // Último preenchimento pela descrição: os campos trocados e os valores de antes (para desfazer).
  const [filled, setFilled] = useState<{ keys: (keyof DescriptionFields)[]; before: DescriptionFields & { allDay: boolean } } | null>(null)
  // A descrição não é controlada: "Limpar" troca a key para ela recomeçar vazia.
  const [editorKey, setEditorKey] = useState(0)
  const editorRef = useRef<DescriptionEditorHandle>(null)
  const set = <K extends keyof EventDraft>(key: K, value: EventDraft[K]) => setDraft((current) => ({ ...current, [key]: value }))

  // Editando, o rascunho do /new e o calendário lembrado ficam como estavam.
  useEffect(() => (edit ? writeJson(EDIT_KEY, { id: edit.id, draft }) : writeJson(STORAGE_KEY, draft)), [draft, edit])
  useEffect(() => {
    if (!edit) writeJson(CALENDAR_KEY, draft.calendar)
  }, [draft.calendar, edit])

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
  const canSubmit = edit ? !!edit.calendarUrl : !!url && !!draft.name.trim() && !priceError
  const [descriptionCopied, setDescriptionCopied] = useState(false)
  // Editar: a descrição vai para a área de transferência antes de abrir o evento (com a aba nova na frente, a
  // página perde o foco e o navegador recusa a cópia).
  const editInCalendar = async () => {
    if (!edit) return
    const copiedOk = await copyText(draft.description, 'Copie a descrição:')
    window.open(edit.calendarUrl, '_blank', 'noopener,noreferrer')
    setDescriptionCopied(copiedOk)
  }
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
  // os campos vazios ou no valor padrão; o botão "Preencher pela descrição" troca todos os encontrados, menos o
  // nome, que só entra se estiver vazio.
  const fillFrom = (text: string, overwrite: boolean) => {
    const result = fillFromDescription(
      draft,
      fieldsFromDescription(text, agendaToday()),
      emptyDraft(agendaToday()),
      overwrite,
      overwrite ? ['name'] : [],
    )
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

  // Limpar (criando) ou desfazer as alterações (editando: volta ao evento como está no calendário).
  const clear = () => {
    writeText(edit ? EDIT_KEY : STORAGE_KEY, null)
    setDraft(edit ? draftFromEvent(edit) : { ...emptyDraft(agendaToday()), calendar: draft.calendar })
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
            if (edit) void editInCalendar()
            else if (canSubmit && url) window.open(url, '_blank', 'noopener,noreferrer')
          }}
        >
          <div>
            <h2 className="text-lg font-semibold">{edit ? 'Editar evento' : 'Novo evento'}</h2>
            <p className="text-sm text-fg-muted">
              O título vai para o calendário como <code className="rounded bg-surface-muted px-1">Tag • Nome • Preço</code>, o formato que o
              app lê. Estilos e preço que não cabem no título vão para a descrição.
            </p>
          </div>
          {edit && <EditLimits copied={descriptionCopied} />}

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
                  {/* Exemplos recomeçam o formulário: só criando. */}
                  {!edit && (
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
                  )}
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
                      title="Lê data, início, fim e local da descrição e troca os campos; o nome, só se estiver vazio (estilos e preço já vêm dela)"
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
            {(id) => (
              <NameField
                id={id}
                name={draft.name}
                onName={(name) => setDraft((current) => withName(current, name))}
                tag={tag}
                styles={styles}
                onPick={(picked) => {
                  const result = pickTitleStyle(draft, picked)
                  if ('tags' in result) set('tags', result.tags)
                }}
                blocked={(picked) => {
                  const result = pickTitleStyle(draft, picked)
                  return 'reason' in result ? result.reason : undefined
                }}
                onRemove={removeStyle}
              />
            )}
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
                : 'Nome, endereço (como no Google Maps). A lista busca nos locais já conhecidos.'
            }
          >
            {(id) => <VenueInput id={id} value={draft.location} onChange={(value) => set('location', value)} />}
          </Field>

          <Field
            label="Calendário"
            hint={
              edit
                ? 'O calendário onde o evento está: para mudar, use "Mudar para…" no Google Agenda.'
                : 'Pré-seleciona o calendário no Google Agenda (só para quem pode editá-lo).'
            }
          >
            {(id) => (
              <select
                id={id}
                disabled={!!edit}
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
            <Button variant="ghost" onClick={clear} className="mr-auto" title={edit ? 'Desfazer alterações' : 'Limpar'}>
              {edit ? (
                <ArrowCounterClockwiseIcon className="size-5" aria-hidden="true" />
              ) : (
                <TrashIcon className="size-5" aria-hidden="true" />
              )}
              <span className="max-sm:sr-only">{edit ? 'Desfazer alterações' : 'Limpar'}</span>
            </Button>
            <Button variant="secondary" onClick={() => void copyAll()} title={copied ? 'Copiado!' : 'Copiar tudo'}>
              <CopyIcon className="size-5" aria-hidden="true" />
              <span className="max-sm:sr-only">{copied ? 'Copiado!' : 'Copiar tudo'}</span>
            </Button>
            <Button
              type="submit"
              disabled={!canSubmit}
              title={edit ? 'Copia a descrição e abre o evento no Google Agenda' : 'Criar no Google Agenda'}
            >
              <ArrowSquareOutIcon className="size-5" aria-hidden="true" />
              <span className="max-sm:sr-only">{edit ? 'Editar no Google Agenda' : 'Criar no Google Agenda'}</span>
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
            <div className="flex items-center justify-between gap-2">
              <p className="text-fg-muted">Título no calendário</p>
              {edit && <CopyTitle text={draftSummary(draft)} />}
            </div>
            <code className="block break-words">{draftSummary(draft) || '—'}</code>
          </Card>
        </aside>
      </div>
    </section>
  )
}

/**
 * Aviso da edição: o Google Agenda só preenche a criação pelo link; num evento que já existe, os campos são
 * trocados lá, à mão. O botão copia a descrição (o campo mais longo) e o título tem o próprio botão de copiar.
 */
function EditLimits({ copied }: { copied: boolean }) {
  return (
    <div role="note" className="flex gap-2 rounded-lg border border-brand/30 bg-brand/5 p-3 text-sm">
      <InfoIcon className="mt-0.5 size-5 shrink-0 text-brand" aria-hidden="true" />
      <div className="space-y-1">
        <p className="font-semibold">O Google Agenda não aceita alterações por link</p>
        <p className="text-fg-muted">
          Só a criação de um evento abre preenchida. Para editar, "Editar no Google Agenda" copia a descrição e abre o evento lá: clique em
          editar (o lápis), cole a descrição e troque à mão o que mudou (título, data, horário e local). O título já no formato está na
          prévia, com o botão de copiar.
        </p>
        {copied && <p className="font-semibold text-brand">Descrição copiada: é só colar no Google Agenda.</p>}
      </div>
    </div>
  )
}

/** Copiar o título no formato do calendário (editando, ele também é trocado à mão no Google Agenda). */
function CopyTitle({ text }: { text: string }) {
  const [copied, setCopied] = useState(false)
  return (
    <button
      type="button"
      disabled={!text}
      onClick={() =>
        void copyText(text, 'Copie o título:').then((ok) => {
          setCopied(ok)
          if (ok) setTimeout(() => setCopied(false), 2000)
        })
      }
      className={LINK_BUTTON}
    >
      <CopyIcon className="size-3.5" aria-hidden="true" />
      {copied ? 'Copiado!' : 'Copiar'}
    </button>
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
