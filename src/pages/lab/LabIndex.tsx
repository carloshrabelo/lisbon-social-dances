import {
  AddressBookIcon,
  ArrowsOutIcon,
  CalendarPlusIcon,
  CaretRightIcon,
  ListChecksIcon,
  MegaphoneIcon,
  PaletteIcon,
  ShapesIcon,
  TagIcon,
  TicketIcon,
  UsersIcon,
  type Icon,
} from '@phosphor-icons/react'
import { Link } from 'react-router'
import { Card } from '../../components/ui/Card'
import { FeatureFlagsPanel } from './FeatureFlagsPanel'
import { LAB_SECTIONS, LAB_TOOLS, type LabToolPath } from './registry'

/** Ícone do card de cada ferramenta (fora do registry para não pôr os ícones no bundle das rotas). */
const ICONS: Record<LabToolPath, Icon> = {
  '/lab/new-event': CalendarPlusIcon,
  '/review': ListChecksIcon,
  '/lab/promoters': MegaphoneIcon,
  '/lab/promoter-directory': AddressBookIcon,
  '/lab/people': UsersIcon,
  '/lab/prices': TagIcon,
  '/lab/icons': ShapesIcon,
  '/lab/genre-colors': PaletteIcon,
  '/lab/price-formats': TicketIcon,
  '/lab/skeleton-resize': ArrowsOutIcon,
}

/**
 * Índice do laboratório (/lab, público mas sem link no app): as ferramentas internas de registry.ts,
 * por seção. Sem i18n: não é para o público.
 */
export default function LabIndex() {
  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <p className="text-sm text-fg-muted">
        Área interna: aberta para quem tem o link e fora dos buscadores. O item “Lab” do menu só aparece com{' '}
        <code className="rounded bg-surface-muted px-1">VITE_TEST_PAGES=true</code> no{' '}
        <code className="rounded bg-surface-muted px-1">.env.local</code> ou para quem já está numa página do /lab. Os endereços antigos
        (/test, /teste) redirecionam para cá. A revisão fica em /review, fora do /lab, mas faz parte dele.
      </p>
      <FeatureFlagsPanel />
      {LAB_SECTIONS.map((section) => (
        <section key={section.id} className="space-y-2">
          <h2 className="text-lg font-semibold">{section.title}</h2>
          <p className="text-sm text-fg-muted">{section.description}</p>
          <ul className="space-y-2">
            {LAB_TOOLS.filter((tool) => tool.section === section.id).map(({ path, card }) => {
              const Icon = ICONS[path]
              return (
                <li key={path}>
                  <Card className="relative flex items-center gap-3 transition-shadow hover:shadow-md">
                    <Icon className="size-6 shrink-0 text-brand" aria-hidden="true" />
                    <div className="min-w-0 flex-1">
                      <h3 className="font-semibold">
                        <Link
                          to={path}
                          className="outline-none after:absolute after:inset-0 after:rounded-xl focus-visible:after:outline-2 focus-visible:after:outline-brand"
                        >
                          {card.title}
                        </Link>
                      </h3>
                      <p className="text-sm text-fg-muted">{card.description}</p>
                    </div>
                    <CaretRightIcon className="size-5 shrink-0 text-fg-muted" aria-hidden="true" />
                  </Card>
                </li>
              )
            })}
          </ul>
        </section>
      ))}
    </div>
  )
}
