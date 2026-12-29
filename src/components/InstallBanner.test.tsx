// @vitest-environment jsdom
import { act, cleanup, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { setLocaleMode } from '../i18n/locale'
import InstallBanner from './InstallBanner'

const install = vi.hoisted(() => ({ requested: false }))

// Navegador que permite instalar (iPhone: caminho pelo Compartilhar).
vi.mock('../pwa/installPrompt', () => ({
  useInstallBanner: () => 'ios',
  useInstallRequested: () => install.requested,
  promptInstall: vi.fn(),
  dismissInstallBanner: vi.fn(),
}))

const renderAfterDelay = (path = '/') => {
  render(
    <MemoryRouter initialEntries={[path]}>
      <InstallBanner />
    </MemoryRouter>,
  )
  act(() => {
    vi.advanceTimersByTime(8000)
  })
}
const banner = () => screen.queryByRole('dialog') ?? document.getElementById('install-banner-title')

beforeEach(() => {
  setLocaleMode('pt-BR')
  vi.useFakeTimers()
})
afterEach(() => {
  cleanup()
  vi.useRealTimers()
  install.requested = false
  delete document.documentElement.dataset.palette
})

describe('InstallBanner', () => {
  it('aparece depois da espera', () => {
    renderAfterDelay()
    expect(banner()).not.toBeNull()
  })

  it('pelo link de instalação, aparece sem espera e também em Sobre', () => {
    install.requested = true
    render(
      <MemoryRouter initialEntries={['/about']}>
        <InstallBanner />
      </MemoryRouter>,
    )
    expect(banner()).not.toBeNull()
  })

  it('não aparece em Sobre', () => {
    renderAfterDelay('/about')
    expect(banner()).toBeNull()
  })

  it('não aparece em /install, que já explica como instalar, nem pelo link de instalação', () => {
    install.requested = true
    renderAfterDelay('/install')
    expect(banner()).toBeNull()
    cleanup()
    renderAfterDelay('/en/install/')
    expect(banner()).toBeNull()
  })

  it('não aparece com o tema externo (site embutido no iframe da rádio)', () => {
    document.documentElement.dataset.palette = 'acucar'
    renderAfterDelay()
    expect(banner()).toBeNull()
  })
})
