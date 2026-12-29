import { describe, expect, it } from 'vitest'
import { compactGenres } from './compactGenres'

describe('compactGenres', () => {
  it('sigla no lugar dos estilos dela, a maior primeiro', () => {
    expect(compactGenres(['Salsa', 'Bachata', 'Kizomba'])).toEqual(['SBK'])
    expect(compactGenres(['Zouk', 'Salsa', 'Bachata', 'Kizomba'])).toEqual(['SBKZ'])
    expect(compactGenres(['Salsa Cubana', 'Bachata', 'Kizomba'])).toEqual(['SBK'])
  })

  it('a sigla leva junto o resto de Latinas e de Afro; estilos de outras famílias ficam', () => {
    expect(compactGenres(['Latinas', 'Salsa', 'Bachata', 'Afro', 'Kizomba', 'Semba'])).toEqual(['SBK'])
    expect(compactGenres(['Salsa', 'Bachata', 'Kizomba', 'Tango'])).toEqual(['SBK', 'Tango'])
    expect(compactGenres(['Salsa', 'Bachata', 'Kizomba', 'Zouk', 'Forró'])).toEqual(['SBKZ', 'Forró'])
  })

  it('dois ou mais do mesmo conjunto viram o conjunto', () => {
    expect(compactGenres(['Salsa', 'Bachata'])).toEqual(['Latinas'])
    expect(compactGenres(['Latinas', 'Salsa', 'Afro'])).toEqual(['Latinas', 'Afro'])
    expect(compactGenres(['Swing', 'Blues'])).toEqual(['American'])
  })

  it('um estilo sozinho continua com o nome dele', () => {
    expect(compactGenres(['Bachata', 'Kizomba'])).toEqual(['Bachata', 'Kizomba'])
    expect(compactGenres(['Tango'])).toEqual(['Tango'])
    expect(compactGenres(['Swing', 'Balboa'])).toEqual(['Balboa'])
    expect(compactGenres([])).toEqual([])
  })
})
