import { CaretLeftIcon } from '@phosphor-icons/react'
import { Link } from 'react-router'

/** Volta ao índice do laboratório (/lab). O período (RangeFields) está em features/range. */
export function BackToLab() {
  return (
    <Link to="/lab" className="inline-flex items-center gap-1 text-sm font-medium text-brand hover:underline">
      {/* O mesmo "voltar" do app (detalhes do evento): seta Caret em negrito. */}
      <CaretLeftIcon className="size-4" aria-hidden="true" weight="bold" />
      Lab
    </Link>
  )
}
