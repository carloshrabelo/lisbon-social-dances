import { CalendarPlusIcon } from '@phosphor-icons/react'
import { Link, useLocation, useMatches } from 'react-router'
import { APP_NAME, APP_PARTNER, type RouteHandle } from '../app'
import { Logo } from './Logo'
import { useI18n } from '../i18n/useI18n'
import { track } from '../analytics/track'
import { isFeatureEnabled } from '../lib/featureFlags'
import { navViewTransition } from '../lib/embedded'
import { buttonVariants } from '../puniui/components/ui/button'
import { cn } from '../puniui/lib/utils'

/**
 * Nome do app, sempre, seguido do nome da página atual (handle.title), quando a rota tem um. Com a flag
 * ff:editor, o link "Criar evento" (/new) à direita, fora da própria página.
 */
export default function Header() {
  const matches = useMatches()
  const { t } = useI18n()
  const handle = matches.at(-1)?.handle as RouteHandle | undefined
  const page = handle?.title?.(t)
  const { pathname } = useLocation()
  const createLink = isFeatureEnabled('editor') && pathname !== '/new'

  return (
    <header className="sticky top-0 z-10 border-b-2 border-border bg-header pt-[env(safe-area-inset-top)] text-header-fg">
      <div className="flex h-14 items-center gap-2 px-4 md:px-6 xl:px-8">
        {/* Logo e nome do app levam para a agenda. A partir de `xl` a logo fica na sidebar (decorativa
            aqui: o nome vem logo ao lado). O nome não encolhe; se faltar espaço, o nome da página é que
            fica com reticências. */}
        <h1 className="flex min-w-0 flex-1 items-center gap-2 font-bold">
          <Link
            {...track('nav.link', '/')}
            viewTransition={navViewTransition()}
            to="/"
            className="flex shrink-0 items-center gap-2 rounded-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          >
            <Logo size={52} className="size-13 shrink-0 xl:hidden" />
            {/* Nome em cima e "with Pas de Deux" embaixo, menor e mais leve (mesma cor: o contraste
                continua AA). O espaço entre os dois entra no nome lido ("Lisbon Dance with Pas de Deux"). */}
            <span className="flex flex-col items-end text-right">
              {/* O "with Pas de Deux" passa 1ch (do texto de baixo, 16px ≈ 0,58rem) do fim do nome: o
                  recuo fica no nome (pr), sem margem negativa. A linha de 16px (leading-4) + pb-1 deixa um
                  respiro entre os dois textos, sem passar da altura do header. */}
              <span className="pr-[0.58rem] text-xl leading-5 md:text-2xl md:leading-6">{APP_NAME}</span>{' '}
              <span className="pb-1 text-base leading-4 font-medium">{APP_PARTNER}</span>
            </span>
          </Link>
          {page && (
            <>
              {/* Abaixo de `sm` não cabe: o nome da página fica só para leitor de tela (a barra inferior
                  já mostra a página ativa). */}
              <span aria-hidden="true" className="hidden text-lg opacity-60 sm:inline">
                ·
              </span>
              <span className="sr-only sm:not-sr-only sm:truncate sm:text-lg sm:font-semibold sm:opacity-80 md:text-xl">{page}</span>
            </>
          )}
        </h1>
        {createLink && (
          // Abaixo de `sm`, só o ícone (o nome fica no aria-label). Âmbar e tracejado, como o Lab no menu:
          // ainda é uma ferramenta interna (ff:editor).
          <Link
            {...track('nav.link', '/new')}
            to="/new"
            aria-label={t.nav.createEvent}
            className={cn(buttonVariants({ color: 'warning' }), 'h-10 shrink-0 border-dashed px-3 sm:px-4')}
          >
            <CalendarPlusIcon className="size-5" aria-hidden="true" />
            <span className="hidden sm:inline">{t.nav.createEvent}</span>
          </Link>
        )}
      </div>
    </header>
  )
}
