import {
  ArrowsOutIcon,
  CalendarPlusIcon,
  CaretRightIcon,
  RepeatIcon,
  ExportIcon,
  GearIcon,
  LinkSimpleIcon,
  ToggleRightIcon,
  WrenchIcon,
  ListChecksIcon,
  MapPinIcon,
  PaletteIcon,
  ShapesIcon,
  SquaresFourIcon,
  TagIcon,
  TicketIcon,
  UsersIcon,
  type Icon,
} from '@phosphor-icons/react'
import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { Card } from '../../puniui/components/ui/card'
import { EXTRA_PAGES } from './extraPages'
import { ExtraPagesPanel } from './ExtraPagesPanel'
import { FeatureFlagsPanel } from './FeatureFlagsPanel'
import { type LabCount, useLabCounts } from './labCounts'
import { LAB_SECTIONS, LAB_TOOLS, type LabSectionId, type LabToolPath } from './registry'
import { track } from '../../analytics/track'

/** Ícone do card de cada ferramenta (fora do registry para não pôr os ícones no bundle das rotas). */
const ICONS: Record<LabToolPath, Icon> = {
  '/new': CalendarPlusIcon,
  '/review': ListChecksIcon,
  '/lab/recurring': RepeatIcon,
  '/lab/people': UsersIcon,
  '/lab/venues': MapPinIcon,
  '/lab/prices': TagIcon,
  '/lab/week-shot': ExportIcon,
  '/lab/ui-kit': SquaresFourIcon,
  '/lab/icons': ShapesIcon,
  '/lab/genre-colors': PaletteIcon,
  '/lab/price-formats': TicketIcon,
  '/lab/skeleton-resize': ArrowsOutIcon,
}

/** Ícone do título de cada seção. */
const SECTION_ICONS: Record<LabSectionId, Icon> = { calendar: WrenchIcon, design: PaletteIcon }

const code = 'rounded bg-muted px-1'

/**
 * Índice do laboratório (/lab, público mas sem link no app): as ferramentas de registry.ts por seção, em grade.
 * Primeiro as feature flags; depois a manutenção do calendário, com o que falta corrigir em cada card, as decisões
 * de design, as páginas públicas fora do menu e, por último, a configuração. Sem i18n: não é para o público.
 */
export default function LabIndex() {
  const counts = useLabCounts()

  return (
    <div className="mx-auto max-w-5xl space-y-8">
      <Section
        icon={ToggleRightIcon}
        title="Feature flags"
        description="Recursos extras para quem mantém o calendário, salvos neste aparelho."
      >
        <FeatureFlagsPanel />
      </Section>
      {LAB_SECTIONS.map((section) => (
        <Section key={section.id} icon={SECTION_ICONS[section.id]} title={section.title} description={section.description}>
          <ul className="grid gap-3 sm:grid-cols-2">
            {LAB_TOOLS.filter((tool) => tool.section === section.id).map(({ path, card }) => (
              <ToolCard key={path} path={path} title={card.title} description={card.description} counts={counts[path]} />
            ))}
          </ul>
        </Section>
      ))}
      <Section
        icon={LinkSimpleIcon}
        title={`Páginas fora do menu (${EXTRA_PAGES.length})`}
        description="O guia e os locais: públicas e no Google, mas sem item no menu do app."
      >
        <ExtraPagesPanel />
      </Section>
      <Section icon={GearIcon} title="Configuração" description="Acesso ao Lab e a atualização dos dados.">
        <div className="space-y-6">
          <section className="space-y-2 text-sm text-muted-foreground">
            <h3 className="text-base font-semibold text-foreground">Acesso</h3>
            <p>
              Aberto para quem tem o link e fora dos buscadores. O item “Lab” do menu só aparece com{' '}
              <code className={code}>VITE_TEST_PAGES=true</code> no <code className={code}>.env.local</code> ou para quem já está numa
              página do Lab. Os endereços antigos (/test, /teste) redirecionam para cá; /new e /review ficam fora do /lab, mas fazem parte
              dele.
            </p>
          </section>
          <section className="space-y-2 text-sm text-muted-foreground">
            <h3 className="text-base font-semibold text-foreground">Atualização dos dados</h3>
            <p>
              Todo dia às 05:00 UTC a Action “Update data” roda <code className={code}>pnpm venues:check 90 --fix</code> e{' '}
              <code className={code}>pnpm promoters:update</code> e grava <code className={code}>src/content/</code>. À mão:
            </p>
            <ul className="list-disc space-y-1 pl-5">
              <li>
                <code className={code}>pnpm promoters:update --desde 2025-01-01 --ate 2025-06-30</code>: pessoas de um período.
              </li>
              <li>
                <code className={code}>pnpm venues:check 90 --fix</code>: geocodifica os locais novos.
              </li>
              <li>
                <code className={code}>pnpm history:backfill</code>: refaz o histórico mês a mês (padrão: desde 2024, pasdedeux).
              </li>
            </ul>
            <p>
              Correções manuais (nome, djName, papéis, aliases, notLinks) vão no <code className={code}>promoters.json</code>; o{' '}
              <code className={code}>promoter-names.json</code> é gerado.
            </p>
          </section>
        </div>
      </Section>
    </div>
  )
}

function ToolCard({ path, title, description, counts }: { path: LabToolPath; title: string; description: string; counts?: LabCount[] }) {
  const Icon = ICONS[path]
  return (
    <li>
      <Card className="relative flex h-full items-start gap-3 transition-shadow hover:shadow-md">
        <Icon className="mt-0.5 size-6 shrink-0 text-primary-ink" aria-hidden="true" />
        <div className="min-w-0 flex-1 space-y-1">
          <h3 className="font-semibold">
            <Link
              {...track('lab.tool', path)}
              to={path}
              className="outline-none after:absolute after:inset-0 after:rounded-xl focus-visible:after:outline-2 focus-visible:after:outline-primary"
            >
              {title}
            </Link>
          </h3>
          <p className="text-sm text-muted-foreground">{description}</p>
          {counts && (
            <ul className="flex flex-wrap gap-x-3 gap-y-1 pt-1 text-sm">
              {counts.map((count) => (
                <li key={count.label}>
                  <CountText count={count} />
                </li>
              ))}
            </ul>
          )}
        </div>
        <CaretRightIcon className="mt-0.5 size-5 shrink-0 text-muted-foreground" aria-hidden="true" />
      </Card>
    </li>
  )
}

/** "12 sem preço": em âmbar quando há o que corrigir; com `to`, um link próprio por cima do link do card. */
function CountText({ count }: { count: LabCount }) {
  const pending = count.todo && (count.value ?? 0) > 0
  const text = (
    <>
      <span className="font-semibold tabular-nums">{count.value ?? '…'}</span> {count.label}
    </>
  )
  const color = pending ? 'text-amber-700 dark:text-amber-300' : 'text-muted-foreground'
  return count.to ? (
    <Link {...track('lab.tool', count.to)} to={count.to} className={`relative z-10 underline-offset-2 hover:underline ${color}`}>
      {text}
    </Link>
  ) : (
    <span className={color}>{text}</span>
  )
}

/** Seção do índice: ícone, título e descrição em cima, o conteúdo embaixo. */
function Section({ icon: Icon, title, description, children }: { icon: Icon; title: string; description: string; children: ReactNode }) {
  return (
    <section className="space-y-3">
      <div className="flex items-start gap-2">
        <Icon className="mt-0.5 size-6 shrink-0 text-primary-ink" weight="duotone" aria-hidden="true" />
        <div>
          <h2 className="text-lg font-semibold">{title}</h2>
          <p className="text-sm text-muted-foreground">{description}</p>
        </div>
      </div>
      {children}
    </section>
  )
}
