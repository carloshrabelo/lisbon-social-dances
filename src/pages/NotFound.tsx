import { CompassIcon } from '@phosphor-icons/react'
import { Link } from 'react-router'
import { useI18n } from '../i18n/useI18n'
import { siteUrl, useDocumentHead } from '../seo/useDocumentHead'
import { buttonVariants } from '../puniui/components/ui/button'

export default function NotFound() {
  const { t } = useI18n()
  useDocumentHead({ title: t.seo.notFoundTitle, description: t.errors.notFound, canonical: siteUrl(), noindex: true })
  return (
    <section className="flex flex-col items-center gap-4 py-12 text-center">
      <CompassIcon className="size-16 text-primary-ink" aria-hidden="true" />
      <h2 className="text-2xl font-bold">{t.routes.notFound}</h2>
      <p className="max-w-sm text-muted-foreground">{t.errors.notFoundHint}</p>
      <div className="flex flex-wrap justify-center gap-3">
        <Link viewTransition to="/" className={buttonVariants()}>
          {t.errors.backHome}
        </Link>
        <Link viewTransition to="/community" className={buttonVariants({ variant: 'secondary' })}>
          {t.nav.community}
        </Link>
      </div>
    </section>
  )
}
