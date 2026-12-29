import { CalendarDotsIcon, CloudSlashIcon, HeartIcon, ShieldCheckIcon } from '@phosphor-icons/react'
import type { ReactNode } from 'react'
import { Link } from 'react-router'
import InstallButton from '../components/InstallButton'
import LanguageToggle from '../components/LanguageToggle'
import ThemeToggle from '../components/ThemeToggle'
import { isAcucarPalette } from '../theme/palette'
import { buttonVariants } from '../puniui/components/ui/button'
import { Card } from '../puniui/components/ui/card'
import { formatDateTime } from '../features/events/format'
import { useI18n } from '../i18n/useI18n'
import { useLocalizedPath } from '../i18n/useLocalizedPath'
import { useOnline } from '../lib/useOnline'
import { useInstallPrompt } from '../pwa/installPrompt'
import { useDocumentHead } from '../seo/useDocumentHead'
import { usePageSeo } from '../seo/usePageSeo'
import { track } from '../analytics/track'

/** Rota "/about": o que é, de onde vêm os eventos, preferências e instalar. */
export default function Info() {
  const online = useOnline()
  const { installed } = useInstallPrompt()
  const { t, locale } = useI18n()
  const seo = usePageSeo()
  const localized = useLocalizedPath()
  useDocumentHead({ title: seo.t.seo.infoTitle, description: seo.t.seo.infoDescription, ...seo.urls('about/') })

  const sources = [
    {
      label: t.info.mainSource,
      link: <ExternalLink href="https://pasdedeux.pt/">pasdedeux.pt</ExternalLink>,
      by: <ExternalLink href="https://www.instagram.com/ateterca/">@ateterca</ExternalLink>,
    },
    { label: t.info.tangoSource, link: <ExternalLink href="https://www.tangolx.com/">tangolx.com</ExternalLink> },
    {
      label: t.info.traditionalSource,
      link: (
        <ExternalLink href="https://calendar.google.com/calendar/embed?src=europeias.agenda%40gmail.com&ctz=Europe%2FLisbon">
          europeias.agenda
        </ExternalLink>
      ),
      by: 'Luís Manuel Guerra',
    },
  ]

  return (
    <section className="mx-auto max-w-2xl space-y-4">
      {/* Offline: só aparece quando importa. */}
      {!online && (
        <p
          role="status"
          className="flex items-center gap-2 rounded-2xl border-2 border-b-4 border-genre-yellow bg-genre-yellow/15 p-4 text-sm font-semibold"
        >
          <CloudSlashIcon className="size-6 shrink-0" aria-hidden="true" />
          {t.info.offline}
        </p>
      )}

      <Card className="space-y-3">
        <h2 className="text-lg font-bold">{t.info.about}</h2>
        <p className="text-[15px]">{t.info.aboutText}</p>
        {/* Agradecimento a quem mantém a lista dos eventos (pasdedeux.pt). */}
        <p className="flex gap-3 rounded-2xl border-2 border-primary/30 bg-primary/5 p-3 text-sm">
          <HeartIcon className="mt-0.5 size-5 shrink-0 text-primary-ink" aria-hidden="true" />
          <span>
            {t.info.thanks[0]} <ExternalLink href="https://www.instagram.com/ateterca/">@ateterca</ExternalLink> {t.info.thanks[1]}
          </span>
        </p>
        <div className="flex flex-wrap gap-2">
          <Link {...track('content.guide')} to={localized('/guide/')} className={buttonVariants({ variant: 'secondary' })}>
            {t.guide.open}
          </Link>
          {!isAcucarPalette() && !installed && (
            <Link {...track('content.install')} to={localized('/install/')} className={buttonVariants({ variant: 'secondary' })}>
              {t.info.install}
            </Link>
          )}
        </div>
        <h3 className="pt-1 text-sm font-bold text-muted-foreground">{t.info.sources}</h3>
        <ul className="space-y-2">
          {sources.map(({ label, link, by }) => (
            <li key={label} className="flex gap-3">
              <CalendarDotsIcon className="mt-0.5 size-5 shrink-0 text-primary-ink" aria-hidden="true" />
              <span className="text-sm">
                <span className="block font-bold">{label}</span>
                {link}
                {by && (
                  <span className="text-muted-foreground">
                    {' '}
                    · {t.info.maintainedBy} {by}
                  </span>
                )}
              </span>
            </li>
          ))}
        </ul>
      </Card>

      {/* Rótulo em cima e botões sempre embaixo, ocupando a largura (não mudam de lugar). */}
      <Card className="space-y-4">
        {/* Com o tema externo Açúcar FM (iframe com ?external_theme=acucar), o tema é fixo: sem seletor. */}
        {!isAcucarPalette() && (
          <div className="space-y-2">
            <span className="block text-sm font-bold">{t.info.theme}</span>
            <ThemeToggle className="w-full" />
          </div>
        )}
        <div className="space-y-2">
          <span className="block text-sm font-bold">{t.info.language}</span>
          <LanguageToggle className="w-full" />
        </div>
      </Card>

      {/* Com o tema externo (site embutido no iframe da rádio), sem convite para instalar o app. */}
      {!isAcucarPalette() && <InstallButton />}

      <Card className="space-y-3">
        <h2 className="flex items-center gap-2 text-lg font-bold">
          <ShieldCheckIcon className="size-6 shrink-0 text-primary-ink" aria-hidden="true" />
          {t.info.privacy}
        </h2>
        <p className="text-sm">{t.info.privacyText}</p>
      </Card>

      <p className="text-center text-xs text-muted-foreground tabular-nums">
        {t.info.developedBy} <ExternalLink href="https://carloshrabelo.dev/">carloshrabelo.dev</ExternalLink> · {t.info.version}{' '}
        {__APP_VERSION__} · {formatDateTime(new Date(__APP_BUILD_TIME__), locale)}
      </p>
    </section>
  )
}

function ExternalLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <a
      {...track('about.link', href)}
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className="font-bold text-primary-ink underline-offset-2 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
    >
      {children}
    </a>
  )
}
