import eventsWithClass from '../content/events-with-class.json'
import { htmlToText } from '../lib/text'
import { slugify } from './slug'

// Aula ou workshop antes da festa, lido do título e da descrição ("🕗 20:00-21:00 Workshop by…", "Aulas de Abertura |
// 17h30 às 18h30", "Bachata lesson (1 hour – starts at 19:00)"). Para revisar: /review/classes.

/** `yes`: a aula tem horário ou é a abertura da noite; `maybe`: só cita aula ou workshop (pode ser outra coisa). */
export type ClassCertainty = 'yes' | 'maybe'
export type ClassHint = {
  certainty: ClassCertainty
  snippet: string
  /** Hora de início da aula, quando a linha dela tem uma ("20:00", "18h30", "7pm"): minutos desde 0h. */
  startMinutes?: number
}

const CLASS = /(?<!\p{L})(?:aulas?|workshops?|masterclass(?:es)?|bootcamp|class(?:es)?|lessons?)(?!\p{L})/iu
// Horário na mesma linha: "20:00", "18h30", "21h", "5:30 PM", "7pm", "starts at".
const TIME = /(?<!\d)\d{1,2}(?::\d{2}|h\d{0,2})(?!\d)|(?<!\d)\d{1,2}\s*(?:am|pm)\b|\bstarts?\s+at\b/iu
// Abertura da noite, sem horário: "começa com uma aula", "arranca com 1 workshop", "opening class", "aula de abertura",
// "beginners workshop", "workshop de iniciação".
const OPENING = [
  /\bspecial\s+class\b/iu,
  /\b(?:come[cç]a|arranca|abre|starts?|opens?)\s+(?:com|with)\s+(?:\S+\s+){0,3}?(?:aula|workshop|class|lesson)/iu,
  /\b(?:opening|intro|beginners?|taster)\s+(?:class|workshop|lesson)/iu,
  /\b(?:aulas?|workshops?)\s+(?:de\s+)?(?:abertura|inicia[cç][aã]o|taster)\b/iu,
]

// Eventos que se sabe que têm aula, mas a descrição no calendário não diz (src/content/events-with-class.json): o título
// começa com o nome, sem contar maiúsculas, acentos e pontuação.
const WITH_CLASS = eventsWithClass.map((name) => slugify(name))
const isMarkedWithClass = (title: string) => {
  const slug = slugify(title)
  return WITH_CLASS.some((name) => slug === name || slug.startsWith(`${name}-`))
}

// O organizador avisa que desta vez não há aula: "No workshop this time", "No class this week", "não haverá a aula
// semanal", "sem aula hoje". Um "sem aula: 8€" é só o preço de quem não a faz: não conta como aviso.
const NAME = String.raw`(?:aulas?|workshops?|masterclass(?:es)?|class(?:es)?|lessons?)(?!\p{L})`
const NO_CLASS = [
  new RegExp(String.raw`(?:^[^\p{L}\d]*|\bthere\s+(?:is|are|will\s+be)\s+)no\s+(?:\p{L}+\s+)?${NAME}(?!\s*[:–-]?\s*[€\d])`, 'iu'),
  new RegExp(String.raw`\b(?:no|without)\s+(?:\p{L}+\s+)?${NAME}\s+(?:this|today|tonight)\b`, 'iu'),
  new RegExp(
    String.raw`(?<!\p{L})n[ãa]o\s+(?:h[áa]|haver[áa]|vai\s+haver|temos|teremos|ter[áa])\s+(?:(?:a|as|o|os|nenhuma?)\s+)?${NAME}`,
    'iu',
  ),
  new RegExp(String.raw`(?<!\p{L})sem\s+${NAME}\s+(?:hoje|desta\s+vez|esta\s+semana|nest[ea]\s+(?:dia|noite|edi[cç][aã]o))`, 'iu'),
]

const SNIPPET = 140

// Primeira hora da linha: "20:00", "18h30", "21h", "7pm", "5:30 PM".
const CLOCK = /(?<!\d)(\d{1,2})(?::(\d{2})|h(\d{2})?)?\s*(am|pm)?(?!\d)/giu

/** Hora de início da aula na linha, em minutos desde 0h (só horas com ":", "h" ou am/pm, entre 0h e 23h59). */
export function classStartMinutes(line: string): number | undefined {
  for (const match of line.matchAll(CLOCK)) {
    const [text, hours, colonMinutes, hMinutes, meridiem] = match
    if (!/[:h]|am|pm/iu.test(text)) continue
    let hour = Number(hours)
    const minute = Number(colonMinutes ?? hMinutes ?? 0)
    if (meridiem) hour = (hour % 12) + (meridiem.toLowerCase() === 'pm' ? 12 : 0)
    if (hour < 24 && minute < 60) return hour * 60 + minute
  }
  return undefined
}

/** Aula ou workshop do evento, com a linha onde aparece; `undefined` quando não cita nenhum ou avisa que não há. */
export function classHint(event: { title: string; description?: string }): ClassHint | undefined {
  const text = htmlToText(event.description, { normalize: true })
    .split('\n')
    .map((line) => line.trim())
  if (text.some((line) => NO_CLASS.some((notice) => notice.test(line)))) return undefined
  if (CLASS.test(event.title) || isMarkedWithClass(event.title)) return withTime({ certainty: 'yes', snippet: event.title }, event.title)
  const lines = text.filter((line) => CLASS.test(line))
  if (lines.length === 0) return undefined
  const sure = lines.find((line) => TIME.test(line) || OPENING.some((phrase) => phrase.test(line)))
  const line = sure ?? lines[0]
  return withTime({ certainty: sure ? 'yes' : 'maybe', snippet: line.length > SNIPPET ? `${line.slice(0, SNIPPET - 1)}…` : line }, line)
}

function withTime(hint: ClassHint, line: string): ClassHint {
  const startMinutes = classStartMinutes(line)
  return startMinutes === undefined ? hint : { ...hint, startMinutes }
}
