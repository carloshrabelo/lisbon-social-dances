import { Outlet, useMatches } from 'react-router'
import { siteUrl, useDocumentHead } from '../../seo/useDocumentHead'
import { LAB_INDEX } from './registry'
import type { LabHandle } from './routes'

/**
 * Volta de todas as páginas do laboratório (/lab/*, /review): o <head> (título, descrição, canonical e noindex) da página aberta,
 * lido do handle da rota (registry.ts). Sem i18n: não é para o público.
 */
export default function LabLayout() {
  const page = useMatches()
    .map((match) => (match.handle as Partial<LabHandle> | undefined)?.lab)
    .findLast(Boolean)
  useDocumentHead({
    title: !page || page === LAB_INDEX ? 'Lab' : `${page.title} (lab)`,
    description: page?.description ?? LAB_INDEX.description,
    // Rota com parâmetro (/edit/:id): o canonical fica no começo dela (/edit).
    canonical: `${siteUrl()}${(page ?? LAB_INDEX).path.replace(/\/:.*$/, '').slice(1)}`,
    noindex: true,
  })
  return <Outlet />
}
