import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { isFeatureEnabled, setFeatureEnabled } from './featureFlags'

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
  it('começa desligada', () => {
    expect(isFeatureEnabled('editor')).toBe(false)
  })

  it('liga e desliga pelo setter (desligar apaga a chave)', () => {
    setFeatureEnabled('editor', true)
    expect(data.get('ff:editor')).toBe('1')
    expect(isFeatureEnabled('editor')).toBe(true)
    setFeatureEnabled('editor', false)
    expect(data.has('ff:editor')).toBe(false)
    expect(isFeatureEnabled('editor')).toBe(false)
  })

  it('só "1" conta como ligada', () => {
    data.set('ff:editor', '0')
    expect(isFeatureEnabled('editor')).toBe(false)
  })
})
