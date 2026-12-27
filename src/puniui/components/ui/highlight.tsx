import { matchRanges } from '../../lib/match-ranges'
import { cn } from '../../lib/utils'

export type HighlightProps = {
  text: string
  /** Search text. Its words are found ignoring case and accents, with one typo allowed in longer words. */
  query: string
  /** Classes of the highlighted parts. */
  markClassName?: string
}

/** The text with the parts that match a search highlighted in `<mark>`. */
export function Highlight({ text, query, markClassName }: HighlightProps) {
  const ranges = query.trim() ? matchRanges(text, query) : []
  if (ranges.length === 0) return text
  const parts = []
  let last = 0
  for (const [start, end] of ranges) {
    if (start > last) parts.push(text.slice(last, start))
    parts.push(
      <mark key={start} className={cn('rounded-sm bg-amber-300/70 text-inherit dark:bg-amber-400/40', markClassName)}>
        {text.slice(start, end)}
      </mark>,
    )
    last = end
  }
  parts.push(text.slice(last))
  return <>{parts}</>
}
