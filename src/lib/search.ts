import MiniSearch from 'minisearch'
import { matchRanges } from '../puniui/lib/match-ranges'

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
 * Se algo no texto combina com a busca (para destacar um chip inteiro), com as regras do destaque da PuniUI
 * (matchRanges, as mesmas da busca).
 */
export const hasMatch = (text: string, query: string) => !!query.trim() && matchRanges(text, query).length > 0
