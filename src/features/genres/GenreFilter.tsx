import { FunnelIcon, FunnelXIcon } from '@phosphor-icons/react'
import { Card } from '../../puniui/components/ui/card'
import { ToggleChip } from '../../puniui/components/ui/chip'
import { genreChipProps, OTHER_COLOR_CLASSES } from '../../components/ui/genreColors'
import { FILTER_VALUES, type GenreFilterValue, groupState, OTHER_GENRES, umbrellaState } from '../../domain/genreFilter'
import { GENRE_GROUPS } from '../../domain/genres'
import { useGenreFilter } from './useGenreFilter'
import { MoreFilters } from '../filters/MoreFilters'
import { useEventFilter } from '../filters/useEventFilter'
import { useI18n } from '../../i18n/useI18n'
import { GroupToggle } from './GroupToggle'
import { MemberChip } from './MemberChip'
import { genreLabel } from './genreLabel'
import type { ReactNode } from 'react'
import { track } from '../../analytics/track'

// Todos os gêneros aparecem sempre, com ou sem eventos no período carregado.
const GROUPED = new Set<GenreFilterValue>(GENRE_GROUPS.flatMap(({ umbrella, genres }) => [umbrella, ...genres]))
/** Estilos fora dos conjuntos, e "Outros" por último. */
const STANDALONE = FILTER_VALUES.filter((value) => !GROUPED.has(value))

/**
 * Painel "Filtros": os conjuntos (Latinas, Afro, BR), cada um com seus gêneros, e depois os
 * estilos avulsos e "Outros". Todos sempre visíveis. Marcar um conjunto filtra o grupo todo; desmarcar parte dos estilos deixa o conjunto intermediário.
 */
export function GenreFilter({ plain = false, boxed = false }: { plain?: boolean; boxed?: boolean } = {}) {
  const { selected, toggle, toggleAll, clear } = useGenreFilter()
  const { activeCount, canClear, clearAll } = useEventFilter()
  // Na agenda, o título conta e o "Limpar" volta também os outros filtros ao padrão; na prévia do exportar (boxed), só estilos.
  const count = boxed ? selected.length : activeCount
  const onClear = boxed ? clear : clearAll
  // "boxed" (prévia do exportar, no Lab): cada família num box, como um botão grande, lado a lado; clicar no box (fora
  // dos chips) marca a família. Sem ele, o painel da agenda.
  const Block = boxed ? FamilyBox : PlainBlock
  const { t } = useI18n()

  return (
    // "plain": sem o card (dentro do drawer, que já tem fundo e bordas).
    <Container plain={plain}>
      <div className="flex items-center gap-2">
        <FunnelIcon className="size-5 text-muted-foreground" aria-hidden="true" />
        <h2 id="genre-filter-title" className="flex-1 text-sm font-semibold">
          {t.filters.title}
          {count > 0 && <span className="font-normal text-muted-foreground"> · {t.filters.active(count)}</span>}
        </h2>
        {(boxed ? count > 0 : canClear) && (
          <button
            type="button"
            {...track('filters.clear')}
            onClick={onClear}
            className="-my-2 -mr-2 inline-flex h-11 cursor-pointer items-center gap-1 rounded-lg px-3 text-sm font-medium text-primary-ink hover:bg-muted focus-visible:outline-2 focus-visible:outline-primary"
          >
            <FunnelXIcon className="size-4" aria-hidden="true" />
            {t.filters.clear}
          </button>
        )}
      </div>

      {/* Blocos: título do bloco (chip do conjunto) + linha, e os gêneros embaixo.
          Em painel largo (tablet), 2 colunas; na sidebar e no celular, 1 (container query). */}
      <div role="group" aria-label={t.filters.genres} className="@container">
        <div className={boxed ? 'grid gap-3 @xl:grid-cols-2 @4xl:grid-cols-3' : 'grid gap-x-6 gap-y-3 @md:grid-cols-2'}>
          {GENRE_GROUPS.map(({ umbrella, genres: members }) => (
            <Block
              key={umbrella}
              label={t.filters.set(umbrella)}
              pressed={umbrellaState(umbrella, selected)}
              onToggle={() => toggle(umbrella)}
            >
              <div className="flex items-center gap-2">
                <GroupToggle
                  genre={umbrella}
                  pressed={umbrellaState(umbrella, selected)}
                  onClick={() => toggle(umbrella)}
                  title={t.filters.allOfSet(umbrella)}
                />
                <span aria-hidden="true" className="h-px flex-1 bg-border" />
              </div>
              <div className="flex flex-wrap gap-2">
                {members.map((genre) => (
                  <MemberChip key={genre} genre={genre} selected={selected} onToggle={toggle} />
                ))}
              </div>
            </Block>
          ))}

          {/* Estilos fora dos conjuntos e "Outros". */}
          <Block labelledBy="genre-filter-others" pressed={groupState(STANDALONE, selected)} onToggle={() => toggleAll(STANDALONE)}>
            <div className="flex h-8 items-center gap-2">
              <GroupToggle
                id="genre-filter-others"
                label={t.filters.otherStyles}
                pressed={groupState(STANDALONE, selected)}
                onClick={() => toggleAll(STANDALONE)}
                title={t.filters.allOfSet(t.filters.otherStyles)}
              />
              <span aria-hidden="true" className="h-px flex-1 bg-border" />
            </div>
            <div className="flex flex-wrap gap-2">
              {STANDALONE.map((value) => (
                <ToggleChip
                  key={value}
                  // "Outros" não é um gênero: cor própria (areia), fora das famílias.
                  {...(value === OTHER_GENRES
                    ? { children: genreLabel(value, t), colorClassName: OTHER_COLOR_CLASSES }
                    : genreChipProps(value))}
                  {...track('filters.genre', value)}
                  pressed={selected.includes(value)}
                  onClick={() => toggle(value)}
                />
              ))}
            </div>
          </Block>
        </div>
      </div>

      {!boxed && <MoreFilters />}
    </Container>
  )
}

function Container({ plain, children }: { plain: boolean; children: ReactNode }) {
  return plain ? (
    <section aria-labelledby="genre-filter-title" className="space-y-2">
      {children}
    </section>
  ) : (
    <Card variant="panel" as="section" aria-labelledby="genre-filter-title" className="space-y-2">
      {children}
    </Card>
  )
}

type BlockProps = {
  label?: string
  labelledBy?: string
  pressed: boolean | 'mixed'
  onToggle: () => void
  children: ReactNode
}

function PlainBlock({ label, labelledBy, children }: BlockProps) {
  return (
    <div role="group" aria-label={label} aria-labelledby={labelledBy} className="space-y-2">
      {children}
    </div>
  )
}

/**
 * Família como um botão grande: borda de botão (mais grossa embaixo), na cor da marca quando marcada. O clique no box
 * (fora dos botões de dentro) marca ou desmarca a família; pelo teclado, a caixa de seleção do título faz o mesmo.
 */
function FamilyBox({ label, labelledBy, pressed, onToggle, children }: BlockProps) {
  const tone = pressed === true ? 'border-primary bg-primary/5' : pressed === 'mixed' ? 'border-primary/50' : 'border-border'
  return (
    // oxlint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-static-element-interactions -- atalho do mouse; o teclado usa o GroupToggle
    <div
      role="group"
      aria-label={label}
      aria-labelledby={labelledBy}
      onClick={(event) => {
        // A caixa de seleção do título (label) já marca sozinha.
        if (!(event.target as HTMLElement).closest('button, label, input')) onToggle()
      }}
      className={`cursor-pointer space-y-2 rounded-2xl border-2 border-b-4 p-3 transition-colors hover:bg-muted ${tone}`}
    >
      {children}
    </div>
  )
}
