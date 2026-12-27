import { CaretDownIcon, LockSimpleIcon, PlusIcon, XIcon } from '@phosphor-icons/react'
import { useCallback, useRef, useState } from 'react'
import { genreColorClasses, OTHER_COLOR_CLASSES } from '../../../components/ui/genreColors'
import { useDismiss } from '../components/useDismiss'
import type { DraftStyle } from './eventDraft'
import { StyleChoices } from './StyleChoices'
import { matchingGroups, tagGenres } from './styleTags'
import { track } from '../../../analytics/track'

type Props = {
  id: string
  name: string
  onName: (name: string) => void
  /** Tag do título agora (um estilo ou a sigla da combinação); undefined sem estilo ou com estilos demais. */
  tag: string | undefined
  styles: readonly DraftStyle[]
  onPick: (tag: string) => void
  /** Motivo para um estilo não caber no prefixo (não forma tag com os do nome ou da descrição). */
  blocked: (tag: string) => string | undefined
  onRemove: (style: DraftStyle) => void
}

/**
 * Nome do evento com o estilo na frente, como fica no título ("Salsa • Noite Cubana"): o botão mostra a tag do
 * título e abre os estilos que temos para escolher (escolher troca a tag; nada vai para a descrição). Assim não
 * é preciso escrever o estilo no nome para o app ligar o evento à tag. Estilo escrito no nome prende o prefixo
 * (cadeado): sai editando o nome, e só dá para escolher o que forma tag com ele.
 */
export function NameField({ id, name, onName, tag, styles, onPick, blocked, onRemove }: Props) {
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const box = useRef<HTMLDivElement>(null)
  useDismiss(
    open,
    box,
    useCallback(() => setOpen(false), []),
  )
  const groups = matchingGroups(query)
  const [genre] = tag ? tagGenres(tag) : []
  const inTitle = styles.filter((style) => style.source === 'tag' || style.source === 'name')
  const locked = styles.some((style) => style.source === 'name')
  const many = !tag && styles.length > 1
  const pick = (picked: string) => {
    onPick(picked)
    setQuery('')
    setOpen(false)
  }

  return (
    <div ref={box} className="relative">
      <div className="flex h-11 w-full items-center gap-1.5 rounded-lg border border-border bg-card pr-3 pl-1.5 focus-within:outline-2 focus-within:outline-primary">
        <button
          {...track('new.title-tag')}
          type="button"
          aria-haspopup="dialog"
          aria-expanded={open}
          title={
            locked
              ? `Tag do título: ${tag ?? 'nenhuma'}, presa pelo estilo escrito no nome (edite o nome para trocar)`
              : tag
                ? `Tag do título: ${tag}. Clique para trocar ou juntar estilos.`
                : 'Escolher o estilo que vai na frente do nome (a tag do título)'
          }
          onClick={() => setOpen((current) => !current)}
          className={`inline-flex h-8 shrink-0 cursor-pointer items-center gap-1 rounded-lg px-2 text-xs font-bold whitespace-nowrap focus-visible:outline-2 focus-visible:outline-primary ${
            tag
              ? `shadow-[inset_0_-3px_0_rgb(0_0_0/0.22)] ${genre ? genreColorClasses(genre) : OTHER_COLOR_CLASSES}`
              : 'border border-dashed border-border text-muted-foreground hover:text-foreground'
          }`}
        >
          {locked && <LockSimpleIcon weight="bold" className="size-3.5" aria-label="presa pelo nome" />}
          {tag ?? (
            <>
              <PlusIcon weight="bold" className="size-3.5" aria-hidden="true" />
              {many ? 'Sem tag' : 'Estilo'}
            </>
          )}
          <CaretDownIcon weight="bold" className="size-3 opacity-70" aria-hidden="true" />
        </button>
        {tag && (
          <span aria-hidden="true" className="text-muted-foreground">
            •
          </span>
        )}
        <input
          id={id}
          required
          value={name}
          onChange={(event) => onName(event.target.value)}
          placeholder="Noite Cubana, Social de sábado…"
          className="h-full min-w-0 flex-1 bg-transparent outline-none"
        />
      </div>
      {open && (
        <div
          role="dialog"
          aria-label="Estilo do título"
          className="absolute top-full left-0 z-30 mt-1 w-full max-w-md space-y-2 rounded-xl border-2 border-border bg-card p-3 shadow-md"
        >
          {inTitle.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
              No título:
              {inTitle.map((style) => {
                const [own] = tagGenres(style.tag)
                return (
                  <span
                    key={style.tag}
                    className={`inline-flex h-7 items-center gap-0.5 rounded-lg pl-2 text-xs font-bold ${own ? genreColorClasses(own) : OTHER_COLOR_CLASSES}`}
                  >
                    {style.tag}
                    {style.source === 'name' ? (
                      <span
                        title="Escrito no nome do evento: edite o nome para tirar"
                        className="inline-flex size-6 items-center justify-center"
                      >
                        <LockSimpleIcon weight="bold" className="size-3.5" aria-label="no nome" />
                      </span>
                    ) : (
                      <button
                        {...track('new.title-tag-remove', style.tag)}
                        type="button"
                        aria-label={`Tirar ${style.tag} do título`}
                        onClick={() => onRemove(style)}
                        className="inline-flex size-6 cursor-pointer items-center justify-center rounded-lg hover:bg-black/15"
                      >
                        <XIcon weight="bold" className="size-3.5" aria-hidden="true" />
                      </button>
                    )}
                  </span>
                )
              })}
            </div>
          )}
          <input
            // oxlint-disable-next-line jsx-a11y/no-autofocus -- o painel abre pelo botão: o foco vai para a busca
            autoFocus
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Escape') setOpen(false)
              if (event.key !== 'Enter') return
              event.preventDefault()
              const first = groups.flatMap((group) => group.tags).find((tag) => !blocked(tag))
              if (first) pick(first)
            }}
            placeholder="Filtrar estilos"
            aria-label="Filtrar estilos"
            className="h-9 w-full rounded-lg border border-border bg-card px-2 text-sm"
          />
          <StyleChoices groups={groups} onPick={pick} blocked={blocked} />
          <p className="text-xs text-muted-foreground">
            {locked
              ? 'O estilo escrito no nome fica na tag (cadeado): para trocar, edite o nome. Aqui, só os que formam tag com ele.'
              : 'Um estilo (ou uma combinação, como Latinas) vai na frente do nome; escolher outro que não combina troca a tag.'}
          </p>
        </div>
      )}
    </div>
  )
}
