import { readText, writeText } from './storage'

// Feature flags no localStorage (chave `ff:<nome>`, valor "1"): recursos extras só para quem mantém o
// calendário, escondidos do público. Lidas uma vez ao abrir o app (initFeatureFlags, em main.tsx).
//
// - Em dev (`pnpm dev`), todas ligam sozinhas na primeira vez; desligar à mão ("0") é respeitado.
// - Em qualquer ambiente, `?editor` na URL liga e `?editor=0` desliga (fica salvo no aparelho).

const FLAGS = ['editor'] as const
export type FeatureFlag = (typeof FLAGS)[number]

const storageKey = (flag: FeatureFlag) => `ff:${flag}`

/** Aplica o padrão de dev e o que vier na URL. Chamar antes do primeiro render. */
export function initFeatureFlags(search = window.location.search, isDev = import.meta.env.DEV) {
  const params = new URLSearchParams(search)
  for (const flag of FLAGS) {
    const key = storageKey(flag)
    if (params.has(flag)) writeText(key, params.get(flag) === '0' ? '0' : '1')
    else if (isDev && readText(key) === null) writeText(key, '1')
  }
}

/** A flag está ligada neste aparelho? */
export const isFeatureEnabled = (flag: FeatureFlag) => readText(storageKey(flag)) === '1'
