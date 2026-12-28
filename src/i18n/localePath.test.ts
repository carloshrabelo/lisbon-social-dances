import { describe, expect, it } from 'vitest'
import { appPathname, localizedPath, splitLocalePath, urlLocaleOf } from './localePath'

describe('idioma na URL', () => {
  it('separa o prefixo /en', () => {
    expect(splitLocalePath('/en/map')).toEqual({ lang: 'en', path: '/map' })
    expect(splitLocalePath('/en')).toEqual({ lang: 'en', path: '/' })
    expect(splitLocalePath('/en/')).toEqual({ lang: 'en', path: '/' })
    expect(splitLocalePath('/entrada')).toEqual({ lang: 'pt', path: '/entrada' })
    expect(splitLocalePath('/')).toEqual({ lang: 'pt', path: '/' })
  })

  it('a mesma página no outro idioma', () => {
    expect(localizedPath('/', 'en')).toBe('/en/')
    expect(localizedPath('/bachata/', 'en')).toBe('/en/bachata/')
    expect(localizedPath('/en/event/x/', 'pt')).toBe('/event/x/')
    expect(localizedPath('/en/', 'pt')).toBe('/')
    expect(localizedPath('/en/map', 'en')).toBe('/en/map')
  })

  it('inglês em /en/*, português nas páginas de estilo, o do navegador no resto', () => {
    expect(urlLocaleOf('/en/')).toBe('en-US')
    expect(urlLocaleOf('/en/zouk/')).toBe('en-US')
    expect(urlLocaleOf('/zouk/')).toBe('pt-BR')
    expect(urlLocaleOf('/guide/')).toBe('pt-BR')
    expect(urlLocaleOf('/venue/giro-dancas/')).toBe('pt-BR')
    expect(urlLocaleOf('/en/venue/giro-dancas/')).toBe('en-US')
    expect(urlLocaleOf('/')).toBeNull()
    expect(urlLocaleOf('/event/x/')).toBeNull()
    expect(urlLocaleOf('/map')).toBeNull()
  })

  it('tira o basename do deploy', () => {
    expect(appPathname('/ai/en/', '/ai/')).toBe('/en/')
    expect(appPathname('/en/', '/')).toBe('/en/')
    expect(appPathname('/ai', '/ai/')).toBe('/')
  })
})
