/**
 * Formatação no padrão do WhatsApp (o texto vem e volta de lá): *negrito*, _itálico_, ~riscado~, ```monoespaçado```,
 * `código`, listas ("- ", "1. ") e citação ("> "). Funções puras sobre o texto selecionado; o editor troca a seleção.
 */

export type InlineFormat = 'bold' | 'italic' | 'strike' | 'mono' | 'code'
export type LineFormat = 'bullet' | 'numbered' | 'quote'

export const MARKER: Record<InlineFormat, string> = { bold: '*', italic: '_', strike: '~', mono: '```', code: '`' }

const LINE_PREFIX: Record<LineFormat, RegExp> = { bullet: /^- /, numbered: /^\d+\. /, quote: /^> / }
const ANY_PREFIX = /^(?:- |\d+\. |> )/

/** Marca (ou desmarca, se já está marcado) um trecho: os espaços das pontas ficam fora das marcas, como o WhatsApp exige. */
function wrapOne(text: string, marker: string): string {
  const [, lead, body, trail] = text.match(/^(\s*)([\s\S]*?)(\s*)$/) ?? ['', '', text, '']
  if (!body) return text
  const wrapped = body.length >= marker.length * 2 && body.startsWith(marker) && body.endsWith(marker)
  return lead + (wrapped ? body.slice(marker.length, -marker.length) : `${marker}${body}${marker}`) + trail
}

/**
 * Seleção com a formatação ligada ou desligada. Negrito, itálico, riscado e código valem por linha no WhatsApp:
 * cada linha com texto ganha as próprias marcas. O monoespaçado (```) pode cobrir várias linhas de uma vez.
 */
export function toggleInline(text: string, format: InlineFormat): string {
  const marker = MARKER[format]
  if (format === 'mono') return wrapOne(text, marker)
  return text
    .split('\n')
    .map((line) => wrapOne(line, marker))
    .join('\n')
}

/**
 * Linhas (do começo da primeira até o fim da seleção) com o prefixo de lista ou citação. Se todas as linhas com
 * texto já têm esse prefixo, tira; senão, troca o prefixo que houver pelo novo. A lista numerada conta só as linhas
 * com texto. Linha vazia (cursor numa linha nova): só o prefixo.
 */
export function toggleLines(text: string, format: LineFormat): string {
  const lines = text.split('\n')
  const filled = lines.filter((line) => line.trim())
  if (filled.length === 0) return `${text}${prefix(format, 1)}`
  const remove = filled.every((line) => LINE_PREFIX[format].test(line))
  let count = 0
  return lines
    .map((line) => {
      if (!line.trim()) return line
      if (remove) return line.replace(LINE_PREFIX[format], '')
      count += 1
      return prefix(format, count) + line.replace(ANY_PREFIX, '')
    })
    .join('\n')
}

const prefix = (format: LineFormat, n: number) => (format === 'bullet' ? '- ' : format === 'numbered' ? `${n}. ` : '> ')

/** Trecho formatado no texto: [start, end) com as marcas, e o tamanho das marcas de cada ponta. */
export type FormatRange = { format: InlineFormat; start: number; end: number; marker: number }

const escape = (text: string) => text.replace(/[*]/g, '\\$&')

/**
 * Marca de uma letra (*, _, ~, `) como o WhatsApp lê: abre depois de início, espaço ou pontuação e antes de algo
 * que não é espaço; fecha depois de algo que não é espaço e antes de fim, espaço ou pontuação; numa linha só.
 */
const inlinePattern = (marker: string) => {
  const m = escape(marker)
  return new RegExp(String.raw`(?<![\p{L}\p{N}${m}])${m}[^\s${m}](?:[^\n${m}]*?[^\s${m}])?${m}(?![\p{L}\p{N}${m}])`, 'gu')
}

const PATTERNS: [InlineFormat, RegExp][] = [
  ['bold', inlinePattern('*')],
  ['italic', inlinePattern('_')],
  ['strike', inlinePattern('~')],
  ['code', inlinePattern('`')],
]

/**
 * Trechos com formatação do WhatsApp no texto, para mostrar no editor como vai aparecer. O monoespaçado (```) vem
 * primeiro e pode ter várias linhas; dentro dele nada mais é formatado. Os outros podem se combinar (*_assim_*).
 */
export function formatRanges(text: string): FormatRange[] {
  const ranges: FormatRange[] = []
  for (const match of text.matchAll(/```(?=\S)[\s\S]*?\S```/g))
    ranges.push({ format: 'mono', start: match.index, end: match.index + match[0].length, marker: 3 })
  // Dentro do monoespaçado as marcas não valem: o trecho vira letras para a busca.
  let masked = text
  for (const { start, end } of ranges) masked = masked.slice(0, start) + 'x'.repeat(end - start) + masked.slice(end)
  for (const [format, pattern] of PATTERNS)
    for (const match of masked.matchAll(pattern)) ranges.push({ format, start: match.index, end: match.index + match[0].length, marker: 1 })
  return ranges.sort((a, b) => a.start - b.start)
}
