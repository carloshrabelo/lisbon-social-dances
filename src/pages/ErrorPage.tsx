import { isRouteErrorResponse, useRouteError } from 'react-router'
import { track } from '../analytics/track'
import { useI18n } from '../i18n/useI18n'
import { Button } from '../puniui/components/ui/button'
import { Result } from '../puniui/components/ui/result'

/** Erro de rota (fora do layout): o Result da PuniUI com o código (404 ou 500) e o botão de recarregar. */
export default function ErrorPage() {
  const { t } = useI18n()
  const error = useRouteError()
  const message = isRouteErrorResponse(error)
    ? `${error.status} ${error.statusText}`
    : error instanceof Error
      ? error.message
      : t.errors.unknown
  const status = isRouteErrorResponse(error) && error.status === 404 ? '404' : '500'

  return (
    <main className="flex min-h-dvh flex-col items-center justify-center p-6">
      <Result
        status={status}
        titleAs="h1"
        title={t.errors.title}
        subtitle={message}
        extra={
          <Button {...track('errors.reload')} onClick={() => window.location.reload()}>
            {t.errors.reload}
          </Button>
        }
      />
    </main>
  )
}
