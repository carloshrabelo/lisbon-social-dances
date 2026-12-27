import { ClockIcon, type Icon, InstagramLogoIcon, MapPinIcon, TicketIcon } from '@phosphor-icons/react'
import { createElement } from 'react'
import { flushSync } from 'react-dom'
import { createRoot } from 'react-dom/client'
import logoUrl from '../../assets/logo-256.webp'
import { genreColorClasses, OTHER_COLOR_CLASSES } from '../../components/ui/genreColors'
import type { Genre } from '../../domain/genres'
import { parseGenres } from '../../domain/parseGenres'
import type { Locale } from '../../i18n/locale'
import { formatDayHeading, formatTimeRange } from '../events/format'
import { groupDetails, priceItems } from '../price/priceItems'
import { organizerInstagram, shotPrice, venueLine, type WeekDay } from './weekShot'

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
  /**
   * Gêneros do filtro, no título, cada um na cor da tag dele: um estilo, a cor dele; uma sigla de vários (SBK), um
   * degradê das cores deles; nenhum (Outros), a cor de Outros.
   */
  filter?: readonly { name: string; genres: readonly Genre[] }[]
  empty: string
  /** Rodapé, uma linha por item: quem gerou a imagem e quem atualiza e mantém a agenda. */
  footer: readonly string[]
  /** Sem a faixa de cada dia (a imagem de um dia só, que já tem a data no subtítulo). */
  singleDay?: boolean
  /** Tag do evento no calendário ("SBK", "Salsa") embaixo do horário: quando o filtro tem mais de um estilo. */
  eventTag?: boolean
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
type Icons = {
  clock: HTMLImageElement
  pin: HTMLImageElement
  ticket: HTMLImageElement
  instagram: HTMLImageElement
  logo: HTMLImageElement
}
const ICON = 22
/** Logo do app no cabeçalho, à esquerda do título e da data. */
const LOGO = 120
const LOGO_GAP = 28
/** Título do cabeçalho; os gêneros numa linha só deles diminuem até o mínimo antes de quebrar. */
const TITLE_SIZE = 52
const GENRES_MIN_SIZE = 30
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

/** Topo (textBaseline 'top') para o texto ficar com as maiúsculas centradas em `center` (as fontes têm espaço em cima). */
function textTop(ctx: CanvasRenderingContext2D, font: string, center: number): number {
  ctx.font = font
  const { actualBoundingBoxAscent: ascent, actualBoundingBoxDescent: descent } = ctx.measureText('H')
  return center - (descent - ascent) / 2
}

/** Centro das maiúsculas de um texto desenhado com o topo em `top`: onde centrar o ícone ao lado. */
function capCenter(ctx: CanvasRenderingContext2D, font: string, top: number): number {
  return top + (top - textTop(ctx, font, top))
}

/** Altura dos chips de preço na imagem (28 px no app, na escala da imagem). */
const CHIP_H = 38
const CHIP_PAD = 12
const CHIP_FONT = `700 20px ${SANS}`
const CHIP_LABEL_FONT = `600 20px ${SANS}`

type PieceColors = { fg: string; muted: string; border: string }
/** Pedaço de uma linha de chips: a largura (com o espaço depois) e como desenhar com o topo da linha em `top`. */
type Piece = { width: number; draw: (x: number, top: number) => void }

/** Ícone e texto, centrados na linha dos chips. */
function iconText(ctx: CanvasRenderingContext2D, icon: HTMLImageElement, value: string, font: string, color: string, before = 0): Piece {
  ctx.font = font
  const width = ctx.measureText(value).width
  return {
    width: before + ICON + 6 + width + 10,
    draw: (x, top) => {
      const center = top + CHIP_H / 2
      ctx.drawImage(icon, x + before, center - ICON / 2, ICON, ICON)
      ctx.font = font
      ctx.fillStyle = color
      ctx.fillText(value, x + before + ICON + 6, textTop(ctx, font, center))
    },
  }
}

/**
 * Preço como os chips do card (PriceChips, variação `auto`): cada valor num chip com borda, o detalhe unido a ele por
 * um traço; depois, a observação e o asterisco do valor inferido, fora dos chips (pago e gratuito não levam).
 */
function pricePieces(ctx: CanvasRenderingContext2D, price: string, locale: Locale, ticket: HTMLImageElement, colors: PieceColors): Piece[] {
  const { items, extras } = priceItems(price, locale)
  const pieces: Piece[] = [
    {
      width: ICON + 8,
      draw: (x, top) => ctx.drawImage(ticket, x, top + CHIP_H / 2 - ICON / 2, ICON, ICON),
    },
  ]
  for (const group of groupDetails(items)) {
    const parts = group.map(({ value, label, uncertain }) => {
      const amount = uncertain ? `${value}?` : value
      ctx.font = CHIP_FONT
      const amountWidth = ctx.measureText(amount).width
      ctx.font = CHIP_LABEL_FONT
      const labelWidth = label ? ctx.measureText(` ${label}`).width : 0
      return { amount, label, amountWidth, width: CHIP_PAD + amountWidth + labelWidth + CHIP_PAD }
    })
    const width = parts.reduce((sum, part) => sum + part.width, 0)
    pieces.push({
      width: width + 6,
      draw: (x, top) => {
        ctx.strokeStyle = colors.border
        ctx.lineWidth = 2
        ctx.beginPath()
        ctx.roundRect(x + 1, top + 1, width - 2, CHIP_H - 2, 14)
        ctx.stroke()
        const center = top + CHIP_H / 2
        let px = x
        for (const [index, part] of parts.entries()) {
          if (index > 0) {
            ctx.fillStyle = colors.border
            ctx.fillRect(px - 1, top, 2, CHIP_H)
          }
          ctx.font = CHIP_FONT
          ctx.fillStyle = colors.fg
          ctx.fillText(part.amount, px + CHIP_PAD, textTop(ctx, CHIP_FONT, center))
          if (part.label) {
            ctx.font = CHIP_LABEL_FONT
            ctx.fillStyle = colors.muted
            ctx.fillText(` ${part.label}`, px + CHIP_PAD + part.amountWidth, textTop(ctx, CHIP_LABEL_FONT, center))
          }
          px += part.width
        }
      },
    })
  }
  const tail = `${extras.join(' · ')}${shotPrice(price, locale).endsWith('*') ? '*' : ''}`
  if (tail) {
    const font = `600 22px ${SANS}`
    ctx.font = font
    const width = ctx.measureText(tail).width
    // O asterisco encosta no último chip (o espaço de 6 px depois dele vira 2).
    pieces.push({
      width: width + 10 - 4,
      draw: (x, top) => {
        ctx.font = font
        ctx.fillStyle = colors.muted
        ctx.fillText(tail, x - 4, textTop(ctx, font, top + CHIP_H / 2))
      },
    })
  }
  return pieces
}

const TAG_H = 30

/**
 * Chip da tag do evento, com o texto diminuindo até caber em `maxWidth` (de 18 a 14 px; abaixo disso, corta com …).
 * Cor dos estilos da tag, com os apelidos resolvidos (ALIAS: WCS → West Coast Swing, Shag → Swing): um estilo, a cor
 * dele; vários (SBK, Afro-Latinas), um degradê das cores deles, na ordem da tag; nenhum, neutro.
 */
function drawTag(ctx: CanvasRenderingContext2D, tag: string, x: number, top: number, maxWidth: number) {
  const colors = parseGenres(tag).map((genre) => classColors(genreColorClasses(genre)))
  if (colors.length === 0) colors.push(classColors('bg-neutral text-neutral-foreground'))
  // Texto: o do estilo quando todos usam o mesmo; senão, branco (sobre as cores fortes do degradê).
  const fg = colors.every((color) => color.fg === colors[0].fg) ? colors[0].fg : '#ffffff'
  const pad = 10
  let size = 18
  let label = tag
  const fontAt = (value: number) => `700 ${value}px ${SANS}`
  ctx.font = fontAt(size)
  while (size > 14 && ctx.measureText(label).width + 2 * pad > maxWidth) ctx.font = fontAt(--size)
  while (label.length > 1 && ctx.measureText(label).width + 2 * pad > maxWidth) label = `${label.slice(0, -2)}…`
  const width = ctx.measureText(label).width + 2 * pad
  if (colors.length === 1) ctx.fillStyle = colors[0].bg
  else {
    const blend = ctx.createLinearGradient(x, 0, x + width, 0)
    for (const [index, color] of colors.entries()) blend.addColorStop(index / (colors.length - 1), color.bg)
    ctx.fillStyle = blend
  }
  roundRect(ctx, x, top, width, TAG_H, 10)
  ctx.fillStyle = fg
  ctx.fillText(label, x + pad, textTop(ctx, fontAt(size), top + TAG_H / 2))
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
  /** Faixas das linhas alternadas: a medição anota (`draw` falso) e o desenho pinta antes do conteúdo. */
  stripes: { top: number; bottom: number; last: boolean }[],
): number {
  const page = classColors('bg-background text-foreground')
  const muted = classColors('text-muted-foreground').fg
  const brand = classColors('text-primary-ink bg-primary/10')
  const line = classColors('border-border bg-border').bg
  const colors: PieceColors = { fg: page.fg, muted, border: line }
  const text = (value: string, x: number, y: number, font: string, color: string | CanvasGradient) => {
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
    // Linhas levemente listradas: um evento sim, um não, com um fundo bem leve na cor do texto.
    ctx.globalAlpha = 0.045
    ctx.fillStyle = page.fg
    for (const { top, bottom, last } of stripes) {
      // A última do dia fica sem os cantos de baixo arredondados.
      ctx.beginPath()
      ctx.roundRect(PAD - 12, top, WIDTH - 2 * PAD + 24, bottom - top, last ? [14, 14, 0, 0] : 14)
      ctx.fill()
    }
    ctx.globalAlpha = 1
  }

  // Cabeçalho: a logo à esquerda e, ao lado, o título ("Calendário semanal" e, com filtro, os gêneros dele, cada um na
  // cor da tag) e a data. Gêneros que não cabem ao lado do título vão para a linha de baixo, numa fonte menor até
  // caberem numa linha (abaixo do mínimo, quebram).
  const headerTop = y
  if (draw) ctx.drawImage(icons.logo, PAD, y, LOGO, LOGO)
  const headX = PAD + LOGO + LOGO_GAP
  const headWidth = WIDTH - PAD - headX
  const filter = (texts.filter ?? []).map(({ name, genres }) => ({
    name,
    color: genres.length ? genres.map((genre) => classColors(genreColorClasses(genre)).bg) : [classColors(OTHER_COLOR_CLASSES).bg],
  }))
  const widthAt = (size: number, value: string) => {
    ctx.font = `600 ${size}px ${DISPLAY}`
    return ctx.measureText(value).width
  }
  const list = filter.map(({ name }) => name).join(', ')
  // Linhas do bloco: o título (com os gêneros ao lado, se couberem) e as linhas só de gêneros, cada uma no seu tamanho.
  // Cor da palavra: uma, ou as paradas de um degradê da esquerda para a direita dela (sigla de vários estilos).
  type Word = { value: string; color: string | readonly string[]; x: number }
  const rows: { size: number; words: Word[] }[] = [{ size: TITLE_SIZE, words: [{ value: texts.title, color: brand.fg, x: headX }] }]
  const headTitleWidth = widthAt(TITLE_SIZE, texts.title)
  if (filter.length && headTitleWidth + widthAt(TITLE_SIZE, ` ${list}`) <= headWidth) {
    let x = headX + headTitleWidth
    for (const [index, { name, color }] of filter.entries()) {
      const separator = index ? ', ' : ' '
      rows[0].words.push({ value: separator, color: muted, x })
      x += widthAt(TITLE_SIZE, separator)
      rows[0].words.push({ value: name, color, x })
      x += widthAt(TITLE_SIZE, name)
    }
  } else if (filter.length) {
    let size = TITLE_SIZE - 4
    while (size > GENRES_MIN_SIZE && widthAt(size, list) > headWidth) size -= 2
    let current: Word[] = []
    let x = headX
    for (const [index, { name, color }] of filter.entries()) {
      // A vírgula fica no fim da linha de cima, na cor da data (não na do gênero).
      if (index) {
        current.push({ value: ',', color: muted, x })
        x += widthAt(size, ', ')
      }
      if (x > headX && x + widthAt(size, name) > headX + headWidth) {
        rows.push({ size, words: current })
        current = []
        x = headX
      }
      current.push({ value: name, color, x })
      x += widthAt(size, name)
    }
    rows.push({ size, words: current })
  }
  // Altura de cada linha: 1,2 × a fonte; da última até a data, 64 px no tamanho cheio (proporcional nos menores).
  const rowHeight = (size: number) => Math.round(size * 1.2)
  const blockHeight = rows.reduce((sum, { size }) => sum + rowHeight(size), 0) + 4 + 36
  y += Math.max(0, (LOGO - blockHeight) / 2)
  for (const { size, words } of rows) {
    for (const word of words) {
      let paint: string | CanvasGradient = typeof word.color === 'string' ? word.color : word.color[0]
      if (typeof word.color !== 'string' && word.color.length > 1) {
        const blend = ctx.createLinearGradient(word.x, 0, word.x + widthAt(size, word.value), 0)
        for (const [index, stop] of word.color.entries()) blend.addColorStop(index / (word.color.length - 1), stop)
        paint = blend
      }
      text(word.value, word.x, y, `600 ${size}px ${DISPLAY}`, paint)
    }
    y += rowHeight(size)
  }
  y += 4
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
      if (draw) ctx.drawImage(icons.clock, PAD, capCenter(ctx, timeFont, y + 2) - ICON / 2, ICON, ICON)
      text(formatTimeRange(event, locale), PAD + ICON + ICON_GAP, y + 2, timeFont, page.fg)
      // Tag do calendário embaixo do horário, num chip (na cor do estilo quando a tag é um estilo; neutro se não).
      const tagBottom = texts.eventTag && event.rawTag ? top + 40 + TAG_H : top
      if (draw && texts.eventTag && event.rawTag) drawTag(ctx, event.rawTag, PAD + ICON + ICON_GAP, top + 40, timeWidth + TIME_GAP - 12)
      ctx.font = `600 28px ${DISPLAY}`
      for (const row of wrap(ctx, event.title, titleWidth)) {
        text(row, titleX, y, ctx.font, page.fg)
        y += 34
      }
      // Local com o endereço (sem país e código postal), quebrando em mais linhas se precisar.
      ctx.font = detailFont
      if (event.venue) {
        const place = venueLine(event.venue)
        if (draw) ctx.drawImage(icons.pin, titleX, capCenter(ctx, detailFont, y + 1) - (ICON - 2) / 2, ICON - 2, ICON - 2)
        for (const row of wrap(ctx, place, titleWidth - ICON - 6)) {
          text(row, titleX + ICON + 6, y + 1, detailFont, muted)
          y += 30
        }
      }
      // Preço em chips (como no card), o asterisco fora deles, e o Instagram de quem organiza à direita: tudo numa
      // linha da altura do chip, com os ícones e os textos centrados nela (os chips quebram se não couberem; o
      // Instagram desce para a linha de baixo, ainda à direita, se não couber ao lado deles).
      const pieces = event.price ? pricePieces(ctx, event.price, locale, icons.ticket, colors) : []
      const instagram = organizerInstagram(event)
      const handle = instagram ? iconText(ctx, icons.instagram, `@${instagram}`, detailFont, muted) : undefined
      if (pieces.length || handle) {
        let dx = titleX
        y -= 2
        for (const piece of pieces) {
          if (dx > titleX && dx + piece.width > WIDTH - PAD) {
            dx = titleX
            y += CHIP_H + 8
          }
          if (draw) piece.draw(dx, y)
          dx += piece.width
        }
        if (handle) {
          // Sem o espaço de 10 px do fim: encosta na margem direita.
          const hx = WIDTH - PAD - (handle.width - 10)
          if (dx > titleX && hx < dx + 16) y += CHIP_H + 8
          if (draw) handle.draw(hx, y)
        }
        y += CHIP_H + 8
      }
      y = Math.max(y, top + 34, tagBottom) + 10
      // Faixa dos eventos alternados (o 2º, o 4º… do dia), do meio do espaço de cima ao meio do de baixo.
      if (!draw && index % 2 === 1) stripes.push({ top: top - 11, bottom: y + 1, last: index === events.length - 1 })
      y += 12
    }
    y += 12
  }

  // Asterisco dos preços: só quando algum evento mostra preço.
  // Numa caixa de fundo acinzentado.
  if (days.some(({ events }) => events.some((event) => event.price && shotPrice(event.price, locale).endsWith('*')))) {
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
    clock: await iconImage(ClockIcon, classColors('text-foreground').fg),
    pin: await iconImage(MapPinIcon, classColors('text-muted-foreground').fg),
    ticket: await iconImage(TicketIcon, classColors('text-muted-foreground').fg),
    instagram: await iconImage(InstagramLogoIcon, classColors('text-muted-foreground').fg),
    logo: await loadImage(logoUrl),
  }
  const stripes: { top: number; bottom: number; last: boolean }[] = []
  canvas.height = Math.ceil(layout(ctx, days, texts, locale, icons, false, stripes))
  layout(ctx, days, texts, locale, icons, true, stripes)
  return new Promise((resolve, reject) => canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('PNG vazio'))), 'image/png'))
}
