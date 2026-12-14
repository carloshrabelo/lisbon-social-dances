import { htmlToText } from '../lib/text'

// Local lido da descrição, quando o calendário não tem o campo `location`: a linha do alfinete
// ("📍Lisboa Ginásio Clube"). Os eventos com local daqui aparecem em /review/no-venue, para
// corrigir no calendário.

/** Só a cidade não serve de local: o pino cairia no centro da cidade. */
const ONLY_CITY = /^(?:lisboa|lisbon|porto|oporto|almada|cascais|sintra|oeiras|amadora|portugal)(?:\s*,\s*(?:portugal|lisboa|lisbon))*$/

/** Texto comparável: sem acento, minúsculo, espaços simples. */
const comparable = (text: string) => text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/\s+/g, ' ').trim()

/** Marcas de formatação do WhatsApp/Markdown: *negrito*, _itálico_, ~riscado~, `código` (o _ só nas pontas das palavras). */
const stripFormatting = (text: string) => text.replace(/[*~`]+|(?<![\p{L}\p{N}])_+|_+(?![\p{L}\p{N}])/gu, '')

const words = (text: string) => comparable(text).match(/\p{L}{3,}/gu) ?? []

/**
 * O texto parece o nome do evento: pelo menos 2 palavras do título e 60% das palavras do texto.
 * "TROPICAL OPORTO DANCE CONGRESS" em "Festival Tropical Oporto Dance" sim; "Lux Frágil" em
 * "Kizomba no Lux" não (só 1 palavra).
 */
function isTitle(text: string, title: string): boolean {
  const inTitle = new Set(words(title))
  const textWords = words(text)
  const shared = textWords.filter((word) => inTitle.has(word)).length
  return shared >= 2 && shared >= textWords.length * 0.6
}

/**
 * Local na linha do 📍 da descrição (HTML ou texto), ou undefined. Quando o texto é o nome de um
 * local do venues.json, devolve a chave dele, para o evento ganhar as coordenadas salvas. `title`: o
 * 📍 às vezes abre o bloco com o nome do evento ("📍 TROPICAL OPORTO DANCE CONGRESS"), que não é local.
 */
export function locationFromDescription(
  description: string | undefined,
  venues: Record<string, { name: string }>,
  title = '',
): string | undefined {
  const line = htmlToText(description, { tagSeparator: ' ' })
    .split('\n')
    .find((text) => text.includes('📍'))
  const text = (line && stripFormatting(line.slice(line.indexOf('📍') + '📍'.length)))
    ?.replace(/\s+/g, ' ')
    .replace(/^[\s:–—-]+|[\s.,;:!–—-]+$/g, '')
  if (!text || text.length > 120 || !/\p{L}{2}/u.test(text) || ONLY_CITY.test(comparable(text)) || isTitle(text, title)) return undefined
  const known = Object.entries(venues).find(([key, venue]) => comparable(venue.name) === comparable(text) || key === text)
  return known?.[0] ?? text
}
