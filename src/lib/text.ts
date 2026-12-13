// Utilitários de texto usados por domínio, SEO e telas.

const BLOCK_END = /<br\s*\/?>|<\/(?:p|div|li|h\d)>/gi
const ENTITIES: Record<string, string> = { '&amp;': '&', '&nbsp;': ' ', '&lt;': '<', '&gt;': '>', '&quot;': '"', '&#39;': "'" }

type HtmlToTextOptions = {
  /** Mantém o href de cada link no texto (ex.: perfis do Instagram só no link). */
  keepLinks?: boolean
  /** Normaliza letras estilizadas (𝐅𝐨𝐥𝐤 → Folk) com NFKC. */
  normalize?: boolean
  /**
   * O que entra no lugar das outras tags: '' (padrão, para exibir: "<b>Hi</b>!" → "Hi!") ou ' ' (para
   * procurar palavras e @perfis sem grudar: "<b>@a</b><b>@b</b>" → "@a @b").
   */
  tagSeparator?: '' | ' '
}

/**
 * HTML da descrição do calendário → texto: quebra de linha no lugar de <br> e fim de parágrafo,
 * sem as outras tags, entidades comuns decodificadas e espaços repetidos juntados.
 */
export function htmlToText(
  html: string | undefined,
  { keepLinks = false, normalize = false, tagSeparator = '' }: HtmlToTextOptions = {},
): string {
  let text = (html ?? '').replace(BLOCK_END, '\n')
  if (keepLinks) text = text.replace(/<a\s[^>]*href="([^"]*)"[^>]*>/gi, ' $1 ')
  text = text
    .replace(/<[^>]*>/g, tagSeparator)
    .replace(/&(?:amp|nbsp|lt|gt|quot|#39);/g, (entity) => ENTITIES[entity])
    .replace(/[ \t]+/g, ' ')
    .replace(/ *\n */g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
  return normalize ? text.normalize('NFKC') : text
}

/** Distância de edição (Levenshtein): quantas letras trocar, pôr ou tirar para ir de `a` a `b`. */
export function levenshtein(a: string, b: string): number {
  let previous = Array.from({ length: b.length + 1 }, (_, i) => i)
  for (let i = 1; i <= a.length; i++) {
    const current = [i]
    for (let j = 1; j <= b.length; j++) {
      current[j] = Math.min(previous[j] + 1, current[j - 1] + 1, previous[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1))
    }
    previous = current
  }
  return previous[b.length]
}

/** Pedaço de um texto na comparação com outro: `changed` quando não está no outro. */
export type DiffPart = { text: string; changed: boolean }

/**
 * Diferença letra a letra entre dois textos (maior subsequência comum): o que cada um tem que o outro
 * não tem fica `changed`. Ex.: "mude.cafetaria" × "mude.cafeteria" → o "a" de um e o "e" do outro.
 */
export function charDiff(a: string, b: string): [DiffPart[], DiffPart[]] {
  const rows = a.length + 1
  const cols = b.length + 1
  const lcs = Array.from({ length: rows }, () => new Array<number>(cols).fill(0))
  for (let i = a.length - 1; i >= 0; i--)
    for (let j = b.length - 1; j >= 0; j--) lcs[i][j] = a[i] === b[j] ? lcs[i + 1][j + 1] + 1 : Math.max(lcs[i + 1][j], lcs[i][j + 1])
  const left: DiffPart[] = []
  const right: DiffPart[] = []
  const push = (parts: DiffPart[], char: string, changed: boolean) => {
    const last = parts.at(-1)
    if (last && last.changed === changed) last.text += char
    else parts.push({ text: char, changed })
  }
  let i = 0
  let j = 0
  while (i < a.length || j < b.length) {
    if (i < a.length && j < b.length && a[i] === b[j]) {
      push(left, a[i++], false)
      push(right, b[j++], false)
    } else if (j >= b.length || (i < a.length && lcs[i + 1][j] >= lcs[i][j + 1])) push(left, a[i++], true)
    else push(right, b[j++], true)
  }
  return [left, right]
}
