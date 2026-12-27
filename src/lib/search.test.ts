import { describe, expect, it } from 'vitest'
import { matchRanges } from '../puniui/lib/match-ranges'
import { createSearch } from './search'

type Item = { handle: string; name?: string; venues?: string[] }

const items: Item[] = [
  { handle: 'noites_latinas_lx', venues: ['Clube Recreativo'] },
  { handle: 'ahistoryofswing', venues: ['Academia do Lumiar'] },
  { handle: 'kizomba_porto', name: 'Kizomba Porto' },
  { handle: 'salsa_lx' },
  { handle: 'a_salsa' },
  { handle: 'salsabor' },
]
const search = createSearch(items, {
  fields: { handle: (item) => item.handle, name: (item) => item.name, venues: (item) => item.venues },
  boost: { handle: 3, name: 2 },
  primary: (item) => item.handle,
})
const handles = (query: string) => search(query).map((item) => item.handle)

describe('createSearch', () => {
  it('quem começa com o texto vem primeiro, em ordem alfabética; depois quem tem a palavra', () => {
    expect(handles('salsa')).toEqual(['salsa_lx', 'salsabor', 'a_salsa'])
  })

  it('palavras em qualquer ordem, sem acento nem pontuação', () => {
    expect(handles('latinas noites')).toEqual(['noites_latinas_lx'])
    expect(handles('lumiar academia')).toEqual(['ahistoryofswing'])
    expect(handles('Lúmiar')).toEqual(['ahistoryofswing'])
  })

  it('erro de digitação e começo de palavra', () => {
    expect(handles('kizomaba')).toEqual(['kizomba_porto'])
    expect(handles('recre')).toEqual(['noites_latinas_lx'])
  })

  it('o texto no meio de uma palavra também conta (por último)', () => {
    expect(handles('swing')).toEqual(['ahistoryofswing'])
  })

  it('sem texto, todos na ordem da lista', () => {
    expect(search('')).toEqual(items)
  })
})

describe('matchRanges', () => {
  const marked = (text: string, query: string) => matchRanges(text, query).map(([start, end]) => text.slice(start, end))

  it('começo de palavra, sem acento, no meio e com erro de digitação', () => {
    expect(marked('Academia do Lumiar · Forró', 'forro lumi')).toEqual(['Lumi', 'Forró'])
    expect(marked('ahistoryofswing', 'swing')).toEqual(['swing'])
    expect(marked('Academia do Lumiar', 'lumar')).toEqual(['Lumiar'])
    expect(marked('Rigueira', 'rigeira')).toEqual(['Rigueira'])
    expect(marked('Salsa', 'sol')).toEqual([])
  })
})
