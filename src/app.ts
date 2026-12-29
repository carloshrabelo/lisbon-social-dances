import type { Messages } from './i18n/messages'

/**
 * Nome do app e a parceria com o Pas de Deux (de onde vêm os eventos), exibida menor ao lado. Mudar
 * também em index.html, no manifest do PWA (vite.config.ts) e nos títulos (src/i18n, src/seo/prerender.ts).
 */
export const APP_NAME = 'Lisbon Dance'
export const APP_PARTNER = 'with Pas de Deux'
export const APP_FULL_NAME = `${APP_NAME} ${APP_PARTNER}`

/** Metadados por rota, lidos pelo Header via useMatches(). */
export type RouteHandle = {
  /** Título no idioma ativo; sem título, o Header mostra APP_NAME. */
  title?: (t: Messages) => string
  /**
   * Página dentro de uma área (ex.: uma ferramenta do Lab): o Header troca o nome do app por "<área> · <título>",
   * com um botão de voltar para a área antes.
   */
  back?: { to: string; section: string; label: (t: Messages) => string }
  /** O <h1> da página, no lugar do título ao lado do nome do app (a agenda: "Agenda de dança social em Lisboa"). */
  heading?: (t: Messages) => string
  /** A página tem o próprio <h1> (páginas de estilo, evento aberto): o nome do app no Header deixa de ser o título da página. */
  ownHeading?: boolean
  /** Abas da página (rotas filhas): uma segunda linha do Header, presa com ele no topo. */
  tabs?: readonly { to: string; label: string }[]
}
