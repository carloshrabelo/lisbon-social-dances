// @vitest-environment jsdom
import { act, cleanup, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const ANDROID = 'Mozilla/5.0 (Linux; Android 15; Pixel 9) AppleWebKit/537.36 Chrome/140.0 Mobile Safari/537.36'
const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Version/18.0 Mobile/15E148 Safari/604.1'
const IPHONE_WEBVIEW = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148 Instagram 350.0'
const DESKTOP = 'Mozilla/5.0 (X11; Linux x86_64; rv:140.0) Gecko/20100101 Firefox/140.0'

/** Abre o app de novo nesta URL: o módulo lê a URL ao ser importado. */
async function open(url: string, userAgent: string) {
  vi.resetModules()
  window.history.replaceState(null, '', url)
  vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue(userAgent)
  const module = await import('./installPrompt')
  return { ...module, hook: renderHook(() => module.useInstallBanner()).result }
}

beforeEach(() => {
  localStorage.clear()
  vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener: vi.fn() }))
})
afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
  window.history.replaceState(null, '', '/')
})

describe('link de instalação (?install)', () => {
  it('tira só o ?install da URL', async () => {
    await open('/?date=2026-12-24&install#x', ANDROID)
    expect(window.location.search + window.location.hash).toBe('?date=2026-12-24#x')
  })

  it('no Android, mostra o menu até o convite chegar', async () => {
    const { hook } = await open('/?install', ANDROID)
    expect(hook.current).toBe('menu')
    act(() => void window.dispatchEvent(new Event('beforeinstallprompt')))
    expect(hook.current).toBe('prompt')
  })

  it('aparece mesmo se já dispensado, e some ao dispensar de novo', async () => {
    localStorage.setItem('install-prompt-dismissed', String(Date.now()))
    const { hook, dismissInstallBanner } = await open('/?install', IPHONE)
    expect(hook.current).toBe('ios')
    act(dismissInstallBanner)
    expect(hook.current).toBeNull()
  })

  it('no navegador interno, pede para abrir fora e mantém o parâmetro', async () => {
    const { hook } = await open('/?install', IPHONE_WEBVIEW)
    expect(hook.current).toBe('in-app')
    expect(window.location.search).toBe('?install')
  })

  it('no desktop sem convite, não mostra nada', async () => {
    expect((await open('/?install', DESKTOP)).hook.current).toBeNull()
  })

  it('sem o parâmetro, o Android continua esperando o convite', async () => {
    expect((await open('/', ANDROID)).hook.current).toBeNull()
  })
})

describe('como instalar neste aparelho (página /install)', () => {
  const modeOf = async (userAgent: string) => {
    const { useInstallMode } = await open('/install/', userAgent)
    return renderHook(() => useInstallMode()).result
  }

  it('segue o aparelho, mesmo com o aviso já dispensado', async () => {
    localStorage.setItem('install-prompt-dismissed', String(Date.now()))
    expect((await modeOf(IPHONE)).current).toBe('ios')
    expect((await modeOf(IPHONE_WEBVIEW)).current).toBe('in-app')
    expect((await modeOf(DESKTOP)).current).toBe('other')
  })

  it('no Android, o menu até o convite chegar; depois de instalar, instalado', async () => {
    const mode = await modeOf(ANDROID)
    expect(mode.current).toBe('menu')
    act(() => void window.dispatchEvent(new Event('beforeinstallprompt')))
    expect(mode.current).toBe('prompt')
    act(() => void window.dispatchEvent(new Event('appinstalled')))
    expect(mode.current).toBe('installed')
  })
})
