import {
  FacebookLogoIcon,
  GlobeIcon,
  InstagramLogoIcon,
  LinkSimpleIcon,
  TiktokLogoIcon,
  WhatsappLogoIcon,
  YoutubeLogoIcon,
} from '@phosphor-icons/react'
import type { ReactNode } from 'react'
import type { SocialKind } from '../../../domain/promoterDirectory'

/** Nome e ícone de cada rede (drawer, card e o filtro de redes). */
export const SOCIAL: Record<SocialKind, { label: string; icon: ReactNode }> = {
  instagram: { label: 'Instagram', icon: <InstagramLogoIcon className="size-5" aria-hidden="true" /> },
  facebook: { label: 'Facebook', icon: <FacebookLogoIcon className="size-5" aria-hidden="true" /> },
  tiktok: { label: 'TikTok', icon: <TiktokLogoIcon className="size-5" aria-hidden="true" /> },
  youtube: { label: 'YouTube', icon: <YoutubeLogoIcon className="size-5" aria-hidden="true" /> },
  linktree: { label: 'Linktree', icon: <LinkSimpleIcon className="size-5" aria-hidden="true" /> },
  whatsapp: { label: 'WhatsApp', icon: <WhatsappLogoIcon className="size-5" aria-hidden="true" /> },
  website: { label: 'Site', icon: <GlobeIcon className="size-5" aria-hidden="true" /> },
}
