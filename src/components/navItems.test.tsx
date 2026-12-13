// @vitest-environment jsdom
import '../test/dom'
import { renderHook } from '@testing-library/react'
import type { ReactNode } from 'react'
import { MemoryRouter } from 'react-router'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { setFeatureEnabled } from '../lib/featureFlags'
import { useNavItems } from './navItems'

const labShown = (path: string) => {
  const wrapper = ({ children }: { children: ReactNode }) => <MemoryRouter initialEntries={[path]}>{children}</MemoryRouter>
  const { result } = renderHook(() => useNavItems(), { wrapper })
  return result.current.some((item) => item.to === '/lab')
}

describe('Lab no menu', () => {
  // Como no build público (o .env local liga VITE_TEST_PAGES, que mostra o Lab em tudo).
  beforeEach(() => vi.stubEnv('VITE_TEST_PAGES', ''))
  afterEach(() => {
    vi.unstubAllEnvs()
    setFeatureEnabled('lab', false)
  })

  it('fica escondido do público fora do /lab', () => {
    expect(labShown('/')).toBe(false)
  })

  it('aparece dentro do /lab', () => {
    expect(labShown('/lab/skeleton-resize')).toBe(true)
  })

  it('aparece em qualquer página com a ff:lab ligada', () => {
    setFeatureEnabled('lab', true)
    expect(labShown('/')).toBe(true)
  })
})
