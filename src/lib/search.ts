import MiniSearch from 'minisearch'
import { levenshtein } from './text'

// Busca das listas do app (pessoas do @, estilos, locais) com o MiniSearch: palavras em qualquer ordem,
// começo de palavra ("lumi" → Lumiar) e erro de digitação ("kizomaba" → Kizomba). Ordem dos resultados:
// 1. quem começa com o texto (no campo principal: o @, o nome do estilo…), em ordem alfabética;
// 2. os do MiniSearch, do mais relevante para o menos;
// 3. quem só contém o texto no meio de uma palavra ("swing" em "ahistoryofswing"), que o MiniSearch não acha.

/** Sem acento e em minúsculas: "Forró" e "forro" comparam igual. */
const fold = (text: string) => text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()

/** Palavras: tudo o que não é letra nem número separa ("noites_latinas_lx" → noites, latinas, lx). */
const WORD_SEPARATOR = /[^\p{L}\p{N}]+/u

type Field<T> = (item: T) => string | readonly string[] | undefined

export type SearchOptions<T> = {
  /** Campos procurados, com o texto de cada um. */
  fields: Record<string, Field<T>>
  /** Peso de cada campo (padrão 1): o @ vale mais que os estilos da pessoa. */
  boost?: Record<string, number>
  /** O texto do campo principal, para quem começa com o texto digitado vir antes (e em ordem alfabética). */
  primary: (item: T) => string
}

const asText = (value: string | readonly string[] | undefined) => (typeof value === 'string' ? value : (value ?? []).join(' '))

/** Prepara a busca numa lista (o índice é montado uma vez); a função devolvida filtra e ordena. */
export function createSearch<T>(items: readonly T[], { fields, boost, primary }: SearchOptions<T>): (query: string) => T[] {
  const names = Object.keys(fields)
  const docs = items.map((item, id) => ({ id, ...Object.fromEntries(names.map((name) => [name, asText(fields[name](item))])) }))
  const index = new MiniSearch<(typeof docs)[number]>({
    fields: names,
    tokenize: (text) => text.split(WORD_SEPARATOR).filter(Boolean),
    processTerm: (term) => fold(term) || null,
    searchOptions: {
      prefix: true,
      // Uma letra errada a cada 5 (só em palavras de 4 letras ou mais: "sal" não vira "sol").
      fuzzy: (term) => (term.length >= 4 ? 0.2 : false),
      combineWith: 'AND',
      // undefined explícito quebra o MiniSearch: o padrão dele é {}.
      boost: boost ?? {},
    },
  })
  index.addAll(docs)
  const primaries = items.map((item) => fold(primary(item)))
  const haystacks = docs.map((doc) => fold(names.map((name) => doc[name as keyof typeof doc]).join(' ')))

  return (query) => {
    const q = fold(query.trim())
    if (!q) return [...items]
    const starts = primaries
      .flatMap((text, id) => (text.startsWith(q) ? [id] : []))
      .sort((a, b) => primaries[a].localeCompare(primaries[b]))
    const seen = new Set(starts)
    const found = index.search(q).flatMap(({ id }) => (seen.has(id as number) ? [] : [id as number]))
    for (const id of found) seen.add(id)
    const contains = haystacks.flatMap((text, id) => (!seen.has(id) && text.includes(q) ? [id] : []))
    return [...starts, ...found, ...contains].map((id) => items[id])
  }
}

/**
 * Trechos [início, fim) de `text` que combinam com `query`, para destacar na lista, com as mesmas regras da
 * busca: cada palavra digitada no começo de uma palavra do texto, sem acento ("forro" → "Forró"), no meio
 * dela ("swing" em "ahistoryofswing") ou com uma letra errada a cada 5 ("lumar" → "Lumiar").
 */
export function matchRanges(text: string, query: string): [number, number][] {
  const terms = fold(query).split(WORD_SEPARATOR).filter(Boolean)
  if (terms.length === 0) return []
  const ranges: [number, number][] = []
  for (const word of text.matchAll(/[\p{L}\p{N}]+/gu)) {
    // Letra a letra, para as posições baterem com o texto original ("Forró" e "forro" têm 5 letras).
    const folded = word[0].replace(/./gu, (char) => fold(char) || char)
    if (folded.length !== word[0].length) continue
    for (const term of terms) {
      let at = folded.indexOf(term)
      let length = term.length
      if (at < 0 && term.length >= 4) {
        // Começo da palavra com até uma letra a mais ou a menos ("rigeira" → "Rigueira").
        const max = Math.floor(term.length * 0.2)
        const size = [term.length, term.length + 1, term.length - 1].find(
          (n) => n <= folded.length && levenshtein(folded.slice(0, n), term) <= max,
        )
        if (size) [at, length] = [0, size]
      }
      if (at >= 0) ranges.push([word.index + at, word.index + at + length])
    }
  }
  // Em ordem e sem sobreposição.
  ranges.sort((a, b) => a[0] - b[0])
  return ranges.reduce<[number, number][]>((merged, range) => {
    const last = merged.at(-1)
    if (last && range[0] <= last[1]) last[1] = Math.max(last[1], range[1])
    else merged.push([...range])
    return merged
  }, [])
}

/** Se algo no texto combina com a busca (para destacar um chip inteiro). */
export const hasMatch = (text: string, query: string) => !!query.trim() && matchRanges(text, query).length > 0
