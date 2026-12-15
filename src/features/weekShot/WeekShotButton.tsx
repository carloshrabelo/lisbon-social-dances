import { ChatTextIcon, ExportIcon, ImageSquareIcon, ImagesIcon, SpinnerGapIcon, XIcon } from '@phosphor-icons/react'
import { useQueryClient } from '@tanstack/react-query'
import { useEffect, useRef, useState } from 'react'
import { fetchEvents } from '../../api/googleCalendar'
import { type DanceEvent, toDanceEvent } from '../../domain/event'
import { type GenreFilterValue, OTHER_GENRES } from '../../domain/genreFilter'
import { track } from '../../analytics/track'
import { useI18n } from '../../i18n/useI18n'
import { addDays, type IsoDate, lisbonMidnight } from '../../lib/dates'
import { formatDayHeading, formatShortDay } from '../events/format'
import { drawWeek } from './drawWeek'
import { eventUrl } from '../../seo/useDocumentHead'
import { fillDays, WEEK_DAYS, weekDays } from './weekShot'
import { weekText } from './weekText'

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

/** As opções do menu: a imagem do dia selecionado, a da semana a partir dele, ou a semana em texto. */
type Shot = 'day' | 'week' | 'text'

/** Link do evento no texto: o post (Instagram/Facebook) da descrição, outro link dela, ou a página no app. */
const textLink = (event: DanceEvent) =>
  event.links.find((url) => /instagram\.com|facebook\.com|fb\.me/i.test(url)) ?? event.links[0] ?? eventUrl(event.slug)

/** Texto: no celular, o compartilhar do sistema; no computador, copia. Devolve se copiou (para avisar). */
async function deliverText(text: string): Promise<boolean> {
  if (window.matchMedia('(pointer: coarse)').matches && navigator.share) {
    try {
      await navigator.share({ text })
      return false
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') return false
    }
  }
  await navigator.clipboard.writeText(text)
  return true
}

/**
 * Botão flutuante da agenda: abre um menu com a imagem do dia em foco na faixa de dias (`start`) e a da semana
 * (dele até 6 dias depois), com os mesmos filtros de gênero da agenda. Busca os dias direto da API (a lista pode não
 * ter carregado todos).
 */
export function WeekShotButton({ start, genres }: { start: IsoDate; genres: readonly GenreFilterValue[] }) {
  const { t, locale } = useI18n()
  const queryClient = useQueryClient()
  const [busy, setBusy] = useState(false)
  const [open, setOpen] = useState(false)
  // Aviso no balão depois de copiar o texto.
  const [copied, setCopied] = useState(false)
  const rootRef = useRef<HTMLDivElement>(null)
  // Some enquanto a página rola, para não tapar a lista (não some aberto nem gerando a imagem).
  const hidden = useScrolling() && !busy && !open

  // Menu aberto: fecha com Esc ou com um toque fora dele.
  useEffect(() => {
    if (!open) return
    const onKey = (event: KeyboardEvent) => event.key === 'Escape' && setOpen(false)
    const onPointer = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false)
    }
    document.addEventListener('keydown', onKey)
    document.addEventListener('pointerdown', onPointer)
    return () => {
      document.removeEventListener('keydown', onKey)
      document.removeEventListener('pointerdown', onPointer)
    }
  }, [open])

  const make = async (shot: Shot) => {
    setOpen(false)
    setBusy(true)
    try {
      const count = shot === 'day' ? 1 : WEEK_DAYS
      const end = addDays(start, count)
      const events = await queryClient.fetchQuery({
        queryKey: ['week-shot', start, count],
        queryFn: async ({ signal }) =>
          (await fetchEvents({ timeMin: lisbonMidnight(start), timeMax: lisbonMidnight(end), signal })).map(toDanceEvent),
        staleTime: 5 * 60_000,
      })
      if (shot === 'text') {
        if (
          await deliverText(
            weekText(
              fillDays(weekDays(events, genres, start, count), start, count),
              textLink,
              genres.map((genre) => (genre === OTHER_GENRES ? 'other' : genre)),
            ),
          )
        ) {
          setCopied(true)
          setTimeout(() => setCopied(false), 2500)
        }
        return
      }
      const blob = await drawWeek(
        weekDays(events, genres, start, count),
        {
          title: shot === 'day' ? t.weekShot.dayTitle : t.weekShot.title,
          range:
            shot === 'day'
              ? formatDayHeading(start, locale)
              : `${formatShortDay(start, locale)} – ${formatShortDay(addDays(start, WEEK_DAYS - 1), locale)}`,
          ...(genres.length
            ? { filter: genres.map((genre) => (genre === OTHER_GENRES ? { name: t.filters.other } : { name: genre, genre })) }
            : {}),
          empty: shot === 'day' ? t.weekShot.emptyDay : t.weekShot.empty,
          singleDay: shot === 'day',
          footer: [t.weekShot.generatedBy, t.weekShot.maintainedBy],
          priceNote: t.weekShot.priceNote,
        },
        locale,
      )
      await deliver(blob, `agenda-${shot === 'day' ? 'dia' : 'semana'}-${start}.png`)
    } catch (error) {
      console.error(error)
      window.alert(t.weekShot.failed)
    } finally {
      setBusy(false)
    }
  }

  const label = busy ? t.weekShot.making : t.weekShot.button
  const options = [
    { shot: 'day', label: t.weekShot.day, Icon: ImageSquareIcon },
    { shot: 'week', label: t.weekShot.week, Icon: ImagesIcon },
    { shot: 'text', label: t.weekShot.text, Icon: ChatTextIcon },
  ] as const
  // Ícones do FAB empilhados, trocando com giro e fade: exportar (fechado), ✕ (aberto), carregando (gerando).
  const fabIcon = (state: 'idle' | 'open' | 'busy') => {
    const current = busy ? 'busy' : open ? 'open' : 'idle'
    return `absolute size-7 transition duration-300 ease-out motion-reduce:transition-none ${
      current === state
        ? 'scale-100 rotate-0 opacity-100'
        : state === 'open'
          ? '-rotate-90 scale-50 opacity-0'
          : 'rotate-90 scale-50 opacity-0'
    }`
  }
  // Botão flutuante (FAB) no fim da coluna da lista: `sticky` no rodapé da tela (acima da barra de navegação até
  // `xl`), sem ocupar espaço (caixa de altura 0; o botão sobe a partir dela). Fechado, um balão com rabinho diz o que
  // ele faz; aberto, as opções sobem em cascata acima dele (sempre no DOM, para animar a entrada e a saída). O contorno
  // tracejado amarelo marca que vem de flag.
  return (
    <div ref={rootRef} className="pointer-events-none sticky bottom-[calc(5rem+env(safe-area-inset-bottom))] z-20 h-0 xl:bottom-6">
      <div
        inert={hidden}
        className={`absolute right-0 bottom-0 flex flex-col items-end gap-3 transition duration-200 motion-reduce:transition-none ${
          hidden ? 'translate-y-4 opacity-0' : ''
        }`}
      >
        <ul id="week-shot-menu" inert={!open} className={`flex flex-col items-end gap-2 ${open ? 'pointer-events-auto' : ''}`}>
          {options.map(({ shot, label: text, Icon }, index) => (
            <li
              key={shot}
              // Cascata: abrindo, o item de baixo (perto do botão) vem primeiro; fechando, ao contrário.
              style={{ transitionDelay: `${(open ? options.length - 1 - index : index) * 40}ms` }}
              className={`origin-bottom-right transition duration-200 ease-out motion-reduce:transition-none ${
                open ? 'translate-y-0 scale-100 opacity-100' : 'translate-y-3 scale-90 opacity-0'
              }`}
            >
              <button
                type="button"
                {...track('export.shot', shot)}
                onClick={() => void make(shot)}
                className="group inline-flex cursor-pointer items-center gap-2 rounded-full border-2 border-border bg-surface py-2 pr-4 pl-3 text-sm font-bold whitespace-nowrap text-fg shadow-lg transition hover:-translate-x-0.5 hover:border-brand hover:text-brand focus-visible:outline-2 focus-visible:outline-brand"
              >
                <Icon weight="bold" className="size-5 shrink-0 text-brand transition group-hover:scale-110" aria-hidden="true" />
                {text}
              </button>
            </li>
          ))}
        </ul>
        <div className="flex items-center gap-3">
          <span
            aria-hidden="true"
            className={`relative rounded-xl border-2 border-border bg-surface px-3 py-1.5 text-sm font-bold whitespace-nowrap text-fg shadow-lg transition duration-200 motion-reduce:transition-none after:absolute after:top-1/2 after:-right-[7px] after:size-3 after:-translate-y-1/2 after:rotate-45 after:border-t-2 after:border-r-2 after:border-border after:bg-surface ${
              open ? 'translate-x-2 opacity-0' : 'translate-x-0 opacity-100'
            }`}
          >
            {busy ? t.weekShot.making : copied ? t.weekShot.copied : t.weekShot.hint}
          </span>
          <button
            type="button"
            {...track(open ? 'export.close' : 'export.open')}
            onClick={() => setOpen((value) => !value)}
            disabled={busy}
            aria-label={label}
            aria-expanded={open}
            aria-controls="week-shot-menu"
            title={label}
            className={`pointer-events-auto relative inline-flex size-16 shrink-0 cursor-pointer items-center justify-center rounded-full border-2 border-[var(--brand-shadow)] bg-brand text-brand-fg shadow-[0_4px_0_var(--brand-shadow),0_8px_20px_rgb(0_0_0/0.25)] transition duration-200 hover:brightness-105 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand active:translate-y-0.5 active:scale-95 disabled:cursor-wait ${
              open ? 'scale-95' : ''
            }`}
          >
            <ExportIcon weight="bold" className={fabIcon('idle')} aria-hidden="true" />
            <XIcon weight="bold" className={fabIcon('open')} aria-hidden="true" />
            <SpinnerGapIcon className={`${fabIcon('busy')} ${busy ? 'motion-safe:animate-spin' : ''}`} aria-hidden="true" />
          </button>
        </div>
      </div>
    </div>
  )
}
