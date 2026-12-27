/** Lower case without accents: "Forró" → "forro". */
export const fold = (text: string) => text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()

const WORD_SEPARATOR = /[^\p{L}\p{N}]+/u

/** Edit distance between two strings (insertions, deletions and substitutions). */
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

/**
 * Ranges `[start, end)` of `text` that match the words of `query`, ignoring case and accents. Terms of 4+ letters also
 * match the start of a word with one letter more or less ("rigeira" → "Rigueira"). Sorted and without overlaps.
 */
export function matchRanges(text: string, query: string): [number, number][] {
  const terms = fold(query).split(WORD_SEPARATOR).filter(Boolean)
  if (terms.length === 0) return []
  const ranges: [number, number][] = []
  for (const word of text.matchAll(/[\p{L}\p{N}]+/gu)) {
    // Letter by letter, so positions match the original text ("Forró" and "forro" have 5 letters).
    const folded = word[0].replace(/./gu, (char) => fold(char) || char)
    if (folded.length !== word[0].length) continue
    for (const term of terms) {
      let at = folded.indexOf(term)
      let length = term.length
      if (at < 0 && term.length >= 4) {
        const max = Math.floor(term.length * 0.2)
        const size = [term.length, term.length + 1, term.length - 1].find(
          (n) => n <= folded.length && levenshtein(folded.slice(0, n), term) <= max,
        )
        if (size) [at, length] = [0, size]
      }
      if (at >= 0) ranges.push([word.index + at, word.index + at + length])
    }
  }
  ranges.sort((a, b) => a[0] - b[0])
  return ranges.reduce<[number, number][]>((merged, range) => {
    const last = merged.at(-1)
    if (last && range[0] <= last[1]) last[1] = Math.max(last[1], range[1])
    else merged.push([...range])
    return merged
  }, [])
}

/** Whether `text` matches every word of `query` (in any order), with the rules of `matchRanges`. */
export function matchesAll(text: string, query: string): boolean {
  const terms = fold(query).split(WORD_SEPARATOR).filter(Boolean)
  return terms.every((term) => matchRanges(text, term).length > 0)
}
