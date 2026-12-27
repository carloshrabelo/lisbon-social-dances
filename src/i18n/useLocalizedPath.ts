import { useCallback } from 'react'
import { localizedPath, pageLangOf } from './localePath'
import { useI18n } from './useI18n'

/**
 * Caminho na versão do idioma ativo ("/map" → "/en/map" em inglês): links internos não tiram a pessoa do
 * idioma em que está. Caminhos do Lab ficam como estão (só existem em português).
 */
export function useLocalizedPath(): (path: string) => string {
  const { locale } = useI18n()
  return useCallback((path: string) => localizedPath(path, pageLangOf(locale)), [locale])
}
