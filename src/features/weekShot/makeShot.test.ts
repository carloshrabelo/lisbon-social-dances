import { describe, expect, it } from 'vitest'
import { shotText, titleItems } from './makeShot'

describe('shotText', () => {
  it('título sem os estilos do conjunto marcado', () => {
    expect(shotText([], ['Latinas', 'Salsa', 'Bachata'], '2026-12-19', 1).split('\n')[0]).toBe("This week's Latinas parties!")
    expect(shotText([], ['Salsa', 'Kizomba'], '2026-12-19', 1).split('\n')[0]).toBe("This week's Salsa & Kizomba parties!")
  })
})

describe('titleItems', () => {
  const names = (...genres: Parameters<typeof titleItems>[0]) => titleItems(genres).map(({ name }) => name)
  it('estilos de uma sigla viram a sigla', () => {
    expect(names('Salsa', 'Bachata', 'Kizomba')).toEqual(['SBK'])
    expect(names('Salsa', 'Bachata', 'Kizomba', 'Zouk')).toEqual(['SBKZ'])
    expect(names('Tango', 'Salsa', 'Bachata', 'Kizomba')).toEqual(['Tango', 'SBK'])
    expect(names('Latinas', 'Afro')).toEqual(['Afro-Latinas'])
    expect(names('Salsa', 'Kizomba')).toEqual(['Salsa', 'Kizomba'])
  })
  it('o conjunto continua valendo', () => {
    expect(names('Latinas', 'Salsa', 'Kizomba')).toEqual(['Latinas', 'Kizomba'])
  })
})
