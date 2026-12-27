import { describe, expect, it } from 'vitest'
import { isListingPath, listingLocation, selectedGenres } from './listingLocation'

describe('filtro de estilos na URL da agenda', () => {
  it('agenda e páginas de estilo, nas duas línguas', () => {
    expect(isListingPath('/')).toBe(true)
    expect(isListingPath('/en/')).toBe(true)
    expect(isListingPath('/bachata/')).toBe(true)
    expect(isListingPath('/en/zouk')).toBe(true)
    expect(isListingPath('/event/x/')).toBe(false)
    expect(isListingPath('/map')).toBe(false)
  })

  it('estilos marcados: o da página somado ao ?genres=', () => {
    expect(selectedGenres('/bachata/', '')).toEqual(['Bachata'])
    expect(selectedGenres('/en/bachata/', '?genres=zouk')).toEqual(['Zouk', 'Bachata'])
    expect(selectedGenres('/', '?genres=salsa,zouk')).toEqual(['Zouk', 'Salsa'])
    expect(selectedGenres('/', '')).toEqual([])
  })

  it('um estilo com página → a página dele, no idioma ativo, mantendo a data', () => {
    expect(listingLocation(['Bachata'], '/', '?date=2026-12-27', 'pt-BR')).toEqual({ pathname: '/bachata/', search: '?date=2026-12-27' })
    expect(listingLocation(['Bachata'], '/', '', 'en-US')).toEqual({ pathname: '/en/bachata/', search: '' })
    // Salsa + Salsa Cubana + Bachata + Merengue = Latinas (forma canônica), que tem página.
    expect(listingLocation(['Salsa', 'Salsa Cubana', 'Bachata', 'Merengue'], '/', '', 'pt-BR').pathname).toBe('/latinas/')
  })

  it('nenhum → a agenda no idioma da URL; vários ou sem página → ?genres=', () => {
    expect(listingLocation([], '/en/bachata/', '?genres=bachata', 'en-US')).toEqual({ pathname: '/en/', search: '' })
    expect(listingLocation([], '/bachata/', '', 'pt-BR')).toEqual({ pathname: '/', search: '' })
    expect(listingLocation(['Bachata', 'Zouk'], '/bachata/', '', 'pt-BR')).toEqual({ pathname: '/', search: '?genres=zouk,bachata' })
    expect(listingLocation(['Salsa Cubana'], '/', '', 'pt-BR')).toEqual({ pathname: '/', search: '?genres=salsa-cubana' })
  })
})
