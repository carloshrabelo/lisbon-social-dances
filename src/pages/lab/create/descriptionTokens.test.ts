import { describe, expect, it } from 'vitest'
import { descriptionTags, descriptionTokens } from './descriptionTokens'

const summary = (text: string, caret: number | null = null) => descriptionTokens(text, caret).map((t) => `${t.kind}:${t.text}`)

describe('descriptionTokens', () => {
  it('estilo dentro do local ou de um @ não é estilo do evento', () => {
    const text = '📍 Salão Bachata Bar, Rua X 1, Lisboa\nCom @salsa_team e aula de Kizomba'
    expect(summary(text)).toEqual(['venue:Salão Bachata Bar, Rua X 1, Lisboa', 'profile:@salsa_team', 'style:Kizomba'])
    expect(descriptionTags(text)).toEqual(['Kizomba'])
  })

  it('preço: valores da tabela, valor com bebida e frase de gratuito', () => {
    expect(summary('🎟️ 10€ | 8€ sócios')).toEqual(['price:10€ | 8€ sócios'])
    expect(summary('🎟️ 10€ | 8€ sócios | 12€ na porta')).toEqual(['price:10€ | 8€ sócios | 12€ na porta'])
    expect(summary('🎟️ 10€ | 12€ (porta).')).toEqual(['price:10€ | 12€ (porta)'])
    // Frase longa depois do valor não é o preço.
    expect(summary('🎟️ 10€ | 12€ e o estacionamento fica na rua de trás')).toEqual(['price:10€ | 12€'])
    expect(summary('🎟️ 10€ | 12€ na porta. Estacionamento na rua de trás')).toEqual(['price:10€ | 12€ na porta'])
    expect(summary('🍷 10€ inclui uma bebida')).toEqual(['price:10€ inclui uma bebida'])
    expect(summary('🎟️ Entrada grátis!')).toEqual(['price:Entrada grátis'])
    // Um valor só, sem bebida: o app não lê na descrição.
    expect(summary('Entrada 10€')).toEqual([])
  })

  it('enquanto digita: a linha do cursor (local, preço) e o @ no cursor esperam', () => {
    const venue = '📍 Salão Bachata Bar'
    expect(summary(venue, venue.length)).toEqual([])
    expect(summary('🎟️ 10€ | 8€', 11)).toEqual([])
    expect(summary('DJ @dj_lat', 10)).toEqual([])
    expect(summary('DJ @dj_lat ', 11)).toEqual(['profile:@dj_lat'])
  })

  it('@ com ponto no meio: o ponto recém-digitado não fecha o chip', () => {
    expect(summary('DJ @guima.', 10)).toEqual([])
    expect(summary('DJ @guima. Hoje', 15)).toEqual(['profile:@guima'])
  })
})
