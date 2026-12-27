import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { useShallow } from 'zustand/react/shallow'
import { legacyStorage } from '../lib/persistStorage'
import { appPathname, urlLocaleOf } from './localePath'

/** Idiomas suportados. Qualquer "pt-*" usa pt-BR; o resto (e a reserva), en-US. */
const LOCALES = ['pt-BR', 'en-US'] as const
export type Locale = (typeof LOCALES)[number]

/** "auto" segue o idioma do navegador; os outros fixam um idioma. */
export type LocaleMode = 'auto' | Locale

const FALLBACK_LOCALE: Locale = 'en-US'

/**
 * Primeiro idioma suportado na ordem de preferência do usuário (`navigator.languages`).
 * Ex.: ["fr-FR", "pt-PT"] → pt-BR; ["de-DE"] → en-US.
 */
export function detectLocale(languages: readonly string[]): Locale {
  for (const language of languages) {
    const lower = language.toLowerCase()
    if (lower.startsWith('pt')) return 'pt-BR'
    if (lower.startsWith('en')) return 'en-US'
  }
  return FALLBACK_LOCALE
}

const STORAGE_KEY = 'locale'

const IN_BROWSER = typeof window !== 'undefined' && typeof document !== 'undefined'

const browserLanguages = (): readonly string[] =>
  typeof navigator === 'undefined' ? [] : navigator.languages?.length ? navigator.languages : [navigator.language]

/**
 * `mode`: o idioma escolhido (salvo). `urlLocale`: o imposto pela URL (/en/*, páginas de estilo), que vale
 * mais que o escolhido. `locale`: o ativo.
 */
type LocaleState = { mode: LocaleMode; urlLocale: Locale | null; locale: Locale }

/** Idioma do modo escolhido, sem contar a URL. */
export const modeLocale = (mode: LocaleMode): Locale => (mode === 'auto' ? detectLocale(browserLanguages()) : mode)

function resolve(mode: LocaleMode, urlLocale: Locale | null): LocaleState {
  return { mode, urlLocale, locale: urlLocale ?? modeLocale(mode) }
}

const initialUrlLocale = IN_BROWSER ? urlLocaleOf(appPathname(window.location.pathname, import.meta.env.BASE_URL)) : null

/**
 * Idioma escolhido e idioma ativo. Só o modo é salvo, no formato antigo: `locale` guarda "pt-BR" ou
 * "en-US" em texto puro, e "Automático" apaga a chave.
 */
const useLocaleStore = create<LocaleState>()(
  persist(() => resolve('auto', initialUrlLocale), {
    name: STORAGE_KEY,
    partialize: ({ mode }) => ({ mode }),
    storage: legacyStorage<{ mode: LocaleMode }>({
      parse: (text) => (text === 'pt-BR' || text === 'en-US' ? { mode: text } : undefined),
      serialize: ({ mode }) => (mode === 'auto' ? null : mode),
    }),
    // O idioma ativo é derivado do modo salvo.
    merge: (persisted, current) => ({
      ...current,
      ...resolve((persisted as Partial<LocaleState> | undefined)?.mode ?? current.mode, current.urlLocale),
    }),
  }),
)

const applyLang = (locale: Locale) => {
  if (IN_BROWSER) document.documentElement.lang = locale
}
applyLang(useLocaleStore.getState().locale)
useLocaleStore.subscribe((state, previous) => {
  if (state.locale !== previous.locale) applyLang(state.locale)
})

// Mudou o idioma do sistema/navegador com o app aberto.
if (IN_BROWSER) {
  window.addEventListener('languagechange', () => {
    const { mode, urlLocale } = useLocaleStore.getState()
    if (mode === 'auto') useLocaleStore.setState(resolve('auto', urlLocale))
  })
}

export function setLocaleMode(mode: LocaleMode) {
  useLocaleStore.setState(resolve(mode, useLocaleStore.getState().urlLocale))
}

/** Idioma imposto pela URL da rota atual (chamado pelo router a cada navegação). */
export function setUrlLocale(urlLocale: Locale | null) {
  if (useLocaleStore.getState().urlLocale !== urlLocale) useLocaleStore.setState(resolve(useLocaleStore.getState().mode, urlLocale))
}

/** Idioma ativo numa página (fora do React: loaders, antes de a navegação terminar): o da URL ou o escolhido. */
export const localeForPath = (pathname: string): Locale => urlLocaleOf(pathname) ?? modeLocale(useLocaleStore.getState().mode)

export function useLocaleState(): LocaleState {
  return useLocaleStore(useShallow(({ mode, urlLocale, locale }) => ({ mode, urlLocale, locale })))
}
