import type { DanceEvent } from '../../../domain/event'
import { normalizePrice, translatePrice } from '../../../domain/price/translatePrice'

export type PriceRow = { price: string; count: number; pt: string; en: string; untranslated: boolean }

/** Preços distintos dos eventos (os mais comuns primeiro), com a versão em pt-BR e en-US. */
export function priceRows(events: readonly DanceEvent[]): PriceRow[] {
  const counts = new Map<string, number>()
  for (const event of events) {
    const price = event.price?.trim()
    if (price) counts.set(price, (counts.get(price) ?? 0) + 1)
  }
  const rows: PriceRow[] = [...counts].map(([price, count]) => {
    const pt = normalizePrice(price)
    const en = translatePrice(price, 'en-US')
    // Texto com letras que passou igual pelo tradutor: falta regra (ou não é preço).
    return { price, count, pt, en, untranslated: /\p{L}/u.test(pt) && en === pt }
  })
  return rows.sort((a, b) => b.count - a.count || a.price.localeCompare(b.price, 'pt'))
}
