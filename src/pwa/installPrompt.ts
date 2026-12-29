import { useState } from 'react'
import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { legacyStorage } from '../lib/persistStorage'

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>
}

type InstallState = {
  /** Convite de instalação guardado (Chrome/Edge/Samsung, Android e desktop); null quando o navegador não ofereceu. */
  prompt: BeforeInstallPromptEvent | null
  installed: boolean
  /** Quando o aviso de instalação foi dispensado (ms); 0 = nunca. Salvo no aparelho. */
  dismissedAt: number
  /** Chegou pelo link de instalação (?install): o aviso aparece na hora, mesmo se já dispensado. Só em memória. */
  requested: boolean
}

/** Depois de dispensado, o aviso só volta depois deste tempo. */
const DISMISS_FOR_MS = 30 * 24 * 60 * 60_000

const isStandalone = () =>
  window.matchMedia('(display-mode: standalone)').matches || (navigator as Navigator & { standalone?: boolean }).standalone === true

/** iPhone/iPad no Safari: não há `beforeinstallprompt`; instala-se por Compartilhar → Tela de Início. */
export const isIOS = () =>
  /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)

const isAndroid = () => /android/i.test(navigator.userAgent)

/**
 * Navegador interno de outro app (Instagram, Facebook, etc.), que não instala PWA: WebView do Android ("; wv)")
 * ou do iOS (sem "Safari/" no user agent; Safari, Chrome e Firefox do iOS têm).
 */
const isInAppBrowser = () =>
  /instagram|fban|fbav|fb_iab|; wv\)/i.test(navigator.userAgent) || (isIOS() && !/safari\//i.test(navigator.userAgent))

/**
 * Link de instalação, para mandar a alguém: qualquer página com ?install. O parâmetro sai da URL antes de o
 * router subir, para links copiados não o levarem; no navegador interno ele fica, porque "Abrir no navegador"
 * usa a URL atual.
 */
function readInstallRequest() {
  const url = new URL(window.location.href)
  if (!url.searchParams.has('install')) return false
  if (!isInAppBrowser()) {
    url.searchParams.delete('install')
    window.history.replaceState(window.history.state, '', url)
  }
  return true
}

/**
 * O navegador dispara `beforeinstallprompt` uma vez, logo ao abrir o app. A página Info carrega
 * depois (rota lazy) e perderia o evento; por isso ele é capturado aqui, assim que o app inicia
 * (importado em main.tsx), e guardado até alguém usar. Só `dismissedAt` é salvo, em texto puro.
 */
const useInstallStore = create<InstallState>()(
  persist((): InstallState => ({ prompt: null, installed: isStandalone(), dismissedAt: 0, requested: readInstallRequest() }), {
    name: 'install-prompt-dismissed',
    partialize: ({ dismissedAt }) => ({ dismissedAt }),
    storage: legacyStorage<{ dismissedAt: number }>({
      parse: (text) => {
        const value = Number(text)
        return text && Number.isFinite(value) ? { dismissedAt: value } : undefined
      },
      serialize: ({ dismissedAt }) => (dismissedAt ? String(dismissedAt) : null),
    }),
  }),
)

/**
 * App instalado: pede ao navegador para não apagar os dados do aparelho (eventos salvos, preferências
 * e o cache do PWA) quando faltar espaço ou o app ficar sem uso (no iOS, depois de 7 dias). O navegador
 * decide sozinho, sem pergunta à pessoa; no navegador comum não se pede.
 */
function requestPersistentStorage() {
  void navigator.storage?.persist?.().catch(() => false)
}
if (isStandalone()) requestPersistentStorage()

window.addEventListener('beforeinstallprompt', (event) => {
  event.preventDefault() // sem o mini-infobar automático; o app mostra o próprio aviso (InstallBanner) e o botão em Info
  useInstallStore.setState({ prompt: event as BeforeInstallPromptEvent })
})

window.addEventListener('appinstalled', () => {
  useInstallStore.setState({ prompt: null, installed: true })
  requestPersistentStorage()
})

// Abriu como app instalado (ex.: o usuário instalou pelo menu do navegador e abriu pela tela inicial).
window.matchMedia('(display-mode: standalone)').addEventListener('change', (media) => {
  if (!media.matches) return
  useInstallStore.setState({ prompt: null, installed: true })
  requestPersistentStorage()
})

/** Abre o convite de instalação; o convite só pode ser usado uma vez. */
export async function promptInstall() {
  const { prompt } = useInstallStore.getState()
  if (!prompt) return
  await prompt.prompt()
  const { outcome } = await prompt.userChoice
  useInstallStore.setState((state) => ({
    prompt: null,
    requested: false,
    installed: outcome === 'accepted' || state.installed,
    // Recusou no diálogo do navegador: conta como dispensado.
    dismissedAt: outcome === 'dismissed' ? Date.now() : state.dismissedAt,
  }))
}

/** "Agora não" no aviso: some por DISMISS_FOR_MS (o card em Info continua). */
export function dismissInstallBanner() {
  useInstallStore.setState({ dismissedAt: Date.now(), requested: false })
}

export function useInstallPrompt() {
  const prompt = useInstallStore((state) => state.prompt)
  const installed = useInstallStore((state) => state.installed)
  return { prompt, installed }
}

/**
 * Como instalar neste aparelho, para a página /install: com o convite do navegador ('prompt'), pelo Compartilhar do
 * iPhone ('ios'), pelo menu do navegador no Android ('menu'), só em outro navegador ('in-app'), já instalado, ou 'other'
 * (computador sem convite). Ao contrário do aviso, não depende de ter sido dispensado.
 */
export function useInstallMode(): 'installed' | 'prompt' | 'in-app' | 'ios' | 'menu' | 'other' {
  const { prompt, installed } = useInstallPrompt()
  if (installed) return 'installed'
  if (prompt) return 'prompt'
  if (isInAppBrowser()) return 'in-app'
  if (isIOS()) return 'ios'
  return isAndroid() ? 'menu' : 'other'
}

/** A pessoa chegou pelo link de instalação (?install) e ainda não respondeu ao aviso. */
export const useInstallRequested = () => useInstallStore((state) => state.requested)

/**
 * Como oferecer a instalação no aviso: com o convite do navegador ('prompt'), com instruções no
 * iOS ('ios'), ou nada (já instalado, dispensado há pouco, ou navegador sem instalação, como
 * Firefox desktop). Só pelo link de instalação (?install): abrir em outro navegador ('in-app') e o
 * menu do navegador no Android ('menu'), enquanto o convite não chega (na primeira visita, o Chrome
 * só o libera depois de um toque e uns 30 s na página).
 */
export function useInstallBanner(): 'prompt' | 'ios' | 'in-app' | 'menu' | null {
  const prompt = useInstallStore((state) => state.prompt)
  const installed = useInstallStore((state) => state.installed)
  const dismissedAt = useInstallStore((state) => state.dismissedAt)
  const requested = useInstallRequested()
  const [openedAt] = useState(Date.now)
  if (installed || (!requested && openedAt - dismissedAt < DISMISS_FOR_MS)) return null
  if (prompt) return 'prompt'
  if (requested && isInAppBrowser()) return 'in-app'
  if (isIOS()) return 'ios'
  return requested && isAndroid() ? 'menu' : null
}
