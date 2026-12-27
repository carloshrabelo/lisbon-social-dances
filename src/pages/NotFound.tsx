import { Link } from 'react-router'
import { useI18n } from '../i18n/useI18n'
import { buttonVariants } from '../puniui/components/ui/button'
import { Result } from '../puniui/components/ui/result'
import { siteUrl, useDocumentHead } from '../seo/useDocumentHead'

/** Página 404: o Result da PuniUI, com a volta para a agenda e o atalho para a comunidade. */
export default function NotFound() {
  const { t } = useI18n()
  useDocumentHead({ title: t.seo.notFoundTitle, description: t.errors.notFound, canonical: siteUrl(), noindex: true })
  return (
    <Result
      status="404"
      title={t.routes.notFound}
      subtitle={t.errors.notFoundHint}
      className="py-12"
      extra={
        <>
          <Link viewTransition to="/" className={buttonVariants()}>
            {t.errors.backHome}
          </Link>
          <Link viewTransition to="/community" className={buttonVariants({ variant: 'secondary' })}>
            {t.nav.community}
          </Link>
        </>
      }
    />
  )
}
