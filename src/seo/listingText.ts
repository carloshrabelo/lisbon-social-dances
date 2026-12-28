import type { ListingFacts } from '../domain/listingFacts'
import { LOCALE_OF, type PageLang } from '../i18n/localePath'
import { MESSAGES } from '../i18n/messages'

// Frases dos resumos da agenda, iguais no app e nas páginas estáticas (prerender.ts).

/** Nome do dia da semana (0 = segunda): "segunda-feira", "Monday". */
export function weekdayName(weekday: number, lang: PageLang): string {
  // 1/1/2024 foi uma segunda-feira.
  return new Intl.DateTimeFormat(LOCALE_OF[lang], { weekday: 'long', timeZone: 'UTC' }).format(new Date(Date.UTC(2024, 0, 1 + weekday)))
}

/** "Nas próximas duas semanas: 8 eventos na região de Lisboa. Dias com mais eventos: quinta-feira e sábado." */
export function factsText({ count, weekdays }: ListingFacts, lang: PageLang): string {
  const t = MESSAGES[LOCALE_OF[lang]].listing
  const days = new Intl.ListFormat(LOCALE_OF[lang], { type: 'conjunction' }).format(weekdays.map((day) => weekdayName(day, lang)))
  return `${t.nextTwoWeeks(count)} ${t.busiestDays(days)}`
}
