import { describe, expect, it } from 'vitest'
import { directoryRole, mentionQuery, type Person, socialOf, suggestPeople } from './mentions'

describe('mentionQuery', () => {
  it('o @ no cursor, com o que já foi digitado', () => {
    expect(mentionQuery('DJs: @')).toBe('')
    expect(mentionQuery('DJs: @Dj_La')).toBe('dj_la')
    expect(mentionQuery('@noites.lx')).toBe('noites.lx')
  })

  it('sem @ no cursor, e-mail ou @ já terminado', () => {
    expect(mentionQuery('DJs: ')).toBeUndefined()
    expect(mentionQuery('ana@gmail')).toBeUndefined()
    expect(mentionQuery('@dj_latino e ')).toBeUndefined()
  })
})

describe('suggestPeople', () => {
  const person = (handle: string): Person => ({ handle, role: 'dj', genres: [] })
  const people = ['salsa_lx', 'dj_salsero', 'kizomba_porto', 'a_salsa', 'salsabor'].map(person)

  it('quem começa com o texto vem antes de quem o contém, em ordem alfabética', () => {
    expect(suggestPeople('salsa', people).map((p) => p.handle)).toEqual(['salsa_lx', 'salsabor', 'a_salsa'])
  })

  it('procura também no nome', () => {
    expect(suggestPeople('ana', [{ handle: 'prof_x', name: 'Ana Souza', role: 'teacher', genres: [] }]).map((p) => p.handle)).toEqual([
      'prof_x',
    ])
  })

  it('sem texto, todos, sem limite (a lista rola)', () => {
    expect(suggestPeople('', people)).toHaveLength(5)
    expect(suggestPeople('').length).toBeGreaterThan(50)
  })

  it('as pessoas reais vêm do promoters.json', () => {
    expect(suggestPeople('ahistory').map((p) => p.handle)).toContain('ahistoryofswing')
  })
})

describe('socialOf', () => {
  it('Instagram antes do Facebook; sem rede ou fora do diretório, nada', () => {
    expect(socialOf('rolezouk')).toBe('instagram')
    expect(socialOf('RoleZouk')).toBe('instagram')
    expect(socialOf('ninguem_no_diretorio')).toBeUndefined()
  })
})

describe('directoryRole', () => {
  it('o papel do diretório, com qualquer caixa; fora dele, nada', () => {
    expect(directoryRole('RoleZouk')).toBe('promoter')
    expect(directoryRole('ninguem_no_diretorio')).toBeUndefined()
  })
})
