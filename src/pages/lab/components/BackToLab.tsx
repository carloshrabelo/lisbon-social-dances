import { CaretLeftIcon } from '@phosphor-icons/react'
import { Link } from 'react-router'

/**
 * Altura da barra do "voltar" (h-11): os outros elementos presos no topo das páginas do Lab ficam abaixo dela
 * (cabeçalho de 3.5rem + esta barra).
 */
export const BELOW_LAB_BAR = 'top-[calc(6.25rem+env(safe-area-inset-top))]'

/**
 * Volta ao índice do laboratório (/lab), numa barra presa embaixo do cabeçalho enquanto a página rola, colada nele
 * desde o começo (as margens negativas desfazem o recuo do <main>). `inline`: só o link, dentro de outra barra (as
 * abas da Revisão). O período (RangeFields) está em features/range.
 */
export function BackToLab({ inline = false }: { inline?: boolean } = {}) {
  const link = (
    <Link to="/lab" className="inline-flex items-center gap-1 text-sm font-medium text-primary-ink hover:underline">
      {/* O mesmo "voltar" do app (detalhes do evento): seta Caret em negrito. */}
      <CaretLeftIcon className="size-4" aria-hidden="true" weight="bold" />
      Lab
    </Link>
  )
  if (inline) return link
  return (
    <nav
      aria-label="Lab"
      className="sticky top-[calc(3.5rem+env(safe-area-inset-top))] z-[6] -mx-4 -mt-4 flex h-11 items-center border-b-2 border-border bg-background px-4 md:-mx-6 md:px-6 xl:-mx-8 xl:-mt-6 xl:px-8"
    >
      {link}
    </nav>
  )
}
