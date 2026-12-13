import { describe, expect, it } from 'vitest'
import { canonicalVenue, similarVenues, type VenueDirectory } from './venueDirectory'

const directory: VenueDirectory = {
  'Academia do Lumiar, Largo Júlio Castilho 3, Lisboa': { name: 'Academia do Lumiar', lat: 38.77, lng: -9.16 },
  'Academia do Lumiar, Largo Júlio Castilho 3, Lisboa, Portugal': { name: 'Academia do Lumiar', lat: 38.7701, lng: -9.1601 },
  'U Dance School': { name: 'U Dance School', lat: 38.7, lng: -9.1 },
  'Udance Escola de Dança': { name: 'Udance Escola de Dança', lat: 38.70005, lng: -9.10005 },
  'Time Out Market Lisboa': { name: 'Time Out Market Lisboa', lat: 38.707, lng: -9.146 },
  'Time Out Market, Av. 24 de Julho': { name: 'Time Out Market', lat: 38.707, lng: -9.146, sameAs: 'Time Out Market Lisboa' },
  'Outro Lugar': { name: 'Outro Lugar', lat: 38.6, lng: -9.2 },
}

describe('venueDirectory', () => {
  it('sameAs leva à entrada principal', () => {
    expect(canonicalVenue('Time Out Market, Av. 24 de Julho', directory)).toBe('Time Out Market Lisboa')
    expect(canonicalVenue('Outro Lugar', directory)).toBe('Outro Lugar')
    expect(canonicalVenue('Fora do arquivo', directory)).toBe('Fora do arquivo')
  })

  it('duplicados: mesmo nome ou pinos a menos de 25 m; quem tem sameAs já está resolvido', () => {
    expect(similarVenues(directory)).toEqual([
      ['Academia do Lumiar, Largo Júlio Castilho 3, Lisboa', 'Academia do Lumiar, Largo Júlio Castilho 3, Lisboa, Portugal'],
      ['U Dance School', 'Udance Escola de Dança'],
    ])
  })
})
