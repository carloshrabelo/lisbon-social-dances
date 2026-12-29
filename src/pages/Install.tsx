import {
  AndroidLogoIcon,
  AppleLogoIcon,
  CheckCircleIcon,
  DesktopIcon,
  DeviceMobileIcon,
  DownloadSimpleIcon,
  type Icon,
} from '@phosphor-icons/react'
import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { track } from '../analytics/track'
import phoneEn from '../assets/install/phone-en.webp'
import phonePt from '../assets/install/phone-pt.webp'
import { useI18n } from '../i18n/useI18n'
import { useLocalizedPath } from '../i18n/useLocalizedPath'
import { Button, buttonVariants } from '../puniui/components/ui/button'
import { Card } from '../puniui/components/ui/card'
import { cn } from '../puniui/lib/utils'
import { promptInstall, useInstallMode } from '../pwa/installPrompt'
import { useDocumentHead } from '../seo/useDocumentHead'
import { usePageSeo } from '../seo/usePageSeo'

/**
 * Rota "/install", para mandar a alguém: o que a pessoa ganha ao instalar e como fazer no aparelho dela. A imagem é o
 * app de verdade (scripts/install-image.ts).
 */
export default function Install() {
  const { t, locale } = useI18n()
  const seo = usePageSeo()
  const localized = useLocalizedPath()
  useDocumentHead({ title: seo.t.seo.installTitle, description: seo.t.install.intro, ...seo.urls('install/') })

  return (
    <section className="mx-auto grid max-w-4xl items-center gap-6 md:grid-cols-2">
      <div className="space-y-4">
        <h1 className="font-display text-2xl leading-tight font-bold md:text-3xl">{t.install.heading}</h1>
        <p className="text-[15px]">{t.install.intro}</p>
        <HowTo />
        <ul className="space-y-2">
          {t.install.perks.map((perk) => (
            <li key={perk} className="flex gap-2 text-sm">
              <CheckCircleIcon className="size-5 shrink-0 text-primary-ink" aria-hidden="true" />
              {perk}
            </li>
          ))}
        </ul>
        <Link {...track('nav.link', '/')} to={localized('/')} className={buttonVariants({ variant: 'secondary' })}>
          {t.install.open}
        </Link>
      </div>
      <img
        src={locale === 'pt-BR' ? phonePt : phoneEn}
        alt={t.install.imageAlt}
        width={900}
        height={980}
        className="mx-auto h-auto w-full max-w-md"
      />
    </section>
  )
}

/**
 * Como instalar neste aparelho. Com o convite do navegador, o botão, que instala direto; sem ele (iPhone, ou Android que
 * ainda não o liberou), nenhum site consegue instalar sozinho: em vez do botão, o passo a passo do aparelho.
 */
function HowTo() {
  const { t } = useI18n()
  const mode = useInstallMode()

  if (mode === 'prompt')
    return (
      <div className="space-y-2">
        <Button
          {...track('pwa.install')}
          className="w-full"
          onClick={() => void promptInstall()}
          startIcon={<DownloadSimpleIcon className="size-5" aria-hidden="true" />}
        >
          {t.info.installButton}
        </Button>
        <p className="text-sm text-muted-foreground">{t.install.confirm}</p>
      </div>
    )
  if (mode === 'ios')
    return (
      <Guide title={t.install.iosTitle} icon={AppleLogoIcon}>
        <Steps steps={t.install.ios} />
        <p className="text-sm text-muted-foreground">{t.install.iosNote}</p>
      </Guide>
    )
  if (mode === 'menu')
    return (
      <Guide title={t.install.androidTitle} icon={AndroidLogoIcon}>
        <Steps steps={t.install.android} />
      </Guide>
    )
  if (mode === 'installed')
    return (
      <Guide title={t.info.installed} icon={CheckCircleIcon}>
        <p className="text-sm">{t.install.installed}</p>
      </Guide>
    )
  if (mode === 'in-app')
    return (
      <Guide title={t.install.how} icon={DeviceMobileIcon}>
        <p className="text-sm">{t.pwa.installInApp}</p>
      </Guide>
    )
  // Computador. Escondido em tela estreita: o retrato do build (scripts/snapshot.ts) sai neste modo e apareceria no
  // celular até o app montar.
  return (
    <Guide title={t.install.desktopTitle} icon={DesktopIcon} className="hidden md:block">
      <ul className="list-disc space-y-1 pl-5 text-sm">
        {t.install.desktop.map(([browser, how]) => (
          <li key={browser}>
            <strong>{browser}:</strong> {how}
          </li>
        ))}
      </ul>
      <p className="text-sm text-muted-foreground">{t.install.desktopNote}</p>
      <p className="text-sm">
        {t.install.onPhone} <strong>lisbondance.com/install</strong>
      </p>
    </Guide>
  )
}

function Guide({ title, icon: Icon, className, children }: { title: string; icon: Icon; className?: string; children: ReactNode }) {
  return (
    <Card as="section" className={cn('space-y-3', className)}>
      <h2 className="flex items-center gap-2 text-lg font-bold">
        <Icon className="size-6 shrink-0" weight="fill" aria-hidden="true" />
        {title}
      </h2>
      {children}
    </Card>
  )
}

function Steps({ steps }: { steps: readonly string[] }) {
  return (
    <ol className="list-decimal space-y-1 pl-5 text-sm marker:font-bold">
      {steps.map((step) => (
        <li key={step}>{step}</li>
      ))}
    </ol>
  )
}
