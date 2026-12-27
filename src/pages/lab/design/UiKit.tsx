import {
  ArrowSquareOutIcon,
  CalendarBlankIcon,
  CaretLeftIcon,
  ChatTextIcon,
  ChatsTeardropIcon,
  CompassIcon,
  ExportIcon,
  FunnelIcon,
  GearIcon,
  HeartIcon,
  ImageSquareIcon,
  MoonIcon,
  ShareNetworkIcon,
  SmileyIcon,
  SneakerMoveIcon,
  SunIcon,
} from '@phosphor-icons/react'
import { type ReactNode, useLayoutEffect, useRef, useState } from 'react'
import LanguageToggle from '../../../components/LanguageToggle'
import { Logo } from '../../../components/Logo'
import ThemeToggle from '../../../components/ThemeToggle'
import { genreChipProps, OTHER_COLOR_CLASSES } from '../../../components/ui/genreColors'
import type { DanceEvent } from '../../../domain/event'
import { GENRES } from '../../../domain/genres'
import { CalendarPicker } from '../../../features/dates/CalendarPicker'
import { EventCard, EventCardSkeleton } from '../../../features/events/EventCard'
import { EventStatusBadge } from '../../../features/events/EventStatusBadge'
import { NoPriceChips, PriceChips } from '../../../features/price/PriceChips'
import { DateRangeField } from '../../../features/range/DateRangeField'
import { Loading, ReviewCardSkeleton, SpellingProgress, TableSkeleton } from '../../../features/review/ReviewParts'
import { useI18n } from '../../../i18n/useI18n'
import { agendaToday, type IsoDate } from '../../../lib/dates'
import { FEATURE_FLAG_SURFACE } from '../../../lib/featureFlags'
import { AppBar } from '../../../puniui/components/ui/app-bar'
import { BottomNavigation } from '../../../puniui/components/ui/bottom-navigation'
import { BottomSheet } from '../../../puniui/components/ui/bottom-sheet'
import { Button, buttonVariants, IconButton, iconButtonVariants } from '../../../puniui/components/ui/button'
import { Card } from '../../../puniui/components/ui/card'
import { Checkbox } from '../../../puniui/components/ui/checkbox'
import { Chip, ToggleChip } from '../../../puniui/components/ui/chip'
import { Empty } from '../../../puniui/components/ui/empty'
import { Highlight } from '../../../puniui/components/ui/highlight'
import { Result } from '../../../puniui/components/ui/result'
import { Segmented } from '../../../puniui/components/ui/segmented'
import { Select } from '../../../puniui/components/ui/select'
import { Skeleton } from '../../../puniui/components/ui/skeleton'
import { SpeedDial } from '../../../puniui/components/ui/speed-dial'
import { Spinner } from '../../../puniui/components/ui/spinner'
import { Switch } from '../../../puniui/components/ui/switch'
import { Tabs } from '../../../puniui/components/ui/tabs'
import { TextField } from '../../../puniui/components/ui/text-field'
import { TimeField } from '../../../puniui/components/ui/time-field'
import { ToggleGroup } from '../../../puniui/components/ui/toggle-group'
import { Tooltip } from '../../../puniui/components/ui/tooltip'
import { cn } from '../../../puniui/lib/utils'
import { InfoLine } from '../components/EventDetailsAside'
import { DrawerSection } from '../components/SideDrawer'
import { track } from '../../../analytics/track'

/** Documentação da PuniUI (Storybook publicado). */
const PUNIUI_DOCS = 'https://carloshrabelo.dev/puniui/'
const docsUrl = (id: string) => `${PUNIUI_DOCS}?path=/docs/${id}`

// Tokens do tema com os nomes da PuniUI (shadcn/ui), mais os do app (header, pulso do mapa).
const TOKENS = [
  ['background', 'Fundo da página'],
  ['card', 'Cards e painéis'],
  ['muted', 'Hover, campos'],
  ['border', 'Bordas e base 3D'],
  ['foreground', 'Texto'],
  ['muted-foreground', 'Texto secundário'],
  ['primary', 'Roxo da logo: ação principal'],
  ['primary-shadow', 'Base 3D do roxo'],
  ['primary-foreground', 'Texto sobre o roxo'],
  ['primary-ink', 'Roxo como texto'],
  ['secondary-foreground', 'Ciano: links, botão secundário'],
  ['badge', 'Rosa: contador'],
  ['badge-foreground', 'Texto do contador'],
  ['pulse', 'Pulso do pino no mapa (app)'],
  ['header', 'Header (app)'],
  ['header-fg', 'Texto do header (app)'],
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

/** Hoje na agenda (Lisboa), para o calendário de exemplo. */
const TODAY = agendaToday()

/**
 * UI Kit (/lab/ui-kit): os componentes que o app usa, no mesmo agrupamento da documentação da PuniUI (de onde eles
 * vêm, copiados em src/puniui), com o link para a página de cada um lá, e o que é só do app: as paletas, as cores
 * dos estilos e as peças próprias (Logo, seletores de tema e idioma, banners, cards). Sem i18n: não é para o público.
 */
export default function UiKit() {
  const { locale } = useI18n()
  const [segment, setSegment] = useState<'list' | 'map' | 'both'>('list')
  const [on, setOn] = useState(true)
  const [checked, setChecked] = useState(true)
  const [pressed, setPressed] = useState<string[]>(['Salsa'])
  const [query, setQuery] = useState('bachata')
  const [pickedDay, setPickedDay] = useState<IsoDate>(TODAY)
  const [time, setTime] = useState<string | null>('21:00')
  const [calendar, setCalendar] = useState('pasdedeux')
  const [checks, setChecks] = useState<string[]>(['aliases', 'duplicates'])
  const [kinds, setKinds] = useState<string[]>(['missing', 'description', 'unknown'])
  const [from, setFrom] = useState<IsoDate>('2026-12-16')
  const [to, setTo] = useState<IsoDate>('2027-03-16')
  const [tab, setTab] = useState('/review')
  const [nav, setNav] = useState('#agenda')
  const [sheet, setSheet] = useState(false)

  return (
    <div className="mx-auto grid max-w-7xl gap-x-10 gap-y-6 lg:grid-cols-[13rem_minmax(0,1fr)]">
      <header className="flex flex-wrap items-end justify-between gap-4 border-b-2 border-border pb-5 lg:col-span-2">
        <div className="max-w-2xl space-y-2">
          <h2 className="font-display text-3xl font-semibold">UI Kit</h2>
          <p className="text-muted-foreground">
            Os componentes vêm da{' '}
            <a
              {...track('design.docs', 'puniui')}
              href={PUNIUI_DOCS}
              target="_blank"
              rel="noopener noreferrer"
              className="font-bold text-primary-ink hover:underline"
            >
              PuniUI
            </a>
            , copiados sem alterações em <code className="text-sm">src/puniui</code> (ver{' '}
            <code className="text-sm">src/puniui/PUNIUI.md</code>
            ). Aqui ficam os que o app usa, agrupados como na documentação dela e com o link para cada página, e o que é só do app: paletas,
            cores dos estilos e peças próprias.
          </p>
        </div>
        <ThemeToggle />
      </header>

      <aside className="lg:sticky lg:top-[calc(3.5rem+1.5rem)] lg:max-h-[calc(100dvh-6rem)] lg:self-start lg:overflow-y-auto">
        <nav aria-label="Componentes" className="space-y-4 text-sm">
          {NAV.map(({ group, items }) => (
            <div key={group} className="space-y-1">
              <p className="px-2 text-xs font-bold tracking-wide text-muted-foreground uppercase">{group}</p>
              <ul className="flex flex-wrap gap-1 lg:block">
                {items.map(({ id, name }) => (
                  <li key={id}>
                    <a
                      {...track('design.section', id)}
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
        {/* ── Do app: fundamentos ── */}
        <Doc
          id="colors"
          name="Paletas"
          path="src/index.css"
          description="Os tokens nos temas do app, lado a lado (independente do tema da página): claro, escuro, a paleta Açúcar FM e um trecho claro dentro do escuro."
        >
          <div className="grid gap-4 xl:grid-cols-2">
            <Palette theme="light" title="Claro" />
            <Palette theme="dark" title="Escuro" />
            <Palette theme="light" palette="acucar" title="Açúcar FM (data-palette)" />
            <div className="dark rounded-2xl bg-background p-3">
              <Palette theme="light" title="Claro dentro do escuro (.light)" />
            </div>
          </div>
        </Doc>

        <Doc
          id="genres"
          name="Cores dos estilos"
          path="components/ui/genreColors.ts"
          description="A cor de cada estilo, no Chip da PuniUI (genreChipProps). As opções comparadas estão em /lab/genre-colors."
        >
          <Story name="Estilos" code={'<Chip {...genreChipProps("Salsa")} />'}>
            {GENRES.map((genre) => (
              <Chip key={genre} {...genreChipProps(genre)} />
            ))}
            <Chip colorClassName={OTHER_COLOR_CLASSES}>Fora da lista</Chip>
          </Story>
        </Doc>

        <Doc
          id="typography"
          name="Tipografia e logo"
          path="Fredoka (font-display) · Nunito (texto) · components/Logo.tsx"
          description="Títulos em Fredoka; o resto em Nunito. A logo em WebP, de 64 a 256 px."
        >
          <Story name="Escala" code={'<h2 className="font-display text-lg font-semibold">'}>
            <div className="space-y-2">
              <p className="font-display text-2xl font-semibold">Título da página · text-2xl</p>
              <p className="font-display text-lg font-semibold">Título do card · text-lg</p>
              <p className="text-sm font-bold text-muted-foreground uppercase">Rótulo de seção · text-sm bold</p>
              <p>Texto corrido · text-base</p>
              <p className="text-sm text-muted-foreground">Texto secundário · text-sm text-muted-foreground</p>
            </div>
          </Story>
          <Story name="Logo" code="<Logo size={48} />">
            <Logo size={48} />
          </Story>
        </Doc>

        {/* ── Inputs ── */}
        <Doc
          id="button"
          name="Button"
          docs="components-inputs-buttons-button--docs"
          path="puniui/components/ui/button.tsx"
          description="Ação com texto, 44 px, com a base 3D. A cor warning tracejada marca o que é interno (feature flag)."
        >
          <Story name="Variantes" code={'<Button variant="secondary" startIcon={…}>'}>
            <Button>Primary</Button>
            <Button variant="secondary" startIcon={<ShareNetworkIcon className="size-5" aria-hidden="true" />}>
              Secondary
            </Button>
            <Button variant="ghost">Ghost</Button>
            <Button color="warning" className="border-dashed">
              Interno (flag)
            </Button>
            <Button disabled>Desabilitado</Button>
          </Story>
          <Story name="Link com cara de botão" code={"<Link className={buttonVariants({ variant: 'secondary' })}>"}>
            <a href="#button" className={buttonVariants({ variant: 'secondary' })}>
              Link como botão
            </a>
          </Story>
        </Doc>

        <Doc
          id="icon-button"
          name="IconButton"
          docs="components-inputs-buttons-button--docs"
          path="puniui/components/ui/button.tsx"
          description="Só ícone, 44 × 44, com o nome no label. A variante tool é a dos botões ao lado da faixa de dias."
        >
          <Story name="Variantes" code={'<IconButton label="Compartilhar" icon={<ShareNetworkIcon />} />'}>
            <IconButton label="Compartilhar" icon={<ShareNetworkIcon className="size-5" />} />
            <IconButton label="Favorito" variant="secondary" icon={<HeartIcon className="size-5" />} />
            <IconButton label="Ajustes" variant="primary" icon={<GearIcon className="size-5" />} />
          </Story>
          <Story name="tool (calendário e filtro)" code={"className={iconButtonVariants({ variant: 'tool' })} aria-expanded"}>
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
          id="toggle-button"
          name="Segmented · ToggleGroup"
          docs="components-inputs-buttons-toggle-button--docs"
          path="puniui/components/ui/segmented.tsx · toggle-group.tsx"
          description="Uma opção entre poucas (Segmented) ou várias ligadas ao mesmo tempo (ToggleGroup, pelo menos uma)."
        >
          <Story name="Segmented" code={'<Segmented label="Visualização" value={value} onChange={setValue} options={[…]} />'}>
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
          <Story name="ToggleGroup · Revisão › Texto" code={'<ToggleGroup hideLabel label="Verificar" … />'}>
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
        </Doc>

        <Doc
          id="text-field"
          name="TextField"
          docs="components-inputs-text-numbers-text-field--docs"
          path="puniui/components/ui/text-field.tsx"
          description="Campo de texto (as buscas do Lab)."
        >
          <Story name="Busca" code={'<TextField type="search" label="Buscar" hideLabel />'}>
            <TextField type="search" label="Buscar nome ou endereço" hideLabel placeholder="Buscar nome ou endereço" className="w-72" />
          </Story>
        </Doc>

        <Doc
          id="selection"
          name="Switch · Checkbox · Select"
          docs="components-inputs-selection-switch--docs"
          path="puniui/components/ui/switch.tsx · checkbox.tsx · select.tsx"
          description="Liga e desliga (feature flags), marca (Dia inteiro, título dos grupos do filtro) e escolhe numa lista (Calendário, correções)."
        >
          <Story name="Switch e Checkbox" code="<Switch checked={on} onChange={setOn} label={…} /> <Checkbox label=… />">
            <Switch checked={on} onChange={setOn} label={on ? 'Ligado' : 'Desligado'} />
            <Checkbox label="Dia inteiro" checked={checked} onChange={setChecked} />
            <Checkbox label="Latinas (parte marcada)" checked={false} indeterminate onChange={() => {}} />
          </Story>
          <Story name="Select" code={'<Select label="Calendário" value={value} onChange={setValue} options={[…]} />'}>
            <Select
              label="Calendário"
              value={calendar}
              onChange={setCalendar}
              className="w-72"
              options={[
                { value: 'pasdedeux', label: 'Pas de Deux' },
                { value: 'tangolx', label: 'Tango (tangolx.com)' },
                { value: 'tradicionais', label: 'Danças tradicionais' },
              ]}
            />
          </Story>
        </Doc>

        <Doc
          id="pickers"
          name="Calendar · DatePicker (período) · TimeField"
          docs="components-inputs-pickers-date-picker--docs"
          path="features/dates/CalendarPicker.tsx · features/range/DateRangeField.tsx · puniui/components/ui/time-field.tsx"
          description="O calendário da faixa de dias (deslize para trocar de mês), o período da Revisão e o horário do Novo evento."
        >
          <Story name="Calendário do app" code="<CalendarPicker value={day} today={today} onSelect={setDay} />">
            <div className="w-72 rounded-2xl border-2 border-border bg-card p-3">
              <CalendarPicker value={pickedDay} today={TODAY} onSelect={setPickedDay} />
            </div>
          </Story>
          <Story name="Período e horário" code="<DateRangeField {...range} /> <TimeField label=… />">
            <DateRangeField from={from} setFrom={setFrom} to={to} setTo={setTo} />
            <TimeField
              label="Início"
              value={time}
              onChange={setTime}
              locale="pt-BR"
              openLabel="Escolher horário"
              nowText="Agora"
              doneText="Pronto"
            />
          </Story>
        </Doc>

        {/* ── Data display ── */}
        <Doc
          id="chip"
          name="Chip · ToggleChip"
          docs="components-data-display-chip--docs"
          path="puniui/components/ui/chip.tsx"
          description="Chip só mostra (28 px); ToggleChip liga e desliga (32 px), neutro quando desligado."
        >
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
            <Chip>Neutro</Chip>
          </Story>
        </Doc>

        <Doc
          id="highlight"
          name="Highlight"
          docs="components-data-display-highlight--docs"
          path="puniui/components/ui/highlight.tsx"
          description="Destaca no texto o que foi buscado (sem acento e sem caixa), com as regras da busca."
        >
          <Story name="Busca" code={'<Highlight text={title} query={query} />'}>
            <TextField label="Busca" hideLabel value={query} onChange={(event) => setQuery(event.target.value)} className="w-56" />
            <span>
              <Highlight text="Noite de Bachata e Salsa no Miradouro" query={query} />
            </span>
          </Story>
        </Doc>

        <Doc
          id="tooltip"
          name="Tooltip"
          docs="components-data-display-tooltip--docs"
          path="puniui/components/ui/tooltip.tsx"
          description="Dica no hover e no foco do teclado."
        >
          <Story name="Passe o mouse ou foque" code={'<Tooltip label="Adicionar à agenda"><IconButton … /></Tooltip>'}>
            <Tooltip label="Adicionar à agenda" align="start">
              <IconButton label="Adicionar à agenda" variant="secondary" icon={<CalendarBlankIcon className="size-5" />} />
            </Tooltip>
          </Story>
        </Doc>

        <Doc
          id="empty"
          name="Empty"
          docs="components-data-display-empty--docs"
          path="puniui/components/ui/empty.tsx"
          description="Lista vazia: a agenda sem eventos, o mapa sem eventos no dia e as Escolas."
        >
          <Story name="Agenda e mapa" code={'<Empty image={<CalendarXIcon />} description={…} />'}>
            <Empty description="Nenhum evento encontrado a partir desta data." />
            <Card className="w-64">
              <Empty image="simple" size="small" description="Nenhum evento neste dia." className="py-0" />
            </Card>
          </Story>
        </Doc>

        {/* ── Feedback ── */}
        <Doc
          id="progress"
          name="Spinner · ProgressBar"
          docs="components-feedback-progress--docs"
          path="puniui/components/ui/spinner.tsx · progress-bar.tsx · features/review/ReviewParts.tsx"
          description="Carregando e o progresso da verificação de ortografia (Loading e SpellingProgress, com os textos do Lab)."
        >
          <Story name="Revisão" code="<Loading /> <SpellingProgress done={12} total={28} />">
            <Loading />
            <Spinner color="primary" />
            <div className="w-72">
              <SpellingProgress done={12} total={28} />
            </div>
          </Story>
        </Doc>

        <Doc
          id="result"
          name="Result"
          docs="components-feedback-result--docs"
          path="puniui/components/ui/result.tsx"
          description="Página não encontrada (404) e erro de rota (500)."
        >
          <Story name="404" code={'<Result status="404" title=… subtitle=… extra=… />'}>
            <Result
              status="404"
              title="Página não encontrada"
              subtitle="O endereço pode ter mudado."
              extra={<Button>Voltar para a agenda</Button>}
              className="w-full"
            />
          </Story>
        </Doc>

        <Doc
          id="skeleton"
          name="Skeleton"
          docs="components-feedback-skeleton--docs"
          path="puniui/components/ui/skeleton.tsx"
          description="O carregando, nas medidas do conteúdo real."
        >
          <Story name="Card e tabelas" code={'<Skeleton className="h-6 w-2/3" /> <EventCardSkeleton /> <TableSkeleton … />'}>
            <Card className="w-full max-w-sm space-y-2">
              <Skeleton className="h-6 w-2/3" />
              <Skeleton className="h-4 w-1/2" />
              <Skeleton className="h-7 w-20 rounded-xl" />
            </Card>
            <div className="w-full space-y-3">
              <TableSkeleton columns={['Quando', 'Título no calendário', 'Local']} rows={2} />
              <ReviewCardSkeleton />
            </div>
          </Story>
        </Doc>

        {/* ── Surfaces ── */}
        <Doc
          id="app-bar"
          name="AppBar"
          docs="components-surfaces-app-bar--docs"
          path="puniui/components/ui/app-bar.tsx · components/Header.tsx"
          description="A barra do topo. No Lab, ela mostra o voltar e “Lab · ferramenta”, com as abas embaixo quando há."
        >
          <Story name="Página do Lab" code="<AppBar>…</AppBar>">
            <div className="w-full overflow-hidden rounded-xl border-2 border-border">
              <AppBar sticky={false} className="bg-header text-header-fg">
                <IconButton label="Voltar ao Lab" edge="start" icon={<CaretLeftIcon weight="bold" className="size-6" />} />
                <span className="font-display text-xl font-bold">Lab</span>
                <span aria-hidden="true" className="opacity-60">
                  ·
                </span>
                <span className="truncate font-display text-xl font-semibold opacity-80">Revisão</span>
              </AppBar>
              <Tabs
                label="Abas"
                value={tab}
                onChange={setTab}
                activation="manual"
                className="bg-header px-2"
                tabs={[
                  { value: '/review', label: 'Texto' },
                  { value: '/review/no-price', label: 'Preço' },
                  { value: '/review/no-venue', label: 'Local' },
                ]}
              />
            </div>
          </Story>
        </Doc>

        <Doc
          id="card"
          name="Card"
          docs="components-surfaces-card--docs"
          path="puniui/components/ui/card.tsx · lib/featureFlags.ts"
          description="Superfícies: o card, o painel flutuante e a área de feature flag do app."
        >
          <Story name="Superfícies" code={'<Card variant="panel">'}>
            <div className="grid w-full gap-4 sm:grid-cols-3">
              <Card>Card</Card>
              <Card variant="panel">Panel (flutuante)</Card>
              <div className={`${FEATURE_FLAG_SURFACE} p-4`}>Área de feature flag</div>
            </div>
          </Story>
        </Doc>

        {/* ── Navigation ── */}
        <Doc
          id="bottom-navigation"
          name="BottomNavigation · SideNav"
          docs="components-navigation-bottom-navigation--docs"
          path="puniui/components/ui/bottom-navigation.tsx · side-nav.tsx · components/navLinks.tsx"
          description="O menu do app: embaixo até 1279 px, na coluna lateral depois. O Lab fica em âmbar."
        >
          <Story name="Barra de baixo" code="<BottomNavigation label=… items=… renderLink={renderNavLink} />">
            <div className="w-full max-w-md overflow-hidden rounded-xl border-2 border-border">
              <BottomNavigation
                label="Navegação de exemplo"
                fixed={false}
                renderLink={({ href, ...props }) => (
                  <a
                    href={href}
                    {...props}
                    onClick={(event) => {
                      event.preventDefault()
                      setNav(href)
                    }}
                  />
                )}
                items={[
                  { href: '#agenda', label: 'Agenda', icon: SneakerMoveIcon },
                  { href: '#explorar', label: 'Explorar', icon: CompassIcon },
                  { href: '#comunidade', label: 'Comunidade', icon: ChatsTeardropIcon },
                  { href: '#sobre', label: 'Sobre', icon: SmileyIcon },
                ].map((item) => ({ ...item, active: item.href === nav }))}
              />
            </div>
          </Story>
        </Doc>

        <Doc
          id="speed-dial"
          name="SpeedDial"
          docs="components-navigation-speed-dial--docs"
          path="puniui/components/ui/speed-dial.tsx · features/weekShot/WeekShotButton.tsx"
          description="O Exportar da agenda: abre as opções em cascata."
        >
          <Story name="Exportar" code={'<SpeedDial label="Exportar" icon={…} hint="Exportar" actions={[…]} />'}>
            <div className="flex h-64 w-full items-end justify-end">
              <SpeedDial
                label="Exportar"
                hint="Exportar"
                icon={<ExportIcon weight="bold" className="size-7" aria-hidden="true" />}
                actions={[
                  { label: 'Texto', icon: <ChatTextIcon weight="bold" className="size-5" aria-hidden="true" />, onClick: () => {} },
                  {
                    label: 'Imagem do dia',
                    icon: <ImageSquareIcon weight="bold" className="size-5" aria-hidden="true" />,
                    onClick: () => {},
                  },
                ]}
              />
            </div>
          </Story>
        </Doc>

        <Doc
          id="drawer"
          name="BottomSheet"
          docs="components-navigation-drawer--docs"
          path="puniui/components/ui/bottom-sheet.tsx"
          description="A folha que sobe de baixo no celular (filtros, calendário, detalhes no mapa)."
        >
          <Story name="Abrir" code={'<BottomSheet label="Filtros" onClose={close}>…</BottomSheet>'}>
            <Button variant="secondary" onClick={() => setSheet(true)}>
              Abrir a folha
            </Button>
            {sheet && (
              <BottomSheet
                label="Folha de exemplo"
                onClose={() => setSheet(false)}
                footer={(close) => (
                  <Button className="w-full" onClick={close}>
                    Pronto
                  </Button>
                )}
              >
                <p className="p-4 text-sm">Conteúdo da folha.</p>
              </BottomSheet>
            )}
          </Story>
        </Doc>

        {/* ── Só do app ── */}
        <Doc
          id="toggles"
          name="Tema e idioma"
          path="components/ThemeToggle.tsx · LanguageToggle.tsx"
          description="O Segmented da PuniUI com o rastreamento de clique (TrackedSegmented), na página Sobre."
        >
          <Story name="Seletores" code="<ThemeToggle /> <LanguageToggle />">
            <ThemeToggle />
            <LanguageToggle />
          </Story>
        </Doc>

        <Doc
          id="banners"
          name="Banners do app"
          path="components/InstallBanner.tsx · OfflineBanner.tsx · ReloadPrompt.tsx"
          description="Aparecem sozinhos, conforme o estado do aparelho; por isso ficam descritos aqui, sem exemplo."
        >
          <ul className="grid gap-3 text-sm sm:grid-cols-3">
            <li>
              <Card className="h-full space-y-1">
                <p className="font-bold">InstallBanner</p>
                <p className="text-muted-foreground">
                  Convite para instalar o app, depois de alguns segundos, fora do Sobre e da paleta Açúcar.
                </p>
              </Card>
            </li>
            <li>
              <Card className="h-full space-y-1">
                <p className="font-bold">OfflineBanner</p>
                <p className="text-muted-foreground">
                  Sem internet: avisa de quando são os eventos guardados. Teste com o modo offline do navegador.
                </p>
              </Card>
            </li>
            <li>
              <Card className="h-full space-y-1">
                <p className="font-bold">ReloadPrompt</p>
                <p className="text-muted-foreground">
                  “Pronto para usar offline”, por alguns segundos, quando o service worker termina de guardar o app.
                </p>
              </Card>
            </li>
          </ul>
        </Doc>

        <Doc
          id="status"
          name="EventStatusBadge · PriceChips"
          path="features/events/EventStatusBadge.tsx · features/price/PriceChips.tsx"
          description="Estado do evento (o “Agora” pulsa) e o preço em chips."
        >
          <Story name="Estados" code={'<EventStatusBadge status="live" small />'}>
            <EventStatusBadge status="live" />
            <EventStatusBadge status="live" small />
            <EventStatusBadge status="ended" />
            <EventStatusBadge status="cancelled" />
            <EventStatusBadge status="postponed" />
          </Story>
          <Story name="Preço" code={'<PriceChips price="5€ | 8€ com bebida" variant="auto" locale={locale} />'}>
            <PriceChips price="5€ | 8€ com bebida" variant="auto" locale={locale} />
            <PriceChips price="Gratuito" variant="auto" locale={locale} />
            <NoPriceChips hasDescription />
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

        <Doc id="lab-parts" name="Peças do Lab" path="pages/lab/components" description="As partes dos painéis do Lab.">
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
        </Doc>
      </div>
    </div>
  )
}

/** Os tokens de um tema, no fundo dele, com o valor de cada variável (lido do CSS aplicado ao trecho). */
function Palette({ theme, palette, title }: { theme: 'light' | 'dark'; palette?: 'acucar'; title: string }) {
  const ref = useRef<HTMLDivElement>(null)
  const [values, setValues] = useState<Record<string, string>>({})
  useLayoutEffect(() => {
    if (!ref.current) return
    const style = getComputedStyle(ref.current)
    setValues(Object.fromEntries(TOKENS.map(([token]) => [token, style.getPropertyValue(`--${token}`).trim()])))
  }, [])
  const box = (
    <div ref={ref} className={`${theme} space-y-3 rounded-2xl border-2 border-border bg-background p-4 text-foreground`}>
      <h3 className="flex items-center gap-2 text-sm font-bold">
        {theme === 'light' ? <SunIcon className="size-5" aria-hidden="true" /> : <MoonIcon className="size-5" aria-hidden="true" />}
        {title}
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
  return palette ? <div data-palette={palette}>{box}</div> : box
}

/** O menu da página, no agrupamento da documentação da PuniUI, com o que é só do app no começo e no fim. */
const NAV: { group: string; items: { id: string; name: string }[] }[] = [
  {
    group: 'Fundamentos (app)',
    items: [
      { id: 'colors', name: 'Paletas' },
      { id: 'genres', name: 'Cores dos estilos' },
      { id: 'typography', name: 'Tipografia e logo' },
    ],
  },
  {
    group: 'Inputs › Buttons',
    items: [
      { id: 'button', name: 'Button' },
      { id: 'icon-button', name: 'IconButton' },
      { id: 'toggle-button', name: 'Segmented · ToggleGroup' },
    ],
  },
  { group: 'Inputs › Text & numbers', items: [{ id: 'text-field', name: 'TextField' }] },
  { group: 'Inputs › Selection', items: [{ id: 'selection', name: 'Switch · Checkbox · Select' }] },
  { group: 'Inputs › Pickers', items: [{ id: 'pickers', name: 'Calendar · DatePicker (período) · TimeField' }] },
  {
    group: 'Data display',
    items: [
      { id: 'chip', name: 'Chip · ToggleChip' },
      { id: 'highlight', name: 'Highlight' },
      { id: 'tooltip', name: 'Tooltip' },
      { id: 'empty', name: 'Empty' },
    ],
  },
  {
    group: 'Feedback',
    items: [
      { id: 'progress', name: 'Spinner · ProgressBar' },
      { id: 'result', name: 'Result' },
      { id: 'skeleton', name: 'Skeleton' },
    ],
  },
  {
    group: 'Surfaces',
    items: [
      { id: 'app-bar', name: 'AppBar' },
      { id: 'card', name: 'Card' },
    ],
  },
  {
    group: 'Navigation',
    items: [
      { id: 'bottom-navigation', name: 'BottomNavigation · SideNav' },
      { id: 'speed-dial', name: 'SpeedDial' },
      { id: 'drawer', name: 'BottomSheet' },
    ],
  },
  {
    group: 'Só do app',
    items: [
      { id: 'toggles', name: 'Tema e idioma' },
      { id: 'banners', name: 'Banners' },
      { id: 'status', name: 'Estado e preço' },
      { id: 'event-card', name: 'EventCard' },
      { id: 'lab-parts', name: 'Peças do Lab' },
    ],
  },
]

const groupOf = (id: string) => NAV.find(({ items }) => items.some((item) => item.id === id))?.group

/** Página de um componente: categoria, nome, o link para a PuniUI (quando vem dela), de onde importar e os exemplos. */
function Doc({
  id,
  name,
  path,
  docs,
  description,
  children,
}: {
  id: string
  name: string
  path: string
  docs?: string
  description: string
  children: ReactNode
}) {
  return (
    <section id={id} aria-labelledby={`${id}-title`} className="scroll-mt-20 space-y-4">
      <header className="space-y-1.5 border-b-2 border-border pb-3">
        <p className="text-xs font-bold tracking-wide text-primary-ink uppercase">{groupOf(id)}</p>
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h3 id={`${id}-title`} className="font-display text-2xl font-semibold">
            {name}
          </h3>
          {docs && (
            <a
              {...track('design.docs', id)}
              href={docsUrl(docs)}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-sm font-bold text-primary-ink hover:underline"
            >
              Ver na PuniUI
              <ArrowSquareOutIcon className="size-4" aria-hidden="true" />
            </a>
          )}
        </div>
        <p className="text-sm text-muted-foreground">{description}</p>
        <code className="inline-block rounded-md bg-muted px-2 py-0.5 text-xs text-muted-foreground">{path}</code>
      </header>
      {children}
    </section>
  )
}

/**
 * Um exemplo: o nome, a prévia num quadro pontilhado e, embaixo, como usar. Sem overflow-hidden: popovers dos exemplos
 * (o calendário do DatePicker) passam da moldura; o quadro sem código arredonda os próprios cantos de baixo.
 */
function Story({ name, code, children }: { name: string; code?: string; children: ReactNode }) {
  return (
    <figure className="rounded-2xl border-2 border-border bg-card">
      <figcaption className="border-b-2 border-border px-4 py-2 text-xs font-bold text-muted-foreground">{name}</figcaption>
      {/* Exemplos de componentes, não ações do app: fora do rastreamento (o teste de rastreamento pula data-track-skip). */}
      <div
        data-track-skip=""
        className="flex flex-wrap items-center gap-3 bg-background last:rounded-b-[14px] [background-image:radial-gradient(var(--border)_1px,transparent_1px)] [background-size:16px_16px] p-6"
      >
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
