import { htmlToText } from '../lib/text'

// Aula ou workshop antes da festa, lido do título e da descrição ("🕗 20:00-21:00 Workshop by…", "Aulas de Abertura |
// 17h30 às 18h30", "Bachata lesson (1 hour – starts at 19:00)"). Para revisar: /review/classes.

/** `yes`: a aula tem horário ou é a abertura da noite; `maybe`: só cita aula ou workshop (pode ser outra coisa). */
export type ClassCertainty = 'yes' | 'maybe'
export type ClassHint = { certainty: ClassCertainty; snippet: string }

const CLASS = /(?<!\p{L})(?:aulas?|workshops?|masterclass(?:es)?|bootcamp|class(?:es)?|lessons?)(?!\p{L})/iu
// Horário na mesma linha: "20:00", "18h30", "21h", "5:30 PM", "7pm", "starts at".
const TIME = /(?<!\d)\d{1,2}(?::\d{2}|h\d{0,2})(?!\d)|(?<!\d)\d{1,2}\s*(?:am|pm)\b|\bstarts?\s+at\b/iu
// Abertura da noite, sem horário: "começa com uma aula", "arranca com 1 workshop", "opening class", "aula de abertura",
// "beginners workshop", "workshop de iniciação".
const OPENING = [
  /\b(?:come[cç]a|arranca|abre|starts?|opens?)\s+(?:com|with)\s+(?:\S+\s+){0,3}?(?:aula|workshop|class|lesson)/iu,
  /\b(?:opening|intro|beginners?|taster)\s+(?:class|workshop|lesson)/iu,
  /\b(?:aulas?|workshops?)\s+(?:de\s+)?(?:abertura|inicia[cç][aã]o|taster)\b/iu,
]

const SNIPPET = 140

/** Aula ou workshop do evento, com a linha onde aparece; `undefined` quando não cita nenhum. */
export function classHint(event: { title: string; description?: string }): ClassHint | undefined {
  if (CLASS.test(event.title)) return { certainty: 'yes', snippet: event.title }
  const lines = htmlToText(event.description, { normalize: true })
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => CLASS.test(line))
  if (lines.length === 0) return undefined
  const sure = lines.find((line) => TIME.test(line) || OPENING.some((phrase) => phrase.test(line)))
  const line = sure ?? lines[0]
  return { certainty: sure ? 'yes' : 'maybe', snippet: line.length > SNIPPET ? `${line.slice(0, SNIPPET - 1)}…` : line }
}
