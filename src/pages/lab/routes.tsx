import type { RouteObject } from 'react-router'
import type { RouteHandle } from '../../app'
import { LegacyRedirect } from '../../components/LegacyRedirect'
import { LAB_EDIT_EVENT, LAB_INDEX, LAB_REDIRECTS, LAB_TOOLS, type LabPage, type LabTool } from './registry'

/**
 * Handle das rotas do laboratório: a página, que o LabLayout usa para o <head>, e a navegação no Header: fora do
 * índice, "Lab · <ferramenta>" com o voltar para /lab e, nas ferramentas com abas, as abas numa segunda linha.
 */
export type LabHandle = RouteHandle & { lab: LabPage }

const BACK: RouteHandle['back'] = { to: LAB_INDEX.path, section: 'Lab', label: (t) => t.nav.backToLab }

const handle = (page: LabPage, tool?: LabTool): LabHandle =>
  page === LAB_INDEX
    ? { title: () => page.title, lab: page }
    : {
        title: () => (tool ?? page).title,
        back: BACK,
        tabs: tool?.tabs?.map(({ path, label }) => ({ to: path, label })),
        lab: page,
      }

const lazy = (page: LabPage): RouteObject['lazy'] => ({ Component: async () => (await page.load()).default })

/** Caminho relativo ao pai: '/review/no-price' dentro de '/review' → 'no-price'; na raiz, sem a barra. */
const relative = (path: string, parent = '') => path.slice(parent.length).replace(/^\//, '')

/**
 * Rotas do laboratório, montadas a partir de registry.ts: /lab, /lab/* e a revisão (/review, na raiz),
 * todas dentro do LabLayout (<head> com noindex). Públicas para quem tem o link. O item "Lab" do menu
 * só aparece com VITE_TEST_PAGES=true ou para quem já está numa página do laboratório (useNavItems).
 */
export const labRoutes: RouteObject[] = [
  {
    lazy: { Component: async () => (await import('./LabLayout')).default },
    children: [
      { path: relative(LAB_INDEX.path), handle: handle(LAB_INDEX), lazy: lazy(LAB_INDEX) },
      { path: relative(LAB_EDIT_EVENT.path), handle: handle(LAB_EDIT_EVENT), lazy: lazy(LAB_EDIT_EVENT) },
      ...LAB_TOOLS.map((tool): RouteObject => {
        const tabs: readonly LabPage[] = 'tabs' in tool ? tool.tabs : []
        if (tabs.length === 0) return { path: relative(tool.path), handle: handle(tool), lazy: lazy(tool) }
        return {
          path: relative(tool.path),
          lazy: lazy(tool),
          children: tabs.map((tab): RouteObject => {
            const path = relative(tab.path, tool.path)
            return path ? { path, handle: handle(tab, tool), lazy: lazy(tab) } : { index: true, handle: handle(tab, tool), lazy: lazy(tab) }
          }),
        }
      }),
    ],
  },
  ...LAB_REDIRECTS.map(([from, to]): RouteObject => ({ path: relative(from), element: <LegacyRedirect to={to} /> })),
]
