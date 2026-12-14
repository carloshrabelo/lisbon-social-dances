import { describe, expect, it } from 'vitest'
import { prefixAtEnd, prefixForRole, splitNamed } from './personPrefix'

describe('personPrefix', () => {
  it('prefixo pelo papel do diretório', () => {
    expect(prefixForRole('dj').text).toBe('DJ ')
    expect(prefixForRole('teacher').text).toBe('Professor ')
    expect(prefixForRole('promoter').text).toBe('Mais info: ')
    expect(prefixForRole('other').text).toBe('')
  })

  it.each([
    ['DJ Tanya', '', 'dj', 'Tanya'],
    ['dj tanya', '', 'dj', 'tanya'],
    ['Ray DJ Music', 'Ray ', 'dj', 'Music'],
    ['Aula com Ana Souza', '', 'class', 'Ana Souza'],
    ['Tanya', '', 'none', 'Tanya'],
  ])('%j em partes', (text, lead, prefix, name) => {
    const parts = splitNamed(text)
    expect([parts.lead, parts.prefix.id, parts.name]).toEqual([lead, prefix, name])
  })

  it.each([
    ['Som com DJ ', 'dj', 3],
    ['Hoje dj ', 'dj', 3],
    ['Mais info: ', 'promoter', 11],
    ['Aula com ', 'class', 9],
    ['Som com ', 'none', 0],
    ['MDJ ', 'none', 0],
  ])('prefixo antes do @ em %j', (text, prefix, length) => {
    const found = prefixAtEnd(text)
    expect([found.prefix.id, found.length]).toEqual([prefix, length])
  })
})
