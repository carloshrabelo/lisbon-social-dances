import { createContext, type ReactNode } from 'react'
import type { Locale } from '../../i18n/locale'

/**
 * Troca o jeito de mostrar o preço no card do evento, só dentro do provider (o /lab/price-formats compara
 * formatos no card de verdade). Sem provider, o card usa os chips `auto` (ver CardPrice em PriceChips).
 * Fica fora do PriceChips.tsx para o arquivo só exportar componentes (fast refresh).
 */
export const PriceDisplayOverride = createContext<((price: string, locale: Locale) => ReactNode) | null>(null)
