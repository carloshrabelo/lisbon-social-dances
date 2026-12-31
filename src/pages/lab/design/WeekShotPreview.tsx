import { DownloadSimpleIcon } from '@phosphor-icons/react'
import { useQueryClient } from '@tanstack/react-query'
import { useEffect, useState } from 'react'
import ThemeToggle from '../../../components/ThemeToggle'
import { Button } from '../../../puniui/components/ui/button'
import { Card } from '../../../puniui/components/ui/card'
import { GenreFilter } from '../../../features/genres/GenreFilter'
import { useGenreFilter } from '../../../features/genres/useGenreFilter'
import { loadShotEvents, type Shot, shotDays, shotFileName, shotImage, shotText } from '../../../features/weekShot/makeShot'
import { useI18n } from '../../../i18n/useI18n'
import { agendaToday, type IsoDate } from '../../../lib/dates'
import { useTheme } from '../../../theme/useTheme'
import { DatePicker } from '../../../puniui/components/ui/date/date-picker'
import { formatShortDate } from '../../../puniui/lib/dates'
import { TrackedSegmented } from '../../../components/TrackedSegmented'
import { track } from '../../../analytics/track'
import { TrackArea } from '../../../components/TrackArea'

/** O que foi gerado e para qual combinação (`key`): enquanto a da tela é outra, está gerando. */
type Preview = { key: string } & ({ kind: 'image'; url: string } | { kind: 'text'; text: string } | { kind: 'error'; message: string })

/**
 * Prévia do exportar (/lab/week-shot): a imagem do dia, a da semana ou o texto, gerados como no botão da agenda
 * (makeShot.ts), com o dia, os estilos, o idioma e o tema escolhidos aqui, para ajustar o layout sem baixar a cada
 * mudança. Sem i18n: não é para o público (a imagem sai no idioma do app).
 */
export default function WeekShotPreview() {
  const { t, locale } = useI18n()
  const { mode } = useTheme()
  const queryClient = useQueryClient()
  const [start, setStart] = useState<IsoDate>(() => agendaToday())
  const [shot, setShot] = useState<Shot>('week')
  const { selected: genres } = useGenreFilter()
  const [preview, setPreview] = useState<Preview>()
  // O tema entra na combinação: as cores da imagem são lidas do CSS na hora de desenhar.
  const key = [start, shot, genres.join(), locale, mode].join('|')
  const loading = preview?.key !== key

  // Gera de novo a cada mudança.
  useEffect(() => {
    let cancelled = false
    let url: string | undefined
    void (async () => {
      try {
        const count = shotDays(shot)
        const events = await loadShotEvents(queryClient, start, count)
        if (shot === 'text') {
          if (!cancelled) setPreview({ key, kind: 'text', text: shotText(events, genres, start, count) })
          return
        }
        const blob = await shotImage(shot, events, genres, start, t, locale)
        if (cancelled) return
        url = URL.createObjectURL(blob)
        setPreview({ key, kind: 'image', url })
      } catch (caught) {
        if (!cancelled) setPreview({ key, kind: 'error', message: caught instanceof Error ? caught.message : String(caught) })
      }
    })()
    return () => {
      cancelled = true
      if (url) URL.revokeObjectURL(url)
    }
  }, [queryClient, key, start, shot, genres, t, locale])

  const download = () => {
    if (preview?.kind !== 'image' || shot === 'text') return
    const link = document.createElement('a')
    link.href = preview.url
    link.download = shotFileName(shot, start)
    link.click()
  }

  return (
    <div className="mx-auto max-w-6xl space-y-4">
      <Card className="space-y-4">
        <div className="flex flex-wrap items-end gap-4">
          <TrackArea id="design.option" value="day">
            <DatePicker
              trigger="button"
              dateFormat={formatShortDate}
              firstWeekday={1}
              label="Dia"
              value={start}
              onChange={(day) => day && setStart(day)}
              locale="pt-BR"
              previousMonthLabel="Mês anterior"
              nextMonthLabel="Próximo mês"
            />
          </TrackArea>
          <TrackedSegmented
            trackId="design.option"
            label="O que exportar"
            value={shot}
            onChange={setShot}
            options={[
              { value: 'day', label: 'Dia' },
              { value: 'week', label: 'Semana' },
              { value: 'text', label: 'Texto' },
            ]}
          />
          <ThemeToggle />
        </div>
        {/* O painel de filtros da agenda (mesmas regras, com "Limpar"), com os estilos na URL (?genres=); cada
              família num box, como um botão grande, lado a lado. */}
        <GenreFilter plain boxed />
        <div className="flex flex-wrap items-center gap-3">
          {shot === 'text' ? (
            <Button
              {...track('design.copy', 'week-text')}
              variant="secondary"
              disabled={preview?.kind !== 'text'}
              onClick={() => preview?.kind === 'text' && void navigator.clipboard.writeText(preview.text)}
            >
              Copiar texto
            </Button>
          ) : (
            <Button
              {...track('design.download', 'week-image')}
              variant="secondary"
              disabled={preview?.kind !== 'image'}
              onClick={download}
              startIcon={<DownloadSimpleIcon className="size-5" aria-hidden="true" />}
            >
              Baixar PNG
            </Button>
          )}
          <span className="text-sm text-muted-foreground" aria-live="polite">
            {loading ? 'Gerando…' : preview.kind === 'error' ? `Erro: ${preview.message}` : 'Gera de novo a cada mudança.'}
          </span>
        </div>
      </Card>

      {preview?.kind === 'image' && shot !== 'text' && (
        <img
          src={preview.url}
          alt={shot === 'day' ? t.weekShot.day : t.weekShot.week}
          className={`mx-auto w-full max-w-[540px] rounded-2xl border-2 border-border transition-opacity ${loading ? 'opacity-60' : ''}`}
        />
      )}
      {preview?.kind === 'text' && shot === 'text' && (
        <Card as="section" className="mx-auto max-w-[540px]">
          <pre className="font-sans text-sm whitespace-pre-wrap">{preview.text}</pre>
        </Card>
      )}
    </div>
  )
}
