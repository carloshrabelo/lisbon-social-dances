import { useOutletContext } from 'react-router'
import type { CalendarSource } from '../../../domain/calendarSources'

// Calendários revisados: escolhidos uma vez na revisão (ReviewLayout, presos embaixo da tela) e aplicados a todas as
// abas (Texto, Sem preço, Sem local), que leem a escolha pelo contexto do <Outlet />.

/** Ao abrir: só o principal; cada responsável marca o seu. */
export const DEFAULT_REVIEW_SOURCES: readonly CalendarSource[] = ['pasdedeux']

export type ReviewContext = { sources: readonly CalendarSource[] }

/** Calendários marcados na revisão. */
export const useReviewSources = () => useOutletContext<ReviewContext>().sources
