import { describe, expect, it } from 'vitest'
import { priceFromDescription } from '../../../domain/price/descriptionPrice'
import { descriptionTags, descriptionTokens } from './descriptionTokens'
import { DESCRIPTION_SAMPLES, parseSample } from './descriptionSamples'

describe('exemplos de descrição (samples/*.md)', () => {
  it('lê nome e texto do .md', () => {
    expect(parseSample('# Festa\n\nLinha 1\nLinha 2\n')).toEqual({ name: 'Festa', text: 'Linha 1\nLinha 2' })
  })

  it('carrega os arquivos, na ordem do nome', () => {
    expect(DESCRIPTION_SAMPLES.map((sample) => sample.name)).toEqual([
      'Festa social',
      'Aula + festa',
      'Workshop / festival',
      'Gratuito, ao ar livre',
      'Milonga',
    ])
  })

  it.each(DESCRIPTION_SAMPLES.map((sample) => [sample.name, sample.text]))('%s: o app lê estilo e preço', (_name, text) => {
    expect(descriptionTags(text).length).toBeGreaterThan(0)
    expect(priceFromDescription(text)).toBeDefined()
  })

  it('preços lidos de cada exemplo', () => {
    expect(DESCRIPTION_SAMPLES.map((sample) => priceFromDescription(sample.text))).toEqual([
      '10€ | 8€ | 12€',
      '15€ | 8€ | 50€',
      '95€ | 45€ | 20€',
      'Gratuito',
      '10€ com bebida',
    ])
  })
})

describe('o que vira chip nos exemplos', () => {
  const kinds = (text: string) => {
    const tokens = descriptionTokens(text)
    return Object.fromEntries(
      ['style', 'price', 'profile', 'venue'].map((kind) => [kind, tokens.filter((t) => t.kind === kind).map((t) => t.text)]),
    )
  }

  it('Festa social: estilos, @, local e preço', () => {
    expect(kinds(DESCRIPTION_SAMPLES[0].text)).toEqual({
      style: ['Salsa', 'Bachata', 'Kizomba', 'Bachata', 'Salsa'],
      price: ['10€ | 8€ sócios | 12€ na porta'],
      profile: ['@noites_latinas_lx', '@prof_ana_bachata', '@prof_rui', '@dj_latino', '@dj_kizzy'],
      venue: ['Clube Recreativo do Exemplo, Rua Exemplo 10, 1100-000 Lisboa'],
    })
  })

  it('cada exemplo tem estilo, preço, @ e local', () => {
    for (const { name, text } of DESCRIPTION_SAMPLES) {
      const found = kinds(text)
      for (const kind of ['style', 'price', 'profile', 'venue']) expect(found[kind].length, `${name}: ${kind}`).toBeGreaterThan(0)
    }
  })
})
