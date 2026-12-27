import { Link } from 'react-router'
import { track } from '../analytics/track'
import { useI18n } from '../i18n/useI18n'
import { useLocalizedPath } from '../i18n/useLocalizedPath'
import { buttonVariants } from '../puniui/components/ui/button'
import { Result } from '../puniui/components/ui/result'
import { useDocumentHead } from '../seo/useDocumentHead'
import { usePageSeo } from '../seo/usePageSeo'

/** Página 404: o Result da PuniUI, com a volta para a agenda e o atalho para a comunidade. */
export default function NotFound() {
  const { t } = useI18n()
  const localized = useLocalizedPath()
  const seo = usePageSeo()
  useDocumentHead({ title: t.seo.notFoundTitle, description: t.errors.notFound, ...seo.urls(''), noindex: true })
  return (
    <Result
      status="404"
      title={t.routes.notFound}
      subtitle={t.errors.notFoundHint}
      className="py-12"
      extra={
        <>
          <Link {...track('not-found.link', '/')} viewTransition to={localized('/')} className={buttonVariants()}>
            {t.errors.backHome}
          </Link>
          <Link
            {...track('not-found.link', '/community')}
            viewTransition
            to={localized('/community')}
            className={buttonVariants({ variant: 'secondary' })}
          >
            {t.nav.community}
          </Link>
        </>
      }
    />
  )
}
