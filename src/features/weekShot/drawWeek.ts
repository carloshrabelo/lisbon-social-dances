import { ClockIcon, type Icon, MapPinIcon, TicketIcon } from '@phosphor-icons/react'
import { createElement } from 'react'
import { flushSync } from 'react-dom'
import { createRoot } from 'react-dom/client'
import { genreColorClasses, OTHER_COLOR_CLASSES } from '../../components/ui/genreColors'
import { type Genre, GENRE_EMOJI, visibleGenres } from '../../domain/genres'
import type { Locale } from '../../i18n/locale'
import { formatDayHeading, formatTimeRange } from '../events/format'
import type { WeekDay } from './weekShot'

// Imagem da semana (flag weekShot): a agenda desenhada num canvas de 1080 px de largura, para compartilhar
// (WhatsApp, Instagram). Sem biblioteca de screenshot: o layout é medido e desenhado aqui, com as fontes e as
// cores do app (lidas das classes do Tailwind, para seguir o tema).

const WIDTH = 1080
const PAD = 64
// Espaço entre a coluna da hora (largura do horário mais longo) e o nome do evento.
const TIME_GAP = 48
const SANS = "'Nunito Variable', 'Nunito', system-ui, sans-serif"
const DISPLAY = "'Fredoka Variable', 'Fredoka', 'Nunito Variable', system-ui, sans-serif"

export type WeekShotTexts = {
  title: string
  range: string
  /** Gêneros do filtro, no título, cada um na cor da tag dele. */
  filter?: readonly { name: string; genre?: Genre }[]
  empty: string
  /** Rodapé, uma linha por item: quem gerou a imagem e quem atualiza e mantém a agenda. */
  footer: readonly string[]
  /** Nota do asterisco dos preços (inferidos da descrição). */
  priceNote: string
}

/** Cor e fundo de uma classe do app (ex.: o chip do gênero), lidos do CSS aplicado. */
function classColors(className: string): { fg: string; bg: string } {
  const probe = document.createElement('span')
  probe.className = className
  probe.style.position = 'absolute'
  probe.style.visibility = 'hidden'
  document.body.append(probe)
  const style = getComputedStyle(probe)
  const colors = { fg: style.color, bg: style.backgroundColor }
  probe.remove()
  return colors
}

/** Ícones das linhas do evento (os mesmos do card): hora, local e preço. */
type Icons = { clock: HTMLImageElement; pin: HTMLImageElement; ticket: HTMLImageElement }
const ICON = 28
const ICON_GAP = 10

/** Ícone do Phosphor como imagem na cor dada (renderiza o SVG fora da tela e carrega como data URL). */
async function iconImage(component: Icon, color: string): Promise<HTMLImageElement> {
  const host = document.createElement('div')
  const root = createRoot(host)
  flushSync(() => root.render(createElement(component, { size: 64, color })))
  const svg = host.innerHTML
  root.unmount()
  const image = new Image()
  image.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`
  await image.decode()
  return image
}

/** Quebra o texto em linhas que cabem em `width` (palavra por palavra). */
function wrap(ctx: CanvasRenderingContext2D, text: string, width: number): string[] {
  const lines: string[] = []
  let line = ''
  for (const word of text.split(/\s+/)) {
    const next = line ? `${line} ${word}` : word
    if (line && ctx.measureText(next).width > width) {
      lines.push(line)
      line = word
    } else line = next
  }
  if (line) lines.push(line)
  return lines
}

/** Tag de gênero (cores do app) em (x, y); devolve a largura. Só mede com `draw` falso. */
function chip(ctx: CanvasRenderingContext2D, label: string, genre: Genre | undefined, x: number, y: number, draw: boolean): number {
  ctx.font = `700 24px ${SANS}`
  const w = ctx.measureText(label).width + 28
  if (draw) {
    const colors = classColors(genre ? genreColorClasses(genre) : OTHER_COLOR_CLASSES)
    ctx.fillStyle = colors.bg
    roundRect(ctx, x, y, w, 38, 12)
    ctx.fillStyle = colors.fg
    ctx.fillText(label, x + 14, y + 7)
  }
  return w
}

const chipLabel = (genre: Genre) => `${GENRE_EMOJI[genre] ? `${GENRE_EMOJI[genre]} ` : ''}${genre}`

/** Tags lado a lado a partir de `left`, quebrando a linha no fim; devolve o y depois delas. */
function chips(
  ctx: CanvasRenderingContext2D,
  items: readonly { label: string; genre?: Genre }[],
  left: number,
  start: number,
  top: number,
  draw: boolean,
): number {
  let x = start
  let y = top
  for (const item of items) {
    ctx.font = `700 24px ${SANS}`
    const w = ctx.measureText(item.label).width + 28
    if (x > left && x + w > WIDTH - PAD) {
      x = left
      y += 46
    }
    x += chip(ctx, item.label, item.genre, x, y, draw) + 10
  }
  return y + 38
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath()
  ctx.roundRect(x, y, w, h, r)
  ctx.fill()
}

/**
 * Desenha (ou só mede, com `draw` falso) a semana e devolve a altura usada. Rodar uma vez para medir e outra para
 * desenhar no canvas já com a altura certa.
 */
function layout(
  ctx: CanvasRenderingContext2D,
  days: readonly WeekDay[],
  texts: WeekShotTexts,
  locale: Locale,
  icons: Icons,
  draw: boolean,
): number {
  const page = classColors('bg-bg text-fg')
  const muted = classColors('text-fg-muted').fg
  const brand = classColors('text-brand bg-brand/10')
  const line = classColors('border-border bg-border').bg
  const text = (value: string, x: number, y: number, font: string, color: string) => {
    ctx.font = font
    if (!draw) return
    ctx.fillStyle = color
    ctx.fillText(value, x, y)
  }

  let y = PAD
  ctx.textBaseline = 'top'
  if (draw) {
    ctx.fillStyle = page.bg
    ctx.fillRect(0, 0, WIDTH, ctx.canvas.height)
  }

  // Cabeçalho: título, período e o filtro.
  // Título: "Calendário semanal" e, com filtro, os gêneros dele, cada um na cor da tag (quebra a linha se precisar).
  ctx.font = `700 64px ${DISPLAY}`
  let x = PAD
  const words: { value: string; color: string }[] = [{ value: texts.title, color: brand.fg }]
  for (const [index, { name, genre }] of (texts.filter ?? []).entries())
    words.push({
      value: `${index ? ', ' : ' '}${name}`,
      color: classColors(genre ? genreColorClasses(genre) : OTHER_COLOR_CLASSES).bg,
    })
  for (const word of words) {
    const width = ctx.measureText(word.value).width
    if (x > PAD && x + width > WIDTH - PAD) {
      x = PAD
      y += 76
    }
    const value = x === PAD ? word.value.replace(/^,?\s/, '') : word.value
    text(value, x, y, ctx.font, word.color)
    x += ctx.measureText(value).width
  }
  y += 80
  text(texts.range, PAD, y, `700 36px ${SANS}`, page.fg)
  y += 48
  y += 24

  if (days.length === 0) {
    text(texts.empty, PAD, y, `600 32px ${SANS}`, muted)
    y += 60
  }

  // Coluna da hora: o horário mais longo da semana, para não encostar no nome.
  ctx.font = `700 30px ${SANS}`
  const timeWidth = Math.max(
    0,
    ...days.flatMap(({ events }) => events.map((event) => ctx.measureText(formatTimeRange(event, locale)).width)),
  )
  const titleX = PAD + ICON + ICON_GAP + Math.ceil(timeWidth) + TIME_GAP
  const titleWidth = WIDTH - PAD - titleX
  for (const { day, events } of days) {
    // Dia: faixa com o nome do dia.
    if (draw) {
      ctx.fillStyle = brand.bg
      roundRect(ctx, PAD - 16, y, WIDTH - 2 * PAD + 32, 64, 20)
    }
    text(formatDayHeading(day, locale), PAD, y + 12, `700 40px ${DISPLAY}`, brand.fg)
    y += 84

    for (const [index, event] of events.entries()) {
      const top = y
      if (draw) ctx.drawImage(icons.clock, PAD, y + 4, ICON, ICON)
      text(formatTimeRange(event, locale), PAD + ICON + ICON_GAP, y + 4, `700 30px ${SANS}`, page.fg)
      ctx.font = `600 36px ${DISPLAY}`
      for (const row of wrap(ctx, event.title, titleWidth)) {
        text(row, titleX, y, ctx.font, page.fg)
        y += 44
      }
      // Local e preço, cada um na sua linha com o ícone, como no card.
      for (const [value, icon] of [
        [event.venue?.name, icons.pin],
        [event.price && `${event.price}*`, icons.ticket],
      ] as const) {
        if (!value) continue
        ctx.font = `600 28px ${SANS}`
        if (draw) ctx.drawImage(icon, titleX, y + 4, ICON - 2, ICON - 2)
        for (const row of wrap(ctx, value, titleWidth - ICON - ICON_GAP)) {
          text(row, titleX + ICON + ICON_GAP, y + 2, ctx.font, muted)
          y += 38
        }
      }
      // Tags dos gêneros, nas cores do app (as mesmas do card).
      const genres = visibleGenres(event.genres)
      if (genres.length)
        y = chips(
          ctx,
          genres.map((genre) => ({ label: chipLabel(genre), genre })),
          titleX,
          titleX,
          y + 8,
          draw,
        )
      y = Math.max(y, top + 44) + 20
      // Linha entre os eventos do dia.
      if (draw && index < events.length - 1) {
        ctx.fillStyle = line
        ctx.fillRect(titleX, y - 10, titleWidth, 2)
      }
      y += 10
    }
    y += 20
  }

  // Asterisco dos preços: só quando algum evento mostra preço.
  if (days.some(({ events }) => events.some((event) => event.price))) {
    ctx.font = `600 24px ${SANS}`
    for (const row of wrap(ctx, `* ${texts.priceNote}`, WIDTH - 2 * PAD)) {
      text(row, PAD, y, ctx.font, muted)
      y += 32
    }
    y += 20
  }

  // Rodapé: de onde vem.
  if (draw) {
    ctx.fillStyle = line
    ctx.fillRect(PAD, y, WIDTH - 2 * PAD, 2)
  }
  y += 24
  for (const row of texts.footer) {
    text(row, PAD, y, `700 28px ${DISPLAY}`, muted)
    y += 38
  }
  return y - 2 + PAD
}

/** A semana como PNG, com as fontes do app já carregadas. */
export async function drawWeek(days: readonly WeekDay[], texts: WeekShotTexts, locale: Locale): Promise<Blob> {
  // As fontes e pesos usados aqui (sem carregar, o canvas cai na fonte do sistema e as medidas mudam).
  await Promise.all(
    [`700 64px ${DISPLAY}`, `600 36px ${DISPLAY}`, `700 30px ${SANS}`, `600 28px ${SANS}`, `700 24px ${SANS}`].map((font) =>
      document.fonts.load(font),
    ),
  )
  await document.fonts.ready
  const canvas = document.createElement('canvas')
  canvas.width = WIDTH
  canvas.height = 10
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Canvas sem contexto 2D')
  const icons: Icons = {
    clock: await iconImage(ClockIcon, classColors('text-fg').fg),
    pin: await iconImage(MapPinIcon, classColors('text-fg-muted').fg),
    ticket: await iconImage(TicketIcon, classColors('text-fg-muted').fg),
  }
  canvas.height = Math.ceil(layout(ctx, days, texts, locale, icons, false))
  layout(ctx, days, texts, locale, icons, true)
  return new Promise((resolve, reject) => canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('PNG vazio'))), 'image/png'))
}
