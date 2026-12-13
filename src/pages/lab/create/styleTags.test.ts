import { describe, expect, it } from 'vitest'
import { parseGenres } from '../../../domain/parseGenres'
import { isPending, styleMatches } from './descriptionStyles'
import { descriptionTags } from './descriptionTokens'
import { effectiveTags, includedIn, matchingGroups, TAG_GROUPS, TAG_SUGGESTIONS, titleTag } from './styleTags'

describe('grupos', () => {
  it('separa por grupo, com as siglas no grupo delas', () => {
    const group = (label: string) => TAG_GROUPS.find((g) => g.label === label)?.tags
    expect(group('Latinas')).toEqual(['Latinas', 'Salsa', 'Salsa Cubana', 'Bachata', 'Merengue'])
    expect(group('American')).toContain('WCS')
    // Outros nomes do mesmo estilo não viram sugestão.
    expect(TAG_SUGGESTIONS).not.toContain('Kiz4all')
    expect(TAG_SUGGESTIONS).not.toContain('Cuban Salsa')
    expect(TAG_SUGGESTIONS).not.toContain('Samba de Gafieira')
    expect(group('Outros estilos')).toEqual(['Tradicionais', 'Bal Folk'])
    expect(group('Combinações')).toEqual(['SBK', 'SBKZ', 'Afro-Latinas'])
  })

  it('toda sugestão está em um grupo e é reconhecida pelo app', () => {
    expect(TAG_GROUPS.flatMap((g) => g.tags).toSorted()).toEqual([...TAG_SUGGESTIONS].toSorted())
    for (const tag of TAG_SUGGESTIONS) expect(parseGenres(tag).length, tag).toBeGreaterThan(0)
  })

  it('busca dentro dos grupos', () => {
    expect(matchingGroups('bach').map((g) => [g.label, g.tags])).toEqual([['Latinas', ['Bachata']]])
  })
})

describe('inclusão', () => {
  it('o conjunto inclui os estilos do grupo', () => {
    expect(includedIn('Salsa', ['Latinas'])).toBe('Latinas')
    expect(includedIn('Salsa Cubana', ['Latinas'])).toBe('Latinas')
    expect(includedIn('Kizomba', ['Latinas'])).toBeUndefined()
    expect(includedIn('Salsa', ['SBK'])).toBe('SBK')
  })

  it('estilos efetivos: sem repetidos e sem os incluídos', () => {
    expect(effectiveTags(['Salsa', 'Latinas', 'salsa', 'Kizomba'])).toEqual(['Latinas', 'Kizomba'])
    expect(effectiveTags(['Cuban Salsa', 'Salsa Cubana'])).toEqual(['Cuban Salsa'])
  })
})

describe('tag do título', () => {
  it.each([
    [[], undefined],
    [['Forró'], 'Forró'],
    [['Salsa', 'Bachata', 'Kizomba'], 'SBK'],
    [['Kizomba', 'Bachata', 'Salsa'], 'SBK'],
    [['Salsa', 'Bachata', 'Kizomba', 'Zouk'], 'SBKZ'],
    [['Kizomba', 'Semba'], undefined],
    [['Latinas', 'Afro'], 'Afro-Latinas'],
    [['Salsa', 'Bachata', 'Merengue'], 'Latinas'],
    [['Latinas', 'Salsa'], 'Latinas'],
    [['Salsa', 'Kizomba'], undefined],
  ])('%j → %s', (tags, expected) => {
    expect(titleTag(tags)).toBe(expected)
  })
})

describe('estilos na descrição', () => {
  it('acha os estilos, com as siglas e os conjuntos só como na sugestão', () => {
    expect(descriptionTags('Aula de salsa e SBK, depois Latinas e West Coast Swing')).toEqual([
      'Salsa',
      'SBK',
      'Latinas',
      'West Coast Swing',
    ])
    expect(descriptionTags('músicas latinas, sbk')).toEqual([])
  })

  it('ignora links e @', () => {
    expect(descriptionTags('@salsa_lx https://x.pt/bachata/ Kizomba')).toEqual(['Kizomba'])
  })

  it('espera enquanto pode virar um estilo mais longo', () => {
    const text = 'Salsa Cub'
    const [match] = styleMatches(text)
    expect(isPending(text, match, 9)).toBe(true) // "Salsa Cub|" → Salsa Cubana
    expect(isPending('Salsa e', styleMatches('Salsa e')[0], 7)).toBe(false)
    expect(isPending('Salsa', styleMatches('Salsa')[0], 5)).toBe(true)
    expect(isPending('Salsa e', styleMatches('Salsa e')[0], null)).toBe(false)
  })
})
