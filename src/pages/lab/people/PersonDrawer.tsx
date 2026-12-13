import {
  FacebookLogoIcon,
  GlobeIcon,
  InstagramLogoIcon,
  LinkSimpleIcon,
  TiktokLogoIcon,
  WhatsappLogoIcon,
  XIcon,
  YoutubeLogoIcon,
} from '@phosphor-icons/react'
import { type ReactNode, useEffect, useId, useRef } from 'react'
import { IconButton } from '../../../components/ui/Button'
import { Chip } from '../../../components/ui/Chip'
import { useModalTransition } from '../../../components/ui/useModalTransition'
import { isNamedKey, type PromoterEntry, rolesOf, SOCIAL_KINDS, type SocialKind } from '../../../domain/promoterDirectory'
import { isGenre } from '../../../domain/genres'
import { Avatar } from './personParts'
import { RoleTag } from './roles'

const SOCIAL: Record<SocialKind, { label: string; icon: ReactNode }> = {
  instagram: { label: 'Instagram', icon: <InstagramLogoIcon className="size-5" aria-hidden="true" /> },
  facebook: { label: 'Facebook', icon: <FacebookLogoIcon className="size-5" aria-hidden="true" /> },
  tiktok: { label: 'TikTok', icon: <TiktokLogoIcon className="size-5" aria-hidden="true" /> },
  youtube: { label: 'YouTube', icon: <YoutubeLogoIcon className="size-5" aria-hidden="true" /> },
  linktree: { label: 'Linktree', icon: <LinkSimpleIcon className="size-5" aria-hidden="true" /> },
  whatsapp: { label: 'WhatsApp', icon: <WhatsappLogoIcon className="size-5" aria-hidden="true" /> },
  website: { label: 'Site', icon: <GlobeIcon className="size-5" aria-hidden="true" /> },
}

/** Grafia antiga: "@perfil", ou o nome citado sem @ ("name:ornelas" → "ornelas (sem @)"). */
const aliasLabel = (alias: string) => (isNamedKey(alias) ? `${alias.slice(5)} (sem @)` : `@${alias}`)

/**
 * Detalhes de uma pessoa do diretório (src/content/promoters.json) num drawer que entra pela direita:
 * papéis, redes, grafias antigas, locais, estilos e o último evento. Esc, o X ou o fundo fecham.
 */
export function PersonDrawer({ handle, entry, onClose }: { handle: string; entry: PromoterEntry; onClose: () => void }) {
  const headingId = useId()
  const dialogRef = useRef<HTMLDialogElement>(null)
  const { visible, requestClose } = useModalTransition(dialogRef, onClose)
  const named = isNamedKey(handle)
  const socials = SOCIAL_KINDS.filter((kind) => entry.socials[kind])

  useEffect(() => {
    document.getElementById(headingId)?.focus({ preventScroll: true })
  }, [headingId])

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={headingId}
      onCancel={(event) => {
        event.preventDefault()
        requestClose()
      }}
      // Clique no próprio <dialog> (fora do painel) = clique no fundo escurecido.
      onClick={(event) => {
        if (event.target === event.currentTarget) requestClose()
      }}
      className={`fixed inset-y-0 right-0 left-auto m-0 h-dvh max-h-none w-full max-w-md bg-transparent p-0 text-fg transition-transform duration-300 ease-out backdrop:bg-black/40 backdrop:transition-opacity backdrop:duration-300 ${
        visible ? 'translate-x-0 backdrop:opacity-100' : 'translate-x-full backdrop:opacity-0'
      }`}
    >
      <div className="flex h-full flex-col overflow-y-auto border-l-2 border-border bg-surface pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)] shadow-xl">
        <header className="sticky top-0 z-10 flex items-start gap-3 border-b-2 border-border bg-surface p-4">
          <Avatar handle={handle} entry={entry} size="lg" />
          <div className="min-w-0 flex-1 space-y-1 pt-1">
            <h2 id={headingId} tabIndex={-1} className="text-xl leading-tight font-bold break-words outline-none">
              {named ? entry.name : (entry.name ?? `@${handle}`)}
            </h2>
            <p className="text-sm text-fg-muted">{named ? 'Citado só pelo nome, sem @' : entry.name ? `@${handle}` : ''}</p>
            <div className="flex flex-wrap gap-1">
              {rolesOf(entry).map((role) => (
                <RoleTag key={role} role={role} />
              ))}
            </div>
          </div>
          <IconButton label="Fechar" icon={<XIcon className="size-5" aria-hidden="true" />} onClick={requestClose} />
        </header>

        <div className="space-y-5 p-4">
          <Section title="Redes">
            {socials.length > 0 ? (
              <ul className="space-y-1">
                {socials.map((kind) => (
                  <li key={kind}>
                    <a
                      href={entry.socials[kind]}
                      target="_blank"
                      rel="noreferrer"
                      className="flex min-h-11 items-center gap-2 rounded-lg px-2 font-medium text-brand hover:bg-surface-muted"
                    >
                      {SOCIAL[kind].icon}
                      <span>{SOCIAL[kind].label}</span>
                      <span className="min-w-0 truncate text-xs font-normal text-fg-muted">
                        {entry.socials[kind]?.replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, '')}
                      </span>
                    </a>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-fg-muted">
                Nenhuma rede. Para ligar a um perfil, ponha <code className="rounded bg-surface-muted px-1">"{handle}"</code> em{' '}
                <code className="rounded bg-surface-muted px-1">aliases</code> do perfil no promoters.json.
              </p>
            )}
          </Section>

          {entry.aliases && entry.aliases.length > 0 && (
            <Section title="Também aparece como">
              <p className="text-sm">{entry.aliases.map(aliasLabel).join(', ')}</p>
            </Section>
          )}

          <Section title="Estilos">
            {entry.genres.length > 0 ? (
              <div className="flex flex-wrap gap-1">
                {entry.genres.map((genre) => (isGenre(genre) ? <Chip key={genre} genre={genre} /> : <span key={genre}>{genre}</span>))}
              </div>
            ) : (
              <p className="text-sm text-fg-muted">—</p>
            )}
          </Section>

          <Section title="Locais">
            {entry.venues.length > 0 ? (
              <ul className="list-disc space-y-0.5 pl-5 text-sm">
                {entry.venues.map((venue) => (
                  <li key={venue}>{venue}</li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-fg-muted">—</p>
            )}
          </Section>

          <Section title="Último evento">
            <p className="text-sm tabular-nums">{entry.lastSeen ? entry.lastSeen.split('-').reverse().join('/') : '—'}</p>
          </Section>
        </div>
      </div>
    </dialog>
  )
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="space-y-1.5">
      <h3 className="text-xs font-bold tracking-wide text-fg-muted uppercase">{title}</h3>
      {children}
    </section>
  )
}
