import { createBrowserRouter, type RouteObject } from 'react-router'
import type { RouteHandle } from './app'
import { eventsLoader } from './api/eventsLoader'
import { upcomingLoader } from './api/upcomingEvents'
import AppLayout from './layouts/AppLayout'
import ErrorPage from './pages/ErrorPage'
import { LegacyRedirect } from './components/LegacyRedirect'
import { labRoutes } from './pages/lab/routes'
import { GENRE_PAGES } from './domain/genrePages'
import { setUrlLocale } from './i18n/locale'
import { urlLocaleOf } from './i18n/localePath'

/**
 * Páginas públicas, iguais em português (na raiz) e em inglês (sob /en/). `lang` só muda o id da rota da
 * agenda (ids são únicos no router).
 */
function pageRoutes(lang: 'pt' | 'en'): RouteObject[] {
  return [
    {
      // Agenda, página de estilo (/bachata/) e evento aberto (/event/<slug>/) são a mesma página: a rota pai
      // sem caminho mantém a Dance montada ao abrir/fechar detalhes e ao trocar de estilo.
      id: lang === 'pt' ? 'dance' : 'dance-en',
      loader: eventsLoader,
      lazy: { Component: async () => (await import('./pages/Dance')).default },
      children: [
        { index: true, handle: { title: (t) => t.nav.agenda, heading: (t) => t.nav.agendaHeading } satisfies RouteHandle },
        // O <h1> é o título do evento, nos detalhes.
        { path: 'event/:slug', handle: { title: (t) => t.nav.agenda, ownHeading: true } satisfies RouteHandle },
        // Páginas de estilo (ver src/domain/genrePages.ts): a agenda com o filtro do estilo marcado.
        // No Header, o nome do estilo como no chip do filtro.
        ...GENRE_PAGES.map(({ slug, filter }) => ({
          path: slug,
          handle: { title: () => filter, ownHeading: true } satisfies RouteHandle,
        })),
      ],
    },
    {
      // Celular e tablet: mapa do dia com os eventos num carrossel.
      path: 'map',
      loader: eventsLoader,
      handle: { title: (t) => t.nav.map } satisfies RouteHandle,
      lazy: { Component: async () => (await import('./pages/MapPage')).default },
    },
    {
      path: 'schools',
      handle: { title: (t) => t.nav.schools } satisfies RouteHandle,
      lazy: { Component: async () => (await import('./pages/Schools')).default },
    },
    {
      // Outros calendários, grupos do WhatsApp e Instagram (espelho de pasdedeux.pt/outros.html).
      path: 'community',
      handle: { title: (t) => t.nav.community } satisfies RouteHandle,
      lazy: { Component: async () => (await import('./pages/Community')).default },
    },
    {
      // Guia: onde dançar em cada dia da semana, primeira vez, estilos e locais.
      path: 'guide',
      loader: upcomingLoader,
      handle: { title: (t) => t.guide.nav, ownHeading: true } satisfies RouteHandle,
      lazy: { Component: async () => (await import('./pages/Guide')).default },
    },
    {
      // Local com eventos recorrentes (ver src/domain/venuePages.ts).
      path: 'venue/:slug',
      loader: upcomingLoader,
      handle: { title: (t) => t.venuePages.nav, ownHeading: true } satisfies RouteHandle,
      lazy: { Component: async () => (await import('./pages/VenuePage')).default },
    },
    {
      // Link para mandar a alguém: o que é instalar o app e como fazer no aparelho da pessoa.
      path: 'install',
      handle: { title: (t) => t.install.nav, ownHeading: true } satisfies RouteHandle,
      lazy: { Component: async () => (await import('./pages/Install')).default },
    },
    {
      path: 'about',
      handle: { title: (t) => t.nav.info } satisfies RouteHandle,
      lazy: { Component: async () => (await import('./pages/Info')).default },
    },
  ]
}

const notFound: RouteObject = {
  path: '*',
  handle: { title: (t) => t.routes.notFound } satisfies RouteHandle,
  lazy: { Component: async () => (await import('./pages/NotFound')).default },
}

export const router = createBrowserRouter(
  [
    {
      path: '/',
      Component: AppLayout,
      ErrorBoundary: ErrorPage,
      children: [
        ...pageRoutes('pt'),
        // Versão em inglês: o idioma da URL vale mais que o detectado (ver src/i18n/localePath.ts).
        { path: 'en', children: [...pageRoutes('en'), notFound] },
        ...labRoutes,
        // Rotas antigas, em português: redirecionam para as novas (ver LegacyRedirect).
        { path: 'evento/:slug', element: <LegacyRedirect to="/event/:slug/" /> },
        { path: 'mapa', element: <LegacyRedirect to="/map" /> },
        { path: 'comunidade', element: <LegacyRedirect to="/community" /> },
        { path: 'info', element: <LegacyRedirect to="/about" /> },
        { path: 'escolas', element: <LegacyRedirect to="/schools" /> },
        // /test e /teste (nomes antigos do laboratório) → /lab, mantendo a página: test/genre-colors → lab/genre-colors.
        { path: 'test/*', element: <LegacyRedirect to="/lab/*" /> },
        { path: 'teste/*', element: <LegacyRedirect to="/lab/*" /> },
        notFound,
      ],
    },
  ],
  { basename: import.meta.env.BASE_URL },
)

// Idioma imposto pela URL (/en/*, páginas de estilo): atualizado junto com a navegação, antes de a nova página
// renderizar. O da primeira página vem do location.pathname, quando o store é criado (src/i18n/locale.ts).
router.subscribe(({ location }) => setUrlLocale(urlLocaleOf(location.pathname)))
