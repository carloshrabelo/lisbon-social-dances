import { describe, expect, it } from 'vitest'
import { mergeEventLists, venueFile, matchesSources, mergeSources } from './eventLists'

describe('eventLists', () => {
  it('junta sem repetir o id; novos no fim, o nome mais novo vale', () => {
    expect(
      mergeEventLists(
        [
          ['a', 'Antigo'],
          ['b', 'Festa'],
        ],
        [
          ['b', 'Festa (novo)'],
          ['c', 'Nova'],
        ],
      ),
    ).toEqual([
      ['a', 'Antigo'],
      ['b', 'Festa (novo)'],
      ['c', 'Nova'],
    ])
  })

  it('arquivo do local a partir do endereço', () => {
    expect(venueFile('A Voz do Operário, R. da Voz do Operário 13, 1100-621 Lisboa, Portugal')).toBe(
      'a-voz-do-operario-r-da-voz-do-operario-13-1100-621-lisboa-portugal.json',
    )
    expect(venueFile(']Mude[ Cafeteria')).toBe('mude-cafeteria.json')
  })

  it('calendários: na ordem do principal, sem repetir; filtro por algum marcado', () => {
    expect(mergeSources(['tangolx'], ['pasdedeux', 'tangolx'], undefined)).toEqual(['pasdedeux', 'tangolx'])
    expect(matchesSources(['tangolx'], ['pasdedeux'])).toBe(false)
    expect(matchesSources(['pasdedeux', 'tangolx'], ['pasdedeux'])).toBe(true)
    expect(matchesSources(undefined, ['pasdedeux'])).toBe(false)
    expect(matchesSources(undefined, ['pasdedeux', 'tangolx', 'tradicionais'])).toBe(true)
  })
})
