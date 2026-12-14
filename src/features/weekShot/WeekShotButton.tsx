import { CameraIcon, ExportIcon, SpinnerGapIcon } from '@phosphor-icons/react'
import { useQueryClient } from '@tanstack/react-query'
import { useEffect, useState } from 'react'
import { fetchEvents } from '../../api/googleCalendar'
import { toDanceEvent } from '../../domain/event'
import { type GenreFilterValue, OTHER_GENRES } from '../../domain/genreFilter'
import { useI18n } from '../../i18n/useI18n'
import { addDays, type IsoDate, lisbonMidnight } from '../../lib/dates'
import { formatShortDay } from '../events/format'
import { drawWeek } from './drawWeek'
import { WEEK_DAYS, weekDays } from './weekShot'

/** Tempo parado depois da rolagem para o botão voltar. */
const SHOW_AFTER_SCROLL_MS = 700

/** Verdadeiro enquanto a página rola (e até `SHOW_AFTER_SCROLL_MS` depois de parar). */
function useScrolling(): boolean {
  const [scrolling, setScrolling] = useState(false)
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined
    const onScroll = () => {
      setScrolling(true)
      clearTimeout(timer)
      timer = setTimeout(() => setScrolling(false), SHOW_AFTER_SCROLL_MS)
    }
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => {
      window.removeEventListener('scroll', onScroll)
      clearTimeout(timer)
    }
  }, [])
  return scrolling
}

/** Celular/tablet: abre o compartilhar do sistema; no computador, baixa o PNG. */
async function deliver(blob: Blob, name: string) {
  const file = new File([blob], name, { type: 'image/png' })
  const touch = window.matchMedia('(pointer: coarse)').matches
  if (touch && navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file] })
      return
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') return
    }
  }
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = name
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

/**
 * Botão da flag weekShot (ao lado dos filtros): a imagem da semana, do dia em foco na faixa de dias (`start`) até 6
 * dias depois, com os mesmos filtros de gênero da agenda. Busca a semana inteira (a lista pode não ter carregado todos os dias).
 */
export function WeekShotButton({ start, genres }: { start: IsoDate; genres: readonly GenreFilterValue[] }) {
  const { t, locale } = useI18n()
  const queryClient = useQueryClient()
  const [busy, setBusy] = useState(false)
  // Some enquanto a página rola, para não tapar a lista (não some gerando a imagem).
  const hidden = useScrolling() && !busy

  const make = async () => {
    setBusy(true)
    try {
      const end = addDays(start, WEEK_DAYS)
      const events = await queryClient.fetchQuery({
        queryKey: ['week-shot', start],
        queryFn: async ({ signal }) =>
          (await fetchEvents({ timeMin: lisbonMidnight(start), timeMax: lisbonMidnight(end), signal })).map(toDanceEvent),
        staleTime: 5 * 60_000,
      })
      const blob = await drawWeek(
        weekDays(events, genres, start),
        {
          title: t.weekShot.title,
          range: `${formatShortDay(start, locale)} – ${formatShortDay(addDays(start, WEEK_DAYS - 1), locale)}`,
          ...(genres.length
            ? { filter: genres.map((genre) => (genre === OTHER_GENRES ? { name: t.filters.other } : { name: genre, genre })) }
            : {}),
          empty: t.weekShot.empty,
          footer: [t.weekShot.generatedBy, t.weekShot.maintainedBy],
          priceNote: t.weekShot.priceNote,
        },
        locale,
      )
      await deliver(blob, `agenda-${start}.png`)
    } catch (error) {
      console.error(error)
      window.alert(t.weekShot.failed)
    } finally {
      setBusy(false)
    }
  }

  const label = busy ? t.weekShot.making : t.weekShot.button
  // Botão flutuante (FAB) no fim da coluna da lista: `sticky` no rodapé da tela (acima da barra de navegação até
  // `xl`), sem ocupar espaço (caixa de altura 0; o botão sobe a partir dela). Ao lado, um balão com rabinho diz o que
  // ele faz. O contorno tracejado amarelo marca que vem de flag. Ícone: câmera com o "exportar" no canto.
  return (
    <div className="pointer-events-none sticky bottom-[calc(5rem+env(safe-area-inset-bottom))] z-20 h-0 xl:bottom-6">
      <div
        inert={hidden}
        className={`absolute right-0 bottom-0 flex items-center gap-3 transition duration-200 motion-reduce:transition-none ${
          hidden ? 'translate-y-4 opacity-0' : ''
        }`}
      >
        <span
          aria-hidden="true"
          className="relative rounded-xl border-2 border-border bg-surface px-3 py-1.5 text-sm font-bold whitespace-nowrap text-fg shadow-lg after:absolute after:top-1/2 after:-right-[7px] after:size-3 after:-translate-y-1/2 after:rotate-45 after:border-t-2 after:border-r-2 after:border-border after:bg-surface"
        >
          {busy ? t.weekShot.making : t.weekShot.hint}
        </span>
        <button
          type="button"
          onClick={() => void make()}
          disabled={busy}
          aria-label={label}
          title={label}
          className="pointer-events-auto inline-flex size-16 shrink-0 cursor-pointer items-center justify-center rounded-full border-2 border-[var(--brand-shadow)] bg-brand text-brand-fg shadow-[0_4px_0_var(--brand-shadow),0_8px_20px_rgb(0_0_0/0.25)] outline-2 outline-offset-2 outline-amber-400 outline-dashed transition hover:brightness-105 focus-visible:outline-solid focus-visible:outline-brand active:translate-y-0.5 disabled:cursor-wait"
        >
          {busy ? (
            <SpinnerGapIcon className="size-7 motion-safe:animate-spin" aria-hidden="true" />
          ) : (
            <span className="relative" aria-hidden="true">
              <CameraIcon weight="bold" className="size-7" />
              <span className="absolute -right-2.5 -bottom-2 inline-flex size-5 items-center justify-center rounded-full bg-brand-fg text-brand ring-2 ring-brand">
                <ExportIcon weight="bold" className="size-3.5" />
              </span>
            </span>
          )}
        </button>
      </div>
    </div>
  )
}
