import { type DanceEvent } from '../../domain/event'
import { type IsoDate } from '../../lib/dates'
import { formatTimeRange } from '../events/format'
import { type WeekDay } from './weekShot'

// Texto da semana (flag weekShot): a mesma semana da imagem, no formato que o Até Terça posta nos grupos (WhatsApp).
// O texto é fixo e bilíngue (português/inglês), seja qual for o idioma do app.

const LINKS = '< More parties at https://lisbondance.com/ and https://pasdedeux.pt/ (created by AtéTerça) >'

/** Lista em inglês: "Salsa", "Salsa & Bachata", "Salsa, Bachata & Kizomba". */
const englishList = (names: readonly string[]) =>
  names.length > 1 ? `${names.slice(0, -1).join(', ')} & ${names.at(-1)}` : (names[0] ?? '')

/** Primeira linha: com filtro, os gêneros dele ("This week's Salsa & Bachata parties!"). */
const title = (genres: readonly string[]) => `This week's ${genres.length ? `${englishList(genres)} ` : ''}parties!`

/** Nome do dia como nos posts: domingo = 0. */
const DAY_NAMES = [
  'Domingo/Sunday',
  '2a Feira/Monday',
  '3a Feira/Tuesday',
  '4a Feira/Wednesday',
  '5a Feira/Thursday',
  '6a Feira/Friday',
  'Sábado/Saturday',
] as const

const dayName = (day: IsoDate) => DAY_NAMES[new Date(`${day}T12:00:00Z`).getUTCDay()]

/** Cidade do endereço: a que vem depois do código postal ("1200-678 Lisboa" → "Lisboa"). */
function city(address: string): string | undefined {
  return /\b\d{4}-\d{3}\s+([^,]+)/.exec(address)?.[1]?.trim()
}

/** "Local, Cidade" (sem a cidade quando o endereço não tem código postal ou o nome já a cita). */
export function placeLine(event: DanceEvent): string | undefined {
  const venue = event.venue
  if (!venue) return undefined
  const town = city(venue.address)
  return town && !venue.name.toLowerCase().includes(town.toLowerCase()) ? `${venue.name}, ${town}` : venue.name
}

/** Horário (24 h, "19:45 – 23:00"); evento de dia inteiro em português e inglês, como o resto do texto. */
const timeLine = (event: DanceEvent) => (event.allDay ? 'Dia inteiro/All day' : formatTimeRange(event, 'pt-BR'))

/**
 * A semana em texto: o cabeçalho (com os gêneros do filtro, em `genres`) e, por dia, cada evento com 💃 nome, 🕘 horário, 📌 local e 🔗 link (`link` decide qual: o primeiro da
 * descrição ou a página do evento no app). O dia vai em negrito do WhatsApp (`*…*`). Uma linha em branco entre os eventos do dia e duas entre os dias.
 */
export function weekText(days: readonly WeekDay[], link: (event: DanceEvent) => string, genres: readonly string[] = []): string {
  const blocks = days.map(({ day, events }) => {
    const items = events.map((event) => {
      const place = placeLine(event)
      return [`💃 ${event.title}`, `🕘 ${timeLine(event)}`, place && `📌 ${place}`, `🔗 ${link(event)}`].filter(Boolean).join('\n')
    })
    // Dia sem evento: só o traço.
    return `🗓️ *${dayName(day)}*\n${items.length ? items.join('\n\n') : '---'}`
  })
  return `${[`${title(genres)}\n${LINKS}`, ...blocks].join('\n\n\n')}\n`
}
