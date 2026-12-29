import { useCallback, useContext } from 'react'
import { UNSAFE_DataRouterContext, useLocation } from 'react-router'

/**
 * Onde o app está agora, lido na hora da chamada. O `useLocation` é o da última renderização: num aparelho lento, a URL
 * muda antes de a tela acompanhar, e um segundo toque rápido no filtro partia do valor antigo e desfazia o primeiro.
 * (O `flushSync` do navigate não resolve: o roteador o ignora ao concluir rotas com loader.)
 */
export function useLiveLocation(): () => { pathname: string; search: string } {
  const router = useContext(UNSAFE_DataRouterContext)?.router
  const rendered = useLocation()
  return useCallback(() => router?.state.location ?? rendered, [router, rendered])
}
