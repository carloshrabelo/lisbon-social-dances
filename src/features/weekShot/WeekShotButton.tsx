import { ChatTextIcon, ExportIcon, ImageSquareIcon, ImagesIcon, XIcon } from '@phosphor-icons/react'
import { useQueryClient } from '@tanstack/react-query'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { DanceEvent } from '../../domain/event'
import type { GenreFilterValue } from '../../domain/genreFilter'
import { useI18n } from '../../i18n/useI18n'
import type { IsoDate } from '../../lib/dates'
import { type TrackTag, useTrackTags } from '../../lib/useTrackTags'
import { SpeedDial } from '../../puniui/components/ui/speed-dial'
import { loadShotEvents, type Shot, shotDays, shotFileName, shotImage, shotText } from './makeShot'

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
 * Botão flutuante da agenda (o SpeedDial da PuniUI): abre um menu com a imagem do dia em foco na faixa de dias (`start`) e a da semana
 * (dele até 6 dias depois), com os mesmos filtros da agenda. Busca os dias direto da API (a lista pode não
 * ter carregado todos).
 */
export function WeekShotButton({
  start,
  genres,
  matches,
  pinned = false,
}: {
  start: IsoDate
  genres: readonly GenreFilterValue[]
  matches: (event: DanceEvent) => boolean
  /** Não se esconde enquanto a página rola (o tour aponta para ele). */
  pinned?: boolean
}) {
  const { t, locale } = useI18n()
  const queryClient = useQueryClient()
  const [busy, setBusy] = useState(false)
  const [open, setOpen] = useState(false)
  // Aviso no balão depois de copiar o texto.
  const [copied, setCopied] = useState(false)
  const rootRef = useRef<HTMLDivElement>(null)
  // Some enquanto a página rola, para não tapar a lista (não some aberto nem gerando a imagem).
  const hidden = useScrolling() && !busy && !open && !pinned

  // Menu aberto: fecha com Esc ou com um toque fora dele.
  const make = async (shot: Shot) => {
    setOpen(false)
    setBusy(true)
    try {
      const count = shotDays(shot)
      const events = (await loadShotEvents(queryClient, start, count)).filter(matches)
      if (shot === 'text') {
        if (await deliverText(shotText(events, genres, start, count))) {
          setCopied(true)
          setTimeout(() => setCopied(false), 2500)
        }
        return
      }
      const blob = await shotImage(shot, events, genres, start, t, locale)
      await deliver(blob, shotFileName(shot, start))
    } catch (error) {
      console.error(error)
      window.alert(t.weekShot.failed)
    } finally {
      setBusy(false)
    }
  }

  const label = busy ? t.weekShot.making : t.weekShot.button
  // Da mais perto do botão para cima: o texto embaixo, a imagem do dia em cima.
  const actions = useMemo(
    () =>
      [
        { shot: 'text', label: t.weekShot.text, Icon: ChatTextIcon },
        { shot: 'week', label: t.weekShot.week, Icon: ImagesIcon },
        { shot: 'day', label: t.weekShot.day, Icon: ImageSquareIcon },
      ] as const,
    [t],
  )
  const tag = useCallback<TrackTag>(
    (element) => {
      if (element.hasAttribute('aria-expanded'))
        return { id: element.getAttribute('aria-expanded') === 'true' ? 'export.close' : 'export.open' }
      const action = actions.find(({ label: text }) => element.textContent?.includes(text) || element.getAttribute('aria-label') === text)
      return action && { id: 'export.shot', value: action.shot }
    },
    [actions],
  )
  useTrackTags(rootRef, 'button', tag)
  return (
    <div ref={rootRef} className="pointer-events-none sticky bottom-[calc(5rem+env(safe-area-inset-bottom))] z-20 h-0 xl:bottom-6">
      {/* Some enquanto a página rola (e volta pouco depois de parar), menos aberto ou gerando a imagem. */}
      <div
        inert={hidden}
        className={`pointer-events-auto absolute right-0 bottom-0 transition duration-200 motion-reduce:transition-none ${
          hidden ? 'translate-y-4 opacity-0' : ''
        }`}
      >
        <SpeedDial
          label={label}
          icon={<ExportIcon weight="bold" className="size-7" aria-hidden="true" />}
          openIcon={<XIcon weight="bold" className="size-7" aria-hidden="true" />}
          hint={busy ? t.weekShot.making : copied ? t.weekShot.copied : t.weekShot.hint}
          loading={busy}
          open={open}
          onOpenChange={setOpen}
          actions={actions.map(({ shot, label: text, Icon }) => ({
            label: text,
            icon: <Icon weight="bold" className="size-5" aria-hidden="true" />,
            onClick: () => void make(shot),
          }))}
        />
      </div>
    </div>
  )
}
