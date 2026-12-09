import { useMemo, useState } from 'react'
import { Card } from '../../../components/ui/Card'
import { Segmented } from '../../../components/ui/Segmented'
import type { DanceEvent } from '../../../domain/event'
import type { Genre } from '../../../domain/genres'
import { EventCard } from '../../../features/events/EventCard'
import { NoPriceChips, PriceChips, type PriceChipVariant } from '../../../features/price/PriceChips'
import { PriceDisplayOverride } from '../../../features/price/priceDisplayOverride'
import { useEventsInRange } from '../../../features/range/useEventsInRange'
import type { Locale } from '../../../i18n/locale'
import { LocaleOverride } from '../../../i18n/useI18n'
import { siteUrl, useDocumentHead } from '../../../seo/useDocumentHead'
import { BackToTest } from '../shared'
import { PRICE_CHIP_VARIANTS } from './chipVariants'
import { PRICE_FORMATS, type PriceFormatId } from './formatOptions'
import { PriceFormat } from './PriceFormat'

/** Preços com qualificação por valor (sócios, alunos, bebida, porta, horário…), para as variações de chips. */
const CHIP_SAMPLES = [
  '€5 for members / €10 for non-members',
  '5€ / 3€ for students of LeT',
  '10€ (8€ bebida incluída)',
  '20€ ou 15€ (alunos)',
  '7€ ou 9€ (porta)',
  '10€ até 01h após 12€',
  '5€ to 15€ (flexible)',
  '5€ ou Gratuito',
  '10€ com bebida',
  '10€ (consumo mínimo)',
  '€12 or €17 or €20',
  '15€ | 20€',
  '5€',
  'Gratuito',
  'Pago (5€?)',
]

/** Preços com mais de um valor, para os formatos em texto (antes dos chips). */
const TEXT_SAMPLES = [
  '5€ ou 10€',
  '€5 for members / €10 for non-members',
  '15€ | 20€',
  '€12 or €17 or €20',
  '5€ to 15€ (flexible)',
  '5€ / 3€ for students of LeT',
  '5€ ou Gratuito',
  '10€ (8€ bebida incluída)',
  '10€ até 01h após 12€',
  '7,50€ ou 10€',
  '5€',
  'Gratuito',
  'Pago (5€?)',
]

/** Formato do preço no card: uma variação de chips ou um formato em texto (separadores). */
type DisplayId = `chip:${PriceChipVariant}` | `text:${PriceFormatId}`

const DISPLAY_OPTIONS: { id: DisplayId; hint: string }[] = [
  ...PRICE_CHIP_VARIANTS.map((item) => ({ id: `chip:${item.id}` as const, hint: item.hint })),
  ...PRICE_FORMATS.map((item) => ({ id: `text:${item.id}` as const, hint: item.hint })),
]

function priceRenderer(display: DisplayId) {
  const [kind, id] = display.split(':') as ['chip', PriceChipVariant] | ['text', PriceFormatId]
  return (price: string, locale: Locale) =>
    kind === 'chip' ? <PriceChips price={price} variant={id} locale={locale} /> : <PriceFormat price={price} format={id} locale={locale} />
}

type CardSample = { title: string; tag: string; genres: Genre[]; place: string; price?: string; description?: string }

/** Cards de exemplo: preços que exercitam os chips, e os dois casos sem preço. */
const CARD_SAMPLES: CardSample[] = [
  {
    title: 'Mafondana Social',
    tag: 'Kizomba',
    genres: ['Kizomba'],
    place: 'Mafondana Café',
    price: '€5 for members / €10 for non-members',
  },
  {
    title: 'Milonga Lisboa em Tango',
    tag: 'Tango',
    genres: ['Tango'],
    place: 'Rua de Santa Apolónia 59',
    price: '5€ / 3€ for students of LeT',
  },
  { title: 'Latin Fiesta', tag: 'Salsa & Bachata', genres: ['Salsa', 'Bachata'], place: 'Iate Ben', price: '10€ (8€ bebida incluída)' },
  { title: 'Baile da Pista', tag: 'Forró', genres: ['Forró'], place: 'Lx Factory', price: '10€ até 01h após 12€' },
  { title: 'Swing Jam', tag: 'Swing', genres: ['Swing'], place: 'Little Big Apple', price: '15€ | 20€' },
  { title: 'Milonga Maluca', tag: 'Tango', genres: ['Tango'], place: 'Studio Bacalhau', price: '5€ to 15€ (flexible)' },
  {
    title: 'Roda de Samba',
    tag: 'Samba',
    genres: ['Samba'],
    place: 'Largo do Intendente',
    description: 'Entrada a combinar com a organização.',
  },
  { title: 'Prática aberta', tag: 'Zouk', genres: ['Zouk'], place: 'Estúdio 22' },
]

// Daqui a uma semana, às 21h: o card não aparece como encerrado.
const SAMPLE_START = new Date(Date.now() + 7 * 24 * 60 * 60_000)
SAMPLE_START.setHours(21, 0, 0, 0)

function sampleEvent(sample: CardSample, index: number): DanceEvent {
  const id = `sample-${index}`
  return {
    id,
    slug: id,
    title: sample.title,
    genres: sample.genres,
    rawTag: sample.tag,
    ...(sample.price ? { price: sample.price } : {}),
    start: SAMPLE_START,
    end: new Date(SAMPLE_START.getTime() + 3 * 60 * 60_000),
    allDay: false,
    venue: { location: sample.place, name: sample.place, address: '' },
    ...(sample.description ? { description: sample.description } : {}),
    links: [],
    calendarUrl: 'https://calendar.google.com/',
    source: 'pasdedeux',
  }
}

/**
 * Página de teste (/lab/price-formats, pública mas sem link no app): como o app mostra os preços (chips
 * com rótulo, `PriceChips` na variação `auto`) num card de evento de verdade, as variações de chips lado a
 * lado (com exemplos ou com os preços reais do calendário) e, como histórico, os formatos em texto de antes.
 */
export default function PriceFormats() {
  useDocumentHead({
    title: 'Formato de preços (lab)',
    description: 'Como o app exibe os preços',
    canonical: `${siteUrl()}lab/price-formats`,
    noindex: true,
  })
  const [locale, setLocale] = useState<Locale>('pt-BR')
  const [source, setSource] = useState<'samples' | 'real'>('samples')
  const events = useMemo(() => CARD_SAMPLES.map(sampleEvent), [])
  const [display, setDisplay] = useState<DisplayId>('chip:auto')
  const displayHint = DISPLAY_OPTIONS.find((option) => option.id === display)?.hint
  const renderPrice = useMemo(() => priceRenderer(display), [display])

  return (
    <section className="mx-auto max-w-6xl space-y-4">
      <BackToTest />
      <Card className="space-y-3">
        <h2 className="text-lg font-semibold">Formato de preços</h2>
        <p className="text-sm text-fg-muted">
          O app mostra o preço em <strong>chips com rótulo</strong> (variação “Rótulo no chip + grupo”): cada valor com a sua qualificação,
          lida do texto do calendário sem descartar nada (src/domain/price/labeledPrice.ts). Evento sem preço mostra “Ver descrição |
          Consultar organizador”.
        </p>
        <Segmented
          label="Idioma"
          options={[
            { value: 'pt-BR', label: 'Português' },
            { value: 'en-US', label: 'English' },
          ]}
          value={locale}
          onChange={setLocale}
        />
      </Card>

      <Card className="space-y-3">
        <h3 className="font-semibold">No card do evento (como no app)</h3>
        <p className="text-sm text-fg-muted">
          O mesmo card da agenda, com eventos de exemplo, no idioma escolhido acima. Troque o formato para ver cada variação de chips ou
          separador em texto no lugar real.
        </p>
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={display}
            onChange={(e) => setDisplay(e.target.value as DisplayId)}
            aria-label="Formato do preço no card"
            className="h-11 rounded-lg border-2 border-border bg-surface px-3 text-sm font-semibold"
          >
            <optgroup label="Chips">
              {PRICE_CHIP_VARIANTS.map((item) => (
                <option key={item.id} value={`chip:${item.id}`}>
                  {item.label}
                  {item.id === 'auto' ? ' (app)' : ''}
                </option>
              ))}
            </optgroup>
            <optgroup label="Texto (separadores)">
              {PRICE_FORMATS.map((item) => (
                <option key={item.id} value={`text:${item.id}`}>
                  {item.label}
                </option>
              ))}
            </optgroup>
          </select>
          <span className="text-sm text-fg-muted">{displayHint}</span>
        </div>
        <LocaleOverride value={locale}>
          <PriceDisplayOverride value={display === 'chip:auto' ? null : renderPrice}>
            <div className="grid gap-3 md:grid-cols-2">
              {events.map((event) => (
                <EventCard key={event.id} event={event} onOpen={() => {}} />
              ))}
            </div>
          </PriceDisplayOverride>
        </LocaleOverride>
      </Card>

      <Card className="space-y-3">
        <h2 className="text-lg font-semibold">Variações de chips</h2>
        <p className="text-sm text-fg-muted">
          A coluna “Rótulo no chip + grupo” é a usada no app; as outras ficam para comparar (src/features/price/PriceChips.tsx).
        </p>
        <Segmented
          label="Preços"
          className="flex w-full max-w-md"
          options={[
            { value: 'samples', label: 'Exemplos' },
            { value: 'real', label: 'Do calendário' },
          ]}
          value={source}
          onChange={setSource}
        />
      </Card>

      {source === 'samples' ? <ChipTable prices={CHIP_SAMPLES} locale={locale} /> : <RealChipTable locale={locale} />}

      <Card className="space-y-2">
        <h2 className="text-lg font-semibold">Antes dos chips: formatos em texto</h2>
        <p className="text-sm text-fg-muted">
          Histórico: as opções comparadas antes de o app passar a usar chips. O texto do calendário é padronizado
          (src/domain/price/translatePrice.ts) e separado em partes (src/domain/price/priceParts.ts); preço de um valor só aparece igual em
          todos.
        </p>
      </Card>
      <Card className="overflow-x-auto p-0">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-border text-fg-muted">
            <tr>
              <th scope="col" className="sticky left-0 bg-surface px-4 py-2 font-medium">
                No calendário
              </th>
              {PRICE_FORMATS.map((item) => (
                <th key={item.id} scope="col" className="px-4 py-2 font-medium whitespace-nowrap" title={item.hint}>
                  {item.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {TEXT_SAMPLES.map((price) => (
              <tr key={price} className="border-b border-border last:border-0">
                <PriceHeader price={price} />
                {PRICE_FORMATS.map((item) => (
                  <td key={item.id} className="px-4 py-2 align-top whitespace-nowrap">
                    <PriceFormat price={price} format={item.id} locale={locale} />
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
    </section>
  )
}

function PriceHeader({ price, count }: { price: string; count?: number }) {
  return (
    <th scope="row" className="sticky left-0 min-w-56 bg-surface px-4 py-2 align-top font-mono text-xs font-normal text-fg-muted">
      {price}
      {count !== undefined && <span className="block font-sans">{count === 1 ? '1 evento' : `${count} eventos`}</span>}
    </th>
  )
}

/** Uma linha por preço, uma coluna por variação; no fim, o caso sem preço. */
function ChipTable({ prices, locale }: { prices: { price: string; count?: number }[] | string[]; locale: Locale }) {
  const rows = prices.map((row) => (typeof row === 'string' ? { price: row } : row))
  return (
    <Card className="overflow-x-auto p-0">
      <table className="w-full text-left text-sm">
        <thead className="border-b border-border text-fg-muted">
          <tr>
            <th scope="col" className="sticky left-0 bg-surface px-4 py-2 font-medium">
              No calendário
            </th>
            {PRICE_CHIP_VARIANTS.map((item) => (
              <th
                key={item.id}
                scope="col"
                className={`px-4 py-2 font-medium whitespace-nowrap ${item.id === 'auto' ? 'text-brand' : ''}`}
                title={item.hint}
              >
                {item.label}
                {item.id === 'auto' && ' (app)'}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map(({ price, count }) => (
            <tr key={price} className="border-b border-border last:border-0">
              <PriceHeader price={price} count={count} />
              {PRICE_CHIP_VARIANTS.map((item) => (
                <td key={item.id} className={`px-4 py-2 align-top ${item.id === 'auto' ? 'bg-brand/5' : ''}`}>
                  <PriceChips price={price} variant={item.id} locale={locale} />
                </td>
              ))}
            </tr>
          ))}
          <tr>
            <th scope="row" className="sticky left-0 min-w-56 bg-surface px-4 py-2 align-top text-xs font-normal text-fg-muted">
              (sem preço, com descrição)
            </th>
            <td colSpan={PRICE_CHIP_VARIANTS.length} className="px-4 py-2 align-top">
              <LocaleOverride value={locale}>
                <NoPriceChips hasDescription />
              </LocaleOverride>
            </td>
          </tr>
        </tbody>
      </table>
    </Card>
  )
}

/** Preços distintos dos eventos dos próximos 180 dias, do mais comum ao menos comum. */
function RealChipTable({ locale }: { locale: Locale }) {
  const { query } = useEventsInRange()
  const prices = useMemo(() => {
    const counts = new Map<string, number>()
    for (const event of query.data ?? []) {
      const price = event.price?.trim()
      if (price) counts.set(price, (counts.get(price) ?? 0) + 1)
    }
    return [...counts].map(([price, count]) => ({ price, count })).sort((a, b) => b.count - a.count || a.price.localeCompare(b.price))
  }, [query.data])

  if (query.isPending) return <Card className="text-sm text-fg-muted">Carregando eventos…</Card>
  if (query.isError) return <Card className="text-sm text-fg-muted">Erro: {query.error.message}</Card>
  return (
    <>
      <p className="px-1 text-sm text-fg-muted">
        {prices.length} preços distintos em {query.data.length} eventos dos próximos 180 dias (período e tradução em /lab/prices).
      </p>
      <ChipTable prices={prices} locale={locale} />
    </>
  )
}
