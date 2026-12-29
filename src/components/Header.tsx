import { CalendarPlusIcon, CaretLeftIcon } from '@phosphor-icons/react'
import { Link, useLocation, useMatches, useNavigate } from 'react-router'
import { APP_NAME, APP_PARTNER, type RouteHandle } from '../app'
import { Logo } from './Logo'
import { byLabel } from '../lib/trackLabels'
import { TrackArea } from './TrackArea'
import { useI18n } from '../i18n/useI18n'
import { useLocalizedPath } from '../i18n/useLocalizedPath'
import { track } from '../analytics/track'
import { isFeatureEnabled } from '../lib/featureFlags'
import { navViewTransition } from '../lib/embedded'
import { AppBar } from '../puniui/components/ui/app-bar'
import { buttonVariants, iconButtonVariants } from '../puniui/components/ui/button'
import { Tabs } from '../puniui/components/ui/tabs'
import { cn } from '../puniui/lib/utils'

/**
 * Nome do app seguido do nome da página atual (handle.title), quando a rota tem um. Numa página dentro de uma área
 * (handle.back, ex.: as ferramentas do Lab), o voltar para a área e "<área> · <página>" no lugar do nome do app; com
 * abas (handle.tabs), elas ficam numa segunda linha, presa no topo junto com a barra. Com a flag ff:editor, o link
 * "Criar evento" (/new) à direita, fora da própria página.
 */
export default function Header() {
  const matches = useMatches()
  const { t } = useI18n()
  const handle = matches.at(-1)?.handle as RouteHandle | undefined
  const page = handle?.title?.(t)
  const { pathname } = useLocation()
  const createLink = isFeatureEnabled('editor') && pathname !== '/new'
  const navigate = useNavigate()
  const localized = useLocalizedPath()

  const back = handle?.back
  // Página com o próprio <h1> (páginas de estilo): o nome do app vira um bloco comum.
  const heading = handle?.heading?.(t)
  const Title = handle?.ownHeading || heading ? 'div' : 'h1'
  const PageName = heading ? 'h1' : 'span'
  const tabs = handle?.tabs

  const bar = (
    <AppBar sticky={!tabs} className={cn('bg-header text-header-fg', tabs && 'border-b-0')}>
      {back ? (
        <>
          <Link
            {...track('nav.link', back.to)}
            viewTransition={navViewTransition()}
            to={back.to}
            aria-label={back.label(t)}
            title={back.label(t)}
            className={cn(iconButtonVariants({ edge: 'start' }), 'text-header-fg')}
          >
            <CaretLeftIcon className="size-6" weight="bold" aria-hidden="true" />
          </Link>
          {/* "Lab · Revisão": a área não encolhe; se faltar espaço, o nome da página fica com reticências. */}
          <h1 className="flex min-w-0 flex-1 items-center gap-2 text-xl font-bold md:text-2xl">
            <span className="shrink-0">{back.section}</span>
            {page && (
              <>
                <span aria-hidden="true" className="opacity-60">
                  ·
                </span>
                <span className="truncate font-semibold opacity-80">{page}</span>
              </>
            )}
          </h1>
        </>
      ) : (
        <>
          {/* Logo e nome do app levam para a agenda. A partir de `xl` a logo fica na sidebar (decorativa
            aqui: o nome vem logo ao lado). O nome não encolhe; se faltar espaço, o nome da página é que
            fica com reticências. */}
          <Title className="flex min-w-0 flex-1 items-center gap-2 font-display font-bold">
            <Link
              {...track('nav.link', '/')}
              viewTransition={navViewTransition()}
              to={localized('/')}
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
                <PageName className="sr-only sm:not-sr-only sm:truncate sm:text-lg sm:font-semibold sm:opacity-80 md:text-xl">
                  {heading ?? page}
                </PageName>
              </>
            )}
          </Title>
        </>
      )}
      {createLink && (
        // Abaixo de `sm`, só o ícone (o nome fica no aria-label). Âmbar e tracejado, como o Lab no menu:
        // ainda é uma ferramenta interna (ff:editor).
        <Link
          {...track('nav.link', '/new')}
          to="/new"
          aria-label={t.nav.createEvent}
          className={cn(buttonVariants({ color: 'warning' }), 'shrink-0 border-dashed sm:px-4')}
        >
          <CalendarPlusIcon className="size-5" aria-hidden="true" />
          <span className="hidden sm:inline">{t.nav.createEvent}</span>
        </Link>
      )}
    </AppBar>
  )
  if (!tabs) return bar
  return (
    <div className="sticky top-0 z-10">
      {bar}
      <TrackArea id="lab.tab" selector='[role="tab"]' value={byLabel(tabs.map(({ to, label }) => ({ value: to, label })))}>
        <Tabs
          label={t.nav.tabs}
          tabs={tabs.map(({ to, label }) => ({ value: to, label }))}
          value={tabs.find(({ to }) => to === pathname.replace(/\/$/, ''))?.to ?? tabs[0].to}
          onChange={(to) => void navigate(to)}
          activation="manual"
          className="bg-header px-2 md:px-4 xl:px-6"
        />
      </TrackArea>
    </div>
  )
}
