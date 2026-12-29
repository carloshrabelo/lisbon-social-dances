import type { DanceEvent } from '../domain/event'
import { canonicalSlugOf } from '../domain/series'
import type { PageLang } from '../i18n/localePath'

/**
 * Caminho da imagem de compartilhamento de um evento por vir, desenhada no build (scripts/og-images.ts): uma por idioma,
 * og/pt/<slug>.jpg, ou uma só para a série inteira, og/<série>.jpg (sem data, ver ogCard.ts).
 */
export function ogImagePath(event: DanceEvent, lang: PageLang): string {
  const slug = canonicalSlugOf(event)
  return slug === event.series ? `og/${slug}.jpg` : `og/${lang}/${slug}.jpg`
}
