import { useSearchParams } from 'react-router'

/**
 * Drawers do Lab na URL: o item aberto em `?<key>=` e o evento aberto por cima em `?e=`. Abrir empurra no
 * histórico; fechar volta (o "voltar" do navegador faz o mesmo) ou, vindo de um link direto, tira o parâmetro.
 */
export function useDrawerParams(key: string) {
  const [params, setParams] = useSearchParams()
  const set = (name: string, value: string) =>
    setParams((current) => {
      const next = new URLSearchParams(current)
      next.set(name, value)
      return next
    })
  const remove = (...names: string[]) => {
    if (window.history.state?.idx > 0) window.history.back()
    else
      setParams(
        (current) => {
          const next = new URLSearchParams(current)
          for (const name of names) next.delete(name)
          return next
        },
        { replace: true },
      )
  }
  return {
    opened: params.get(key) ?? undefined,
    open: (value: string) => set(key, value),
    close: () => remove(key, 'e'),
    openedEvent: params.get('e') ?? undefined,
    openEvent: (id: string) => set('e', id),
    closeEvent: () => remove('e'),
  }
}
