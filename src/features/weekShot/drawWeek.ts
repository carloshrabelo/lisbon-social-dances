import { ClockIcon, type Icon, MapPinIcon, TicketIcon } from '@phosphor-icons/react'
import { createElement } from 'react'
import { flushSync } from 'react-dom'
import { createRoot } from 'react-dom/client'
import logoUrl from '../../assets/logo-256.webp'
import { genreColorClasses, OTHER_COLOR_CLASSES } from '../../components/ui/genreColors'
import type { Genre } from '../../domain/genres'
import type { Locale } from '../../i18n/locale'
import { formatDayHeading, formatTimeRange } from '../events/format'
import type { WeekDay } from './weekShot'

// Imagem da semana: a agenda desenhada num canvas de 1080 px de largura, para compartilhar
// (WhatsApp, Instagram). Sem biblioteca de screenshot: o layout é medido e desenhado aqui, com as fontes e as
// cores do app (lidas das classes do Tailwind, para seguir o tema).

const WIDTH = 1080
const PAD = 56
// Espaço entre a coluna da hora (largura do horário mais longo) e o nome do evento.
const TIME_GAP = 32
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
  /** Sem a faixa de cada dia (a imagem de um dia só, que já tem a data no subtítulo). */
  singleDay?: boolean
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
type Icons = { clock: HTMLImageElement; pin: HTMLImageElement; ticket: HTMLImageElement; logo: HTMLImageElement }
const ICON = 22
/** Logo do app no cabeçalho, à esquerda do título e da data. */
const LOGO = 120
const LOGO_GAP = 28
const ICON_GAP = 8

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

async function loadImage(src: string): Promise<HTMLImageElement> {
  const image = new Image()
  image.src = src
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

  // Cabeçalho: a logo à esquerda e, ao lado, o título ("Calendário semanal" e, com filtro, os gêneros dele, cada um na
  // cor da tag; quebra a linha se precisar) e a data.
  const headerTop = y
  if (draw) ctx.drawImage(icons.logo, PAD, y, LOGO, LOGO)
  const headX = PAD + LOGO + LOGO_GAP
  ctx.font = `600 52px ${DISPLAY}`
  let x = headX
  const words: { value: string; color: string }[] = [{ value: texts.title, color: brand.fg }]
  for (const [index, { name, genre }] of (texts.filter ?? []).entries())
    words.push({
      value: `${index ? ', ' : ' '}${name}`,
      color: classColors(genre ? genreColorClasses(genre) : OTHER_COLOR_CLASSES).bg,
    })
  // Posição de cada palavra (linha e x), para saber a altura do bloco e centrá-lo na altura da logo.
  const placed: { value: string; color: string; x: number; row: number }[] = []
  let row = 0
  for (const word of words) {
    const width = ctx.measureText(word.value).width
    if (x > headX && x + width > WIDTH - PAD) {
      x = headX
      row += 1
    }
    const value = x === headX ? word.value.replace(/^,?\s/, '') : word.value
    placed.push({ ...word, value, x, row })
    x += ctx.measureText(value).width
  }
  // Título (62 px por linha, a última com 64 até a data) e data (36 px).
  const blockHeight = row * 62 + 64 + 36
  y += Math.max(0, (LOGO - blockHeight) / 2)
  for (const word of placed) text(word.value, word.x, y + word.row * 62, `600 52px ${DISPLAY}`, word.color)
  y += row * 62 + 64
  text(texts.range, headX, y, `600 28px ${SANS}`, muted)
  y += 36
  y = Math.max(y, headerTop + LOGO) + 36

  if (days.length === 0) {
    text(texts.empty, PAD, y, `500 26px ${SANS}`, muted)
    y += 48
  }

  // Coluna da hora: o horário mais longo da semana, para não encostar no nome.
  const timeFont = `600 24px ${SANS}`
  ctx.font = timeFont
  const timeWidth = Math.max(
    0,
    ...days.flatMap(({ events }) => events.map((event) => ctx.measureText(formatTimeRange(event, locale)).width)),
  )
  const titleX = PAD + ICON + ICON_GAP + Math.ceil(timeWidth) + TIME_GAP
  const titleWidth = WIDTH - PAD - titleX
  const detailFont = `400 22px ${SANS}`
  for (const { day, events } of days) {
    // Dia: faixa com o nome do dia (menos na imagem de um dia só).
    if (!texts.singleDay) {
      if (draw) {
        ctx.fillStyle = brand.bg
        roundRect(ctx, PAD - 12, y, WIDTH - 2 * PAD + 24, 46, 14)
      }
      text(formatDayHeading(day, locale), PAD, y + 9, `600 28px ${DISPLAY}`, brand.fg)
      y += 60
    }

    for (const [index, event] of events.entries()) {
      const top = y
      if (draw) ctx.drawImage(icons.clock, PAD, y + 3, ICON, ICON)
      text(formatTimeRange(event, locale), PAD + ICON + ICON_GAP, y + 2, timeFont, page.fg)
      ctx.font = `600 28px ${DISPLAY}`
      for (const row of wrap(ctx, event.title, titleWidth)) {
        text(row, titleX, y, ctx.font, page.fg)
        y += 34
      }
      // Local e preço na mesma linha, cada um com o ícone do card (quebra para a linha de baixo se não couber).
      ctx.font = detailFont
      let dx = titleX
      for (const [value, icon] of [
        [event.venue?.name, icons.pin],
        [event.price && `${event.price}*`, icons.ticket],
      ] as const) {
        if (!value) continue
        const width = ICON + 6 + ctx.measureText(value).width
        if (dx > titleX && dx + width > WIDTH - PAD) {
          dx = titleX
          y += 30
        }
        if (draw) ctx.drawImage(icon, dx, y + 3, ICON - 2, ICON - 2)
        const label = wrap(ctx, value, titleWidth - ICON - 6)[0] ?? value
        text(label, dx + ICON + 6, y + 1, detailFont, muted)
        dx += ICON + 6 + ctx.measureText(label).width + 24
      }
      if (dx > titleX) y += 30
      y = Math.max(y, top + 34) + 10
      // Linha entre os eventos do dia.
      if (draw && index < events.length - 1) {
        ctx.fillStyle = line
        ctx.fillRect(titleX, y - 1, titleWidth, 1)
      }
      y += 12
    }
    y += 12
  }

  // Asterisco dos preços: só quando algum evento mostra preço.
  // Numa caixa de fundo acinzentado.
  if (days.some(({ events }) => events.some((event) => event.price))) {
    const notePad = 18
    ctx.font = `400 19px ${SANS}`
    const rows = wrap(ctx, `* ${texts.priceNote}`, WIDTH - 2 * PAD - 2 * notePad)
    if (draw) {
      ctx.fillStyle = line
      roundRect(ctx, PAD, y, WIDTH - 2 * PAD, rows.length * 26 + 2 * notePad - 4, 14)
    }
    y += notePad
    for (const noteRow of rows) {
      text(noteRow, PAD + notePad, y, `400 19px ${SANS}`, muted)
      y += 26
    }
    y += notePad - 4 + 24
  }

  // Rodapé: quem gerou e quem mantém a agenda.
  if (draw) {
    ctx.fillStyle = line
    ctx.fillRect(PAD, y, WIDTH - 2 * PAD, 1)
  }
  y += 18
  for (const row of texts.footer) {
    text(row, PAD, y, `600 21px ${DISPLAY}`, muted)
    y += 28
  }
  return y + PAD - 16
}

/** A semana como PNG, com as fontes do app já carregadas. */
export async function drawWeek(days: readonly WeekDay[], texts: WeekShotTexts, locale: Locale): Promise<Blob> {
  // As fontes e pesos usados aqui (sem carregar, o canvas cai na fonte do sistema e as medidas mudam).
  await Promise.all(
    [`600 52px ${DISPLAY}`, `600 28px ${SANS}`, `600 24px ${SANS}`, `500 26px ${SANS}`, `400 22px ${SANS}`].map((font) =>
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
    logo: await loadImage(logoUrl),
  }
  canvas.height = Math.ceil(layout(ctx, days, texts, locale, icons, false))
  layout(ctx, days, texts, locale, icons, true)
  return new Promise((resolve, reject) => canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('PNG vazio'))), 'image/png'))
}
