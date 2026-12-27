import { CircleNotchIcon } from '@phosphor-icons/react'
import { Card } from '../../puniui/components/ui/card'
import { Skeleton } from '../../puniui/components/ui/skeleton'

/** Barra de progresso da verificação de ortografia (textos × línguas já verificados). */
export function SpellingProgress({ done, total }: { done: number; total: number }) {
  const percent = total > 0 ? Math.round((done / total) * 100) : 0
  return (
    <div className="space-y-1">
      <div className="flex justify-between text-xs text-muted-foreground">
        <span>Verificando ortografia (a API gratuita tem limite por minuto)</span>
        <span className="tabular-nums">{percent}%</span>
      </div>
      <div
        role="progressbar"
        aria-label="Verificando ortografia"
        aria-valuemin={0}
        aria-valuemax={total}
        aria-valuenow={done}
        aria-valuetext={`${done} de ${total}`}
        className="h-2 overflow-hidden rounded-full bg-muted"
      >
        <div className="h-full rounded-full bg-primary transition-[width] duration-500" style={{ width: `${percent}%` }} />
      </div>
    </div>
  )
}

/** Texto de carregamento com o indicador girando (parado com movimento reduzido). */
export function Loading({ label = 'Carregando eventos…' }: { label?: string }) {
  return (
    <span className="inline-flex items-center gap-1.5">
      <CircleNotchIcon weight="bold" className="size-4 animate-spin text-primary-ink motion-reduce:animate-none" aria-hidden="true" />
      {label}
    </span>
  )
}

/** Tabela carregando: o cabeçalho e linhas de barras nas medidas das tabelas das abas (Quando · Título · …). */
export function TableSkeleton({ columns, rows = 6 }: { columns: readonly string[]; rows?: number }) {
  return (
    <Card className="overflow-x-auto p-0" aria-hidden="true">
      <table className="w-full text-left text-sm">
        <thead className="border-b border-border text-muted-foreground">
          <tr>
            {columns.map((column) => (
              <th key={column} scope="col" className="px-4 py-2 font-medium">
                {column}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {Array.from({ length: rows }, (_, row) => (
            <tr key={row} className="border-b border-border last:border-0">
              {columns.map((column, index) => (
                <td key={column} className="px-4 py-3">
                  {index === 0 ? (
                    <div className="space-y-1.5">
                      <Skeleton className="h-4 w-28" />
                      <Skeleton className="h-3.5 w-20" />
                    </div>
                  ) : (
                    <Skeleton className={`h-4 ${index === 1 ? 'w-4/5' : 'w-2/3'}`} />
                  )}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </Card>
  )
}

/** Card de resultado carregando: mesmas medidas do card real (título, datas, erros, botão). */
export function ReviewCardSkeleton() {
  return (
    <Card className="space-y-3" aria-hidden="true">
      <div className="space-y-2">
        <Skeleton className="h-5 w-2/5" />
        <Skeleton className="h-4 w-3/5" />
      </div>
      <div className="space-y-2">
        <Skeleton className="h-4 w-4/5" />
        <Skeleton className="h-4 w-2/3" />
      </div>
      <Skeleton className="h-11 w-52 rounded-lg" />
    </Card>
  )
}
