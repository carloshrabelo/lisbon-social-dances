import { useState } from 'react'
import { genreColorClasses } from '../../../components/ui/genreColors'
import { isGenre } from '../../../domain/genres'
import type { PromoterEntry } from '../../../domain/promoterDirectory'

/** "promoters/x.webp" (em public/) ou URL completa. */
const photoUrl = (photo: string) => (/^https?:\/\//.test(photo) ? photo : `${import.meta.env.BASE_URL}${photo}`)

/** Duas letras do nome, ou do @ ("dale.eventss" → "DE"). */
function initials(handle: string, name?: string): string {
  const words = (name ?? handle).split(/[\s._-]+/).filter((word) => /\p{L}/u.test(word))
  return (
    words
      .slice(0, 2)
      .map((word) => word.match(/\p{L}/u)?.[0] ?? '')
      .join('') || handle.slice(0, 2)
  ).toUpperCase()
}

const SIZE = { md: 'size-14 text-base', lg: 'size-20 text-2xl' }

/** Foto do perfil; sem foto (ou se não carregar), as iniciais na cor do estilo principal. */
export function Avatar({ handle, entry, size = 'md' }: { handle: string; entry: PromoterEntry; size?: keyof typeof SIZE }) {
  const [failed, setFailed] = useState(false)
  const genre = entry.genres.find(isGenre)
  if (entry.photo && !failed) {
    return (
      <img
        src={photoUrl(entry.photo)}
        alt=""
        loading="lazy"
        onError={() => setFailed(true)}
        className={`${SIZE[size]} shrink-0 rounded-full border border-border object-cover`}
      />
    )
  }
  return (
    <span
      aria-hidden="true"
      className={`inline-flex ${SIZE[size]} shrink-0 items-center justify-center rounded-full font-semibold ${
        genre ? genreColorClasses(genre) : 'bg-surface-muted text-fg-muted'
      }`}
    >
      {initials(handle, entry.name)}
    </span>
  )
}
