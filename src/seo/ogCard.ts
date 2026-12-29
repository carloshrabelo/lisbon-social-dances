import { genreColorClasses, OTHER_COLOR_CLASSES } from '../components/ui/genreColors'
import type { DanceEvent } from '../domain/event'
import { GENRE_GROUPS, visibleGenres } from '../domain/genres'
import { canonicalSlugOf } from '../domain/series'
import { formatDayHeading, formatTimeRange } from '../features/events/format'
import { LOCALE_OF, type PageLang } from '../i18n/localePath'
import { MESSAGES } from '../i18n/messages'
import { lisbonDate } from '../lib/dates'

/** O que vai na imagem de compartilhamento (Open Graph) de um evento; quem desenha é scripts/og-images.ts. */
export type OgCard = {
  /** Arquivo dentro do site: og/pt/<slug>.jpg, ou og/<série>.jpg no link fixo. */
  path: string
  title: string
  /** Dia e hora. Sem eles no link fixo de uma série. */
  when?: string
  /** "Cancelado" ou "Adiado". */
  status?: string
  venue?: string
  chips: { label: string; className: string }[]
  /** Texto alternativo da imagem. */
  alt: string
}

/**
 * Imagem de um evento. As edições futuras de uma série dividem a do link fixo, sem data nem status: o WhatsApp e o
 * Facebook guardam a prévia por dias, e ela mostraria a edição anterior. Preço e aula ficam de fora: são inferidos.
 */
export function ogCard(event: DanceEvent, lang: PageLang): OgCard {
  const locale = LOCALE_OF[lang]
  const t = MESSAGES[locale]
  const slug = canonicalSlugOf(event)
  const fixed = slug === event.series
  const time = formatTimeRange(event, locale)
  // Vários dias: o intervalo já traz as datas ("14/01 – 17/01").
  const when = fixed ? undefined : time.includes('/') ? time : `${formatDayHeading(lisbonDate(event.start), locale)} · ${time}`
  const status = fixed
    ? undefined
    : event.status === 'cancelled'
      ? t.event.cancelled
      : event.status === 'postponed'
        ? t.event.postponed
        : undefined
  const genres = visibleGenres(event.genres)
  // O conjunto (Latinas) só quando nenhum estilo dele está marcado: "Salsa" já diz isso.
  const covered = new Set<string>(
    GENRE_GROUPS.filter(({ genres: members }) => members.some((genre) => genres.includes(genre))).map(({ umbrella }) => umbrella),
  )
  const chips = genres
    .filter((genre) => !covered.has(genre))
    .map((genre) => ({ label: genre as string, className: genreColorClasses(genre) }))
  if (chips.length === 0 && event.rawTag) chips.push({ label: event.rawTag, className: OTHER_COLOR_CLASSES })
  return {
    path: fixed ? `og/${slug}.jpg` : `og/${lang}/${slug}.jpg`,
    title: event.title,
    when,
    status,
    venue: event.venue?.name,
    chips,
    alt: [event.title, status, when, event.venue?.name].filter(Boolean).join(' · '),
  }
}
