import { describe, expect, it } from 'vitest'
import { styleMatches } from './descriptionStyles'

describe('styleMatches: outros nomes do mesmo estilo', () => {
  it.each([
    ['Cuban Salsa', 'Salsa Cubana'],
    ['Kiz4all', 'Kizomba'],
    ['Samba de Gafieira', 'Samba'],
    ['Africanas', 'Afro'],
  ])('%s vira o chip de %s', (text, tag) => {
    expect(styleMatches(`noite de ${text} hoje`).map((match) => match.tag)).toEqual([tag])
  })
})
