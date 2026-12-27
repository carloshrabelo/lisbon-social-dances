import { CalendarBlankIcon, FunnelIcon, GearIcon, HeartIcon, MoonIcon, ShareNetworkIcon, SunIcon } from '@phosphor-icons/react'
import { type ReactNode, useLayoutEffect, useRef, useState } from 'react'
import { Logo } from '../../../components/Logo'
import LanguageToggle from '../../../components/LanguageToggle'
import ThemeToggle from '../../../components/ThemeToggle'
import { Button, buttonVariants, IconButton, iconButtonVariants } from '../../../puniui/components/ui/button'
import { Card } from '../../../puniui/components/ui/card'
import { Chip, ToggleChip } from '../../../puniui/components/ui/chip'
import { genreChipProps, OTHER_COLOR_CLASSES } from '../../../components/ui/genreColors'
import { Highlight } from '../../../puniui/components/ui/highlight'
import { Segmented } from '../../../puniui/components/ui/segmented'
import { Skeleton } from '../../../puniui/components/ui/skeleton'
import { Switch } from '../../../puniui/components/ui/switch'
import { Tooltip } from '../../../puniui/components/ui/tooltip'
import type { DanceEvent } from '../../../domain/event'
import { GENRES } from '../../../domain/genres'
import { EventCard, EventCardSkeleton } from '../../../features/events/EventCard'
import { EventStatusBadge } from '../../../features/events/EventStatusBadge'
import { NoPriceChips, PriceChips } from '../../../features/price/PriceChips'
import { CalendarPicker } from '../../../features/dates/CalendarPicker'
import { RangeFields } from '../../../features/range/RangeFields'
import { Loading, ReviewCardSkeleton, SpellingProgress, TableSkeleton } from '../../../features/review/ReviewParts'
import { agendaToday, type IsoDate } from '../../../lib/dates'
import { BackToLab } from '../components/BackToLab'
import { InfoLine } from '../components/EventDetailsAside'
import { DrawerSection } from '../components/SideDrawer'
import { ToggleGroup } from '../components/ToggleGroup'
import { useI18n } from '../../../i18n/useI18n'
import { FEATURE_FLAG_SURFACE } from '../../../lib/featureFlags'
import { cn } from '../../../puniui/lib/utils'

// Cores do tema (variáveis de src/index.css): as duas paletas lado a lado, cada uma num trecho com a própria classe (light ou dark).
const TOKENS = [
  ['bg', 'Fundo da página'],
  ['surface', 'Cards e painéis'],
  ['surface-muted', 'Hover, campos'],
  ['border', 'Bordas e base 3D'],
  ['fg', 'Texto'],
  ['fg-muted', 'Texto secundário'],
  ['brand', 'Roxo da logo: ação principal'],
  ['brand-shadow', 'Base 3D do roxo'],
  ['brand-fg', 'Texto sobre o roxo'],
  ['brand-ink', 'Roxo como texto'],
  ['pulse', 'Pulso do pino no mapa'],
  ['accent', 'Ciano: links, botão secundário'],
  ['badge', 'Rosa: contador'],
  ['badge-fg', 'Texto do contador'],
  ['header', 'Header'],
  ['header-fg', 'Texto do header'],
] as const

/** Amanhã, na hora dada (os exemplos ficam "por vir", sem o selo do momento). */
const tomorrow = (h: number, m = 0) => {
  const date = new Date()
  date.setDate(date.getDate() + 1)
  date.setHours(h, m, 0, 0)
  return date
}

/** Evento de exemplo para os cards (não vem do calendário). */
const SAMPLE: DanceEvent = {
  id: 'ui-kit-sample',
  slug: 'ui-kit-sample',
  title: 'Noite de Bachata e Salsa no Miradouro',
  genres: ['Salsa', 'Bachata'],
  rawTag: 'Salsa & Bachata',
  price: '5€ | 8€ com bebida',
  start: tomorrow(21),
  end: tomorrow(23, 59),
  allDay: false,
  venue: { location: 'Bar Exemplo, Lisboa', name: 'Bar Exemplo', address: 'Lisboa' },
  description: '🕗 21:00-22:00 Aula de bachata',
  links: [],
  calendarUrl: 'https://calendar.google.com/',
  source: 'pasdedeux',
}

const SAMPLES: { label: string; event: DanceEvent }[] = [
  { label: 'Padrão', event: SAMPLE },
  {
    label: 'Acontecendo agora',
    event: {
      ...SAMPLE,
      id: 'ui-kit-live',
      slug: 'ui-kit-live',
      start: new Date(Date.now() - 3_600_000),
      end: new Date(Date.now() + 7_200_000),
    },
  },
  { label: 'Sem preço, sem descrição', event: { ...SAMPLE, id: 'ui-kit-2', slug: 'ui-kit-2', price: undefined, description: undefined } },
  { label: 'Cancelado', event: { ...SAMPLE, id: 'ui-kit-3', slug: 'ui-kit-3', status: 'cancelled' } },
  {
    label: 'Estilo fora da lista',
    event: { ...SAMPLE, id: 'ui-kit-4', slug: 'ui-kit-4', genres: [], rawTag: 'Lindy Hop', title: 'Social' },
  },
]

/**
 * UI Kit (/lab/ui-kit): os componentes do app num lugar só, com as variações e os estados, para conferir o visual
 * (nos dois temas, trocando o tema no menu) e escolher o que usar numa tela nova. Sem i18n: não é para o público.
 */
/** Hoje na agenda (Lisboa), para o calendário de exemplo. */
const TODAY = agendaToday()

export default function UiKit() {
  const { locale } = useI18n()
  const [segment, setSegment] = useState<'list' | 'map' | 'both'>('list')
  const [on, setOn] = useState(true)
  const [pressed, setPressed] = useState<string[]>(['Salsa'])
  const [query, setQuery] = useState('bachata')
  const [withHint, setWithHint] = useState(false)
  const [pickedDay, setPickedDay] = useState<IsoDate>(TODAY)
  const [checks, setChecks] = useState<string[]>(['aliases', 'duplicates'])
  const [kinds, setKinds] = useState<string[]>(['missing', 'description', 'unknown'])
  const [classKinds, setClassKinds] = useState<string[]>(['yes', 'maybe'])
  const [calendars, setCalendars] = useState<string[]>(['pasdedeux'])
  const [from, setFrom] = useState<IsoDate>('2026-12-16')
  const [to, setTo] = useState<IsoDate>('2027-03-16')

  return (
    <div className="mx-auto grid max-w-7xl gap-x-10 gap-y-6 lg:grid-cols-[13rem_minmax(0,1fr)]">
      {/* Título e o tema da página (os componentes seguem ele). */}
      <header className="flex flex-wrap items-end justify-between gap-4 border-b-2 border-border pb-5 lg:col-span-2">
        <div className="max-w-2xl space-y-2">
          <h1 className="font-display text-3xl font-semibold">UI Kit</h1>
          <p className="text-muted-foreground">
            Os componentes do app, cada um com as variações e os estados, o import e um exemplo de uso. Seguem o tema escolhido ao lado; as
            cores mostram os dois.
          </p>
        </div>
        <ThemeToggle />
      </header>

      {/* Menu da biblioteca: categorias e componentes (âncoras na página). No celular, uma lista de links no topo. */}
      <aside className="lg:sticky lg:top-[calc(3.5rem+1.5rem)] lg:max-h-[calc(100dvh-6rem)] lg:self-start lg:overflow-y-auto">
        <nav aria-label="Componentes" className="space-y-4 text-sm">
          {NAV.map(({ group, items }) => (
            <div key={group} className="space-y-1">
              <p className="px-2 text-xs font-bold tracking-wide text-muted-foreground uppercase">{group}</p>
              <ul className="flex flex-wrap gap-1 lg:block">
                {items.map(({ id, name }) => (
                  <li key={id}>
                    <a
                      href={`#${id}`}
                      className="block rounded-lg px-2 py-1 font-semibold text-foreground hover:bg-muted hover:text-primary-ink focus-visible:outline-2 focus-visible:outline-primary"
                    >
                      {name}
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </nav>
      </aside>

      <div className="min-w-0 space-y-14">
        <Doc
          id="colors"
          name="Cores"
          path="src/index.css"
          description="As variáveis do tema, nos dois temas (independente do tema da página)."
        >
          <div className="grid gap-4 xl:grid-cols-2">
            <Palette theme="light" />
            <Palette theme="dark" />
          </div>
        </Doc>

        <Doc
          id="typography"
          name="Tipografia"
          path="Fredoka (font-display) · Nunito (texto)"
          description="Títulos em Fredoka; o resto em Nunito."
        >
          <Story name="Escala" code={'<h2 className="font-display text-lg font-semibold">'}>
            <div className="space-y-2">
              <p className="font-display text-2xl font-semibold">Título da página · text-2xl</p>
              <p className="font-display text-lg font-semibold">Título do card · text-lg</p>
              <p className="text-sm font-bold text-muted-foreground uppercase">Rótulo de seção · text-sm bold</p>
              <p>Texto corrido · text-base</p>
              <p className="text-sm text-muted-foreground">Texto secundário · text-sm text-muted-foreground</p>
              <p className="text-xs">Texto pequeno · text-xs</p>
            </div>
          </Story>
          <Story name="Logo" code="<Logo size={48} />">
            <Logo size={48} /> <span className="text-sm text-muted-foreground">64 a 256 px (WebP)</span>
          </Story>
        </Doc>

        <Doc
          id="button"
          name="Button"
          path="components/ui/Button.tsx"
          description="Ação com texto, 44 px de altura, com a base 3D do tema."
        >
          <Story name="Variantes" code={'<Button variant="secondary">Secondary</Button>'}>
            <Button>Primary</Button>
            <Button variant="secondary">Secondary</Button>
            <Button variant="ghost">Ghost</Button>
            <Button color="warning" className="border-dashed">
              Internal (flag)
            </Button>
          </Story>
          <Story name="Desabilitado" code="<Button disabled>Disabled</Button>">
            <Button disabled>Disabled</Button>
          </Story>
          <Story name="Link com cara de botão" code={"<a className={buttonVariants({ variant: 'secondary' })}>"}>
            <a href="#button" className={buttonVariants({ variant: 'secondary' })}>
              Link como botão
            </a>
          </Story>
        </Doc>

        <Doc
          id="icon-button"
          name="IconButton"
          path="puniui/components/ui/button.tsx"
          description="Só ícone, 44 × 44, com o nome no label (lido e no tooltip nativo)."
        >
          <Story name="Variantes" code={'<IconButton label="Compartilhar" icon={<ShareNetworkIcon />} />'}>
            <IconButton label="Compartilhar" icon={<ShareNetworkIcon className="size-5" />} />
            <IconButton label="Favorito" variant="secondary" icon={<HeartIcon className="size-5" />} />
            <IconButton label="Ajustes" variant="primary" icon={<GearIcon className="size-5" />} />
          </Story>
          <Story name="Ferramenta (ao lado da faixa de dias)" code={"className={iconButtonVariants({ variant: 'tool' })} aria-expanded"}>
            <button type="button" className={cn(iconButtonVariants({ variant: 'tool' }), 'size-14')} aria-label="Calendário">
              <CalendarBlankIcon className="size-6" aria-hidden="true" />
            </button>
            <button
              type="button"
              aria-expanded
              className={cn(iconButtonVariants({ variant: 'tool' }), 'size-14')}
              aria-label="Filtros (aberto)"
            >
              <FunnelIcon className="size-6" aria-hidden="true" />
            </button>
          </Story>
        </Doc>

        <Doc
          id="chip"
          name="Chip · ToggleChip"
          path="puniui/components/ui/chip.tsx · components/ui/genreColors.ts"
          description="Estilos na cor de cada um. Chip só mostra (28 px); ToggleChip liga e desliga (32 px)."
        >
          <Story name="Chip: estilos" code={'<Chip {...genreChipProps("Salsa")} />'}>
            {GENRES.map((genre) => (
              <Chip key={genre} {...genreChipProps(genre)} />
            ))}
            <Chip colorClassName={OTHER_COLOR_CLASSES}>Fora da lista</Chip>
            <Chip>Neutro</Chip>
          </Story>
          <Story name="ToggleChip: filtro" code={'<ToggleChip {...genreChipProps("Salsa")} pressed={on} onClick={toggle} />'}>
            {(['Salsa', 'Bachata', 'Kizomba'] as const).map((genre) => (
              <ToggleChip
                key={genre}
                {...genreChipProps(genre)}
                pressed={pressed.includes(genre)}
                onClick={() => setPressed((list) => (list.includes(genre) ? list.filter((g) => g !== genre) : [...list, genre]))}
              />
            ))}
            <ToggleChip {...genreChipProps('Latinas')} variant="group" pressed />
            <ToggleChip pressed={false} disabled>
              Desabilitado
            </ToggleChip>
          </Story>
        </Doc>

        <Doc
          id="status"
          name="EventStatusBadge"
          path="features/events/EventStatusBadge.tsx"
          description="Estado do evento. O “Agora” pulsa; o pequeno vai antes do título."
        >
          <Story name="Estados" code={'<EventStatusBadge status="live" small />'}>
            <EventStatusBadge status="live" />
            <EventStatusBadge status="live" small />
            <EventStatusBadge status="ended" />
            <EventStatusBadge status="cancelled" />
            <EventStatusBadge status="postponed" />
          </Story>
        </Doc>

        <Doc
          id="price"
          name="PriceChips"
          path="features/price/PriceChips.tsx"
          description="Preço do evento em chips, com os detalhes de cada valor."
        >
          <Story name="Variações" code={'<PriceChips price="5€ | 8€ com bebida" variant="auto" locale={locale} />'}>
            <PriceChips price="5€ | 8€ com bebida" variant="auto" locale={locale} />
            <PriceChips price="Gratuito" variant="auto" locale={locale} />
            <NoPriceChips hasDescription />
          </Story>
        </Doc>

        <Doc
          id="segmented"
          name="Segmented"
          path="components/ui/Segmented.tsx"
          description="Uma opção entre poucas (radiogroup). O fundo da marcada desliza ao trocar."
        >
          <Story name="Padrão" code={'<Segmented label="Visualização" value={value} onChange={setValue} options={[…]} />'}>
            <Segmented
              label="Visualização"
              value={segment}
              onChange={setSegment}
              options={[
                { value: 'list', label: 'Lista' },
                { value: 'map', label: 'Mapa' },
                { value: 'both', label: 'Os dois' },
              ]}
            />
          </Story>
          <Story name="Com ícones: Tema e Idioma" code="<ThemeToggle /> <LanguageToggle />">
            <ThemeToggle />
            <LanguageToggle />
          </Story>
          <Story
            name="soft, com Todos (primary) e toggle: qualquer clique troca · Revisão › Preço"
            code={"<Segmented soft options={[{ value: 'all', label: 'Todos sem preço', primary: true }, …]} />"}
          >
            <Segmented
              soft
              className="[&_[role=radio]]:flex-auto"
              label="Mostrar"
              value={withHint ? 'hint' : 'all'}
              onChange={() => setWithHint((value) => !value)}
              options={[
                { value: 'all', label: 'Todos sem preço', primary: true },
                { value: 'hint', label: 'Com valor na descrição' },
              ]}
            />
          </Story>
        </Doc>

        <Doc
          id="toggle-group"
          name="ToggleGroup"
          path="pages/lab/components/ToggleGroup.tsx"
          description="Várias opções ligadas ao mesmo tempo (pelo menos uma), nos botões do Segmented."
        >
          <Story name="Padrão · Revisão › Texto" code={'<ToggleGroup hideLabel label="Verificar" … />'}>
            <ToggleGroup
              label="Verificar"
              hideLabel
              className="w-max max-w-full"
              options={[
                { value: 'aliases', label: 'Perfis escritos errado' },
                { value: 'spelling', label: 'Ortografia' },
                { value: 'duplicates', label: 'Repetidos no dia' },
              ]}
              selected={checks}
              onChange={setChecks}
            />
          </Story>
          <Story name="Com Todos · Revisão › Local" code={'<ToggleGroup allLabel="Todos" … />'}>
            <ToggleGroup
              label="Mostrar"
              hideLabel
              className="w-max max-w-full"
              options={[
                { value: 'missing', label: 'Sem local' },
                { value: 'description', label: 'Local da descrição' },
                { value: 'unknown', label: 'Sem coordenadas' },
              ]}
              selected={kinds}
              onChange={setKinds}
              allLabel="Todos"
            />
          </Story>
          <Story name="Com Todos, alternate e animated · Revisão › Aulas" code={'<ToggleGroup allLabel="Todos" alternate animated … />'}>
            <ToggleGroup
              label="Mostrar"
              hideLabel
              className="w-max max-w-full"
              options={[
                { value: 'yes', label: 'Tem aula' },
                { value: 'maybe', label: 'Talvez' },
              ]}
              selected={classKinds}
              onChange={setClassKinds}
              allLabel="Todos"
              alternate
              animated
            />
          </Story>
        </Doc>

        <Doc id="switch" name="Switch" path="components/ui/Switch.tsx" description="Liga e desliga uma coisa só (role switch).">
          <Story name="Com rótulo" code="<Switch checked={on} onChange={setOn} label={…} />">
            <Switch checked={on} onChange={setOn} label={on ? 'Ligado' : 'Desligado'} />
          </Story>
        </Doc>

        <Doc id="tooltip" name="Tooltip" path="components/ui/Tooltip.tsx" description="Dica no hover e no foco do teclado.">
          <Story name="Passe o mouse ou foque" code={'<Tooltip label="Adicionar à agenda"><IconButton … /></Tooltip>'}>
            <Tooltip label="Adicionar à agenda" align="start">
              <IconButton label="Adicionar à agenda" variant="secondary" icon={<CalendarBlankIcon className="size-5" />} />
            </Tooltip>
          </Story>
        </Doc>

        <Doc
          id="calendar"
          name="CalendarPicker"
          path="features/dates/CalendarPicker.tsx"
          description="Escolher uma data (o popup do botão de calendário da agenda). Deslize para trocar de mês."
        >
          <Story name="Mês" code="<CalendarPicker value={day} today={today} onSelect={setDay} />">
            <div className="w-72 rounded-2xl border-2 border-border bg-card p-3">
              <CalendarPicker value={pickedDay} today={TODAY} onSelect={setPickedDay} />
            </div>
          </Story>
        </Doc>

        <Doc
          id="highlight"
          name="Highlight"
          path="components/ui/Highlight.tsx"
          description="Destaca no texto o que foi buscado (sem acento e sem caixa)."
        >
          <Story name="Busca" code={'<Highlight text={title} query={query} />'}>
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              aria-label="Busca"
              className="h-11 rounded-xl border-2 border-border bg-card px-3 text-sm"
            />
            <span>
              <Highlight text="Noite de Bachata e Salsa no Miradouro" query={query} />
            </span>
          </Story>
        </Doc>

        <Doc
          id="card"
          name="Card · Skeleton"
          path="components/ui/Card.tsx · Skeleton.tsx · lib/featureFlags.ts"
          description="Superfícies e o carregando."
        >
          <Story name="Superfícies" code={'<Card variant="panel">'}>
            <div className="grid w-full gap-4 sm:grid-cols-3">
              <Card>Card</Card>
              <Card variant="panel">Panel (flutuante)</Card>
              <div className={`${FEATURE_FLAG_SURFACE} p-4`}>Área de feature flag</div>
            </div>
          </Story>
          <Story name="Skeleton" code={'<Skeleton className="h-6 w-2/3" />'}>
            <Card className="w-full max-w-sm space-y-2">
              <Skeleton className="h-6 w-2/3" />
              <Skeleton className="h-4 w-1/2" />
              <Skeleton className="h-7 w-20 rounded-xl" />
            </Card>
          </Story>
        </Doc>

        <Doc
          id="event-card"
          name="EventCard"
          path="features/events/EventCard.tsx"
          description="O card da agenda (eventos de exemplo, amanhã às 21h)."
        >
          <div className="grid gap-4 xl:grid-cols-2">
            {SAMPLES.map(({ label, event }) => (
              <Story key={event.id} name={label}>
                <div className="w-full">
                  <EventCard event={event} onOpen={() => {}} />
                </div>
              </Story>
            ))}
            <Story name="Carregando" code="<EventCardSkeleton />">
              <div className="w-full">
                <EventCardSkeleton />
              </div>
            </Story>
          </div>
        </Doc>

        <Doc
          id="back-to-lab"
          name="BackToLab"
          path="pages/lab/components/BackToLab.tsx"
          description="Barra presa no topo das páginas do Lab. inline: só o link (na barra das abas da Revisão)."
        >
          <Story name="inline" code="<BackToLab inline />">
            <div className="flex h-11 w-full items-center rounded-xl border-2 border-border bg-background px-4">
              <BackToLab inline />
            </div>
          </Story>
        </Doc>

        <Doc
          id="calendar-bar"
          name="CalendarBar"
          path="pages/lab/components/CalendarBar.tsx · SourceFilter.tsx"
          description="Rodapé preso embaixo com os calendários; a seta oculta e vira um FAB com a contagem."
        >
          <Story name="Conteúdo do rodapé" code={'<CalendarBar count={n}><ToggleGroup framed={false} … /></CalendarBar>'}>
            <div className="w-full rounded-xl border-2 border-border bg-card/95 px-4 py-2">
              <ToggleGroup
                label="Calendários"
                framed={false}
                hideLabel
                options={[
                  { value: 'pasdedeux', label: 'Pas de Deux' },
                  { value: 'tangolx', label: 'Tango (tangolx.com)' },
                  { value: 'tradicionais', label: 'Danças tradicionais' },
                ]}
                selected={calendars}
                onChange={setCalendars}
              />
            </div>
          </Story>
        </Doc>

        <Doc id="range" name="RangeFields" path="features/range/RangeFields.tsx" description="Período De / Até das páginas da Revisão.">
          <Story name="Período" code="<RangeFields {...range} />">
            <RangeFields from={from} setFrom={setFrom} to={to} setTo={setTo} />
          </Story>
        </Doc>

        <Doc
          id="review-parts"
          name="ReviewParts · DrawerSection · InfoLine"
          path="features/review/ReviewParts.tsx · pages/lab/components"
          description="Carregando, progresso, esqueletos e as partes dos painéis do Lab."
        >
          <Story name="Carregando e progresso" code="<Loading /> <SpellingProgress done={12} total={28} />">
            <Loading />
            <div className="w-64">
              <SpellingProgress done={12} total={28} />
            </div>
          </Story>
          <Story
            name="Seção do drawer e linha de informação"
            code={'<DrawerSection title="Calendários">…</DrawerSection> <InfoLine label="…">'}
          >
            <div className="space-y-3 text-sm">
              <DrawerSection title="Calendários">
                <p>Pas de Deux · @ateterca</p>
              </DrawerSection>
              <InfoLine label="Valor na descrição">5€</InfoLine>
            </div>
          </Story>
          <Story name="Esqueletos" code="<TableSkeleton columns={[…]} /> <ReviewCardSkeleton />">
            <div className="w-full space-y-3">
              <TableSkeleton columns={['Quando', 'Título no calendário', 'Local']} rows={2} />
              <ReviewCardSkeleton />
            </div>
          </Story>
        </Doc>
      </div>
    </div>
  )
}

/** As cores de um tema, no fundo dele, com o valor de cada variável (lido do CSS aplicado ao trecho). */
function Palette({ theme }: { theme: 'light' | 'dark' }) {
  const ref = useRef<HTMLDivElement>(null)
  const [values, setValues] = useState<Record<string, string>>({})
  useLayoutEffect(() => {
    if (!ref.current) return
    const style = getComputedStyle(ref.current)
    setValues(Object.fromEntries(TOKENS.map(([token]) => [token, style.getPropertyValue(`--${token}`).trim()])))
  }, [])
  return (
    <div ref={ref} className={`${theme} space-y-3 rounded-2xl border-2 border-border bg-background p-4 text-foreground`}>
      <h3 className="flex items-center gap-2 text-sm font-bold">
        {theme === 'light' ? <SunIcon className="size-5" aria-hidden="true" /> : <MoonIcon className="size-5" aria-hidden="true" />}
        {theme === 'light' ? 'Claro' : 'Escuro'}
      </h3>
      <ul className="grid gap-2 sm:grid-cols-2">
        {TOKENS.map(([token, use]) => (
          <li key={token} className="flex items-center gap-3">
            <span className="size-9 shrink-0 rounded-xl border-2 border-border" style={{ background: `var(--${token})` }} />
            <span className="min-w-0 text-xs">
              <code className="block text-sm font-bold">--{token}</code>
              <code className="text-muted-foreground uppercase">{values[token]}</code>{' '}
              <span className="text-muted-foreground">· {use}</span>
            </span>
          </li>
        ))}
      </ul>
    </div>
  )
}

/** Categoria de cada componente no menu (a mesma ordem da página). */
const NAV: { group: string; items: { id: string; name: string }[] }[] = [
  {
    group: 'Fundamentos',
    items: [
      { id: 'colors', name: 'Cores' },
      { id: 'typography', name: 'Tipografia' },
    ],
  },
  {
    group: 'Ações',
    items: [
      { id: 'button', name: 'Button' },
      { id: 'icon-button', name: 'IconButton' },
    ],
  },
  {
    group: 'Exibição',
    items: [
      { id: 'chip', name: 'Chip · ToggleChip' },
      { id: 'status', name: 'EventStatusBadge' },
      { id: 'price', name: 'PriceChips' },
      { id: 'highlight', name: 'Highlight' },
    ],
  },
  {
    group: 'Controles',
    items: [
      { id: 'segmented', name: 'Segmented' },
      { id: 'toggle-group', name: 'ToggleGroup' },
      { id: 'switch', name: 'Switch' },
      { id: 'tooltip', name: 'Tooltip' },
      { id: 'calendar', name: 'CalendarPicker' },
    ],
  },
  {
    group: 'Superfícies',
    items: [
      { id: 'card', name: 'Card · Skeleton' },
      { id: 'event-card', name: 'EventCard' },
    ],
  },
  {
    group: 'Lab',
    items: [
      { id: 'back-to-lab', name: 'BackToLab' },
      { id: 'calendar-bar', name: 'CalendarBar' },
      { id: 'range', name: 'RangeFields' },
      { id: 'review-parts', name: 'ReviewParts' },
    ],
  },
]

const groupOf = (id: string) => NAV.find(({ items }) => items.some((item) => item.id === id))?.group

/** Página de um componente: categoria, nome, de onde importar, para que serve e os exemplos. */
function Doc({
  id,
  name,
  path,
  description,
  children,
}: {
  id: string
  name: string
  path: string
  description: string
  children: ReactNode
}) {
  return (
    <section id={id} aria-labelledby={`${id}-title`} className="scroll-mt-20 space-y-4">
      <header className="space-y-1.5 border-b-2 border-border pb-3">
        <p className="text-xs font-bold tracking-wide text-primary-ink uppercase">{groupOf(id)}</p>
        <h2 id={`${id}-title`} className="font-display text-2xl font-semibold">
          {name}
        </h2>
        <p className="text-sm text-muted-foreground">{description}</p>
        <code className="inline-block rounded-md bg-muted px-2 py-0.5 text-xs text-muted-foreground">{path}</code>
      </header>
      {children}
    </section>
  )
}

/**
 * Um exemplo: o nome, a prévia num quadro pontilhado e, embaixo, como usar. Sem overflow-hidden: popovers dos exemplos
 * (o calendário do RangeFields) passam da moldura; o quadro sem código arredonda os próprios cantos de baixo.
 */
function Story({ name, code, children }: { name: string; code?: string; children: ReactNode }) {
  return (
    <figure className="rounded-2xl border-2 border-border bg-card">
      <figcaption className="border-b-2 border-border px-4 py-2 text-xs font-bold text-muted-foreground">{name}</figcaption>
      <div className="flex flex-wrap items-center gap-3 bg-background last:rounded-b-[14px] [background-image:radial-gradient(var(--border)_1px,transparent_1px)] [background-size:16px_16px] p-6">
        {children}
      </div>
      {code && (
        <pre className="overflow-x-auto border-t-2 border-border px-4 py-2.5 text-xs text-muted-foreground">
          <code>{code}</code>
        </pre>
      )}
    </figure>
  )
}
