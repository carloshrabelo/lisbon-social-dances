import { matchRanges } from '../../lib/search'

/** O texto com o que combina com a busca em destaque (as mesmas regras da busca: ver matchRanges). */
export function Highlight({ text, query }: { text: string; query: string }) {
  const ranges = query.trim() ? matchRanges(text, query) : []
  if (ranges.length === 0) return text
  const parts = []
  let last = 0
  for (const [start, end] of ranges) {
    if (start > last) parts.push(text.slice(last, start))
    parts.push(
      <mark key={start} className="rounded-sm bg-amber-300/70 text-inherit dark:bg-amber-400/40">
        {text.slice(start, end)}
      </mark>,
    )
    last = end
  }
  parts.push(text.slice(last))
  return <>{parts}</>
}
