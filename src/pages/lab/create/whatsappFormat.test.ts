import { describe, expect, it } from 'vitest'
import { formatRanges, toggleInline, toggleLines } from './whatsappFormat'

describe('toggleInline', () => {
  it.each([
    ['Festa', 'bold', '*Festa*'],
    ['*Festa*', 'bold', 'Festa'],
    [' Festa de sábado ', 'italic', ' _Festa de sábado_ '],
    ['Cancelado', 'strike', '~Cancelado~'],
    ['Linha 1\n\nLinha 2', 'bold', '*Linha 1*\n\n*Linha 2*'],
    ['Linha 1\nLinha 2', 'mono', '```Linha 1\nLinha 2```'],
    ['```Linha 1\nLinha 2```', 'mono', 'Linha 1\nLinha 2'],
    ['22h', 'code', '`22h`'],
    ['  ', 'bold', '  '],
  ] as const)('%j + %s → %j', (text, format, expected) => {
    expect(toggleInline(text, format)).toBe(expected)
  })
})

describe('toggleLines', () => {
  it.each([
    ['Aula\nFesta', 'bullet', '- Aula\n- Festa'],
    ['- Aula\n- Festa', 'bullet', 'Aula\nFesta'],
    ['Aula\n\nFesta', 'numbered', '1. Aula\n\n2. Festa'],
    ['- Aula\n- Festa', 'numbered', '1. Aula\n2. Festa'],
    ['Só vale com reserva', 'quote', '> Só vale com reserva'],
    ['> Só vale com reserva', 'quote', 'Só vale com reserva'],
    ['', 'bullet', '- '],
    ['', 'numbered', '1. '],
  ] as const)('%j + %s → %j', (text, format, expected) => {
    expect(toggleLines(text, format)).toBe(expected)
  })
})

describe('formatRanges', () => {
  const found = (text: string) => formatRanges(text).map(({ format, start, end }) => [format, text.slice(start, end)])

  it.each([
    ['Festa de *sábado*', [['bold', '*sábado*']]],
    [
      '*_tudo_*',
      [
        ['bold', '*_tudo_*'],
        ['italic', '_tudo_'],
      ],
    ],
    [
      '~cancelado~ e `22h`',
      [
        ['strike', '~cancelado~'],
        ['code', '`22h`'],
      ],
    ],
    ['```linha 1\nlinha *2*```', [['mono', '```linha 1\nlinha *2*```']]],
    ['*x*', [['bold', '*x*']]],
  ])('%j', (text, expected) => {
    expect(found(text)).toEqual(expected)
  })

  it.each(['* não *', 'a*b*c', '*sem fim', 'nome_com_underline', '*linha 1\nlinha 2*', '2*3*4'])('não formata %j', (text) => {
    expect(found(text)).toEqual([])
  })
})
