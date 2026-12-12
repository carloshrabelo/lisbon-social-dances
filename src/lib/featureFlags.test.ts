import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { initFeatureFlags, isFeatureEnabled } from './featureFlags'

let data: Map<string, string>
beforeEach(() => {
  data = new Map()
  vi.stubGlobal('window', {
    localStorage: {
      getItem: (key: string) => data.get(key) ?? null,
      setItem: (key: string, value: string) => void data.set(key, value),
      removeItem: (key: string) => void data.delete(key),
    },
  })
})
afterEach(() => vi.unstubAllGlobals())

describe('feature flags', () => {
  it('em produção, sem nada salvo, fica desligada', () => {
    initFeatureFlags('', false)
    expect(isFeatureEnabled('editor')).toBe(false)
  })

  it('em dev, liga sozinha na primeira vez', () => {
    initFeatureFlags('', true)
    expect(data.get('ff:editor')).toBe('1')
    expect(isFeatureEnabled('editor')).toBe(true)
  })

  it('em dev, respeita quem desligou à mão', () => {
    data.set('ff:editor', '0')
    initFeatureFlags('', true)
    expect(isFeatureEnabled('editor')).toBe(false)
  })

  it('?editor liga e ?editor=0 desliga, em qualquer ambiente', () => {
    initFeatureFlags('?editor', false)
    expect(isFeatureEnabled('editor')).toBe(true)
    initFeatureFlags('?editor=0', true)
    expect(isFeatureEnabled('editor')).toBe(false)
  })
})
