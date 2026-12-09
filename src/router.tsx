import { createBrowserRouter } from 'react-router'
import type { RouteHandle } from './app'
import { eventsLoader } from './api/eventsLoader'
import AppLayout from './layouts/AppLayout'
import ErrorPage from './pages/ErrorPage'
import { LegacyRedirect } from './components/LegacyRedirect'
import { labRoutes } from './pages/lab/routes'

export const router = createBrowserRouter(
  [
    {
      path: '/',
      Component: AppLayout,
      ErrorBoundary: ErrorPage,
      children: [
        {
          // Agenda e evento aberto (/event/<slug>/) são a mesma página: a rota pai sem caminho
          // mantém a Dance montada ao abrir/fechar detalhes.
          id: 'dance',
          loader: eventsLoader,
          lazy: { Component: async () => (await import('./pages/Dance')).default },
          children: [
            { index: true, handle: { title: (t) => t.nav.agenda } satisfies RouteHandle },
            { path: 'event/:slug', handle: { title: (t) => t.nav.agenda } satisfies RouteHandle },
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
          path: 'about',
          handle: { title: (t) => t.nav.info } satisfies RouteHandle,
          lazy: { Component: async () => (await import('./pages/Info')).default },
        },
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
        {
          path: '*',
          handle: { title: (t) => t.routes.notFound } satisfies RouteHandle,
          lazy: { Component: async () => (await import('./pages/NotFound')).default },
        },
      ],
    },
  ],
  { basename: import.meta.env.BASE_URL },
)
