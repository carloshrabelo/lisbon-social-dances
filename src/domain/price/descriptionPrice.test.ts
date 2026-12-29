import { describe, expect, it } from 'vitest'
import { priceFromDescription } from './descriptionPrice'

describe('priceFromDescription', () => {
  it.each([
    '🎟️ Entrada Grátis',
    '𝐏𝐫𝐢𝐜𝐞: Free!',
    'Entrada Livre ',
    '💸FREE ENTRY',
    'Local: Cais do Sodré\nEntrada gratuita\nTraz os amigos',
    'Free entrance for everyone',
    'Preço: grátis',
    'Entrada livre para todos',
    'Free entry for everyone!',
    'FREE TO ATTEND.',
    '🎟️ FREE COMMUNITY EVENT',
    '🎟️ FREE COMMUNITY',
    '💜 Rolê Zouk — Social Aberta 💜',
  ])('entrada gratuita: %s', (text) => {
    expect(priceFromDescription(text)).toBe('Gratuito')
  })

  it.each([
    'Free entry until 23h, then 5€',
    'Entrada grátis até às 22h',
    'Entrada grátis para sócios',
    'Free class before the party',
    'Free to attend until 22h',
    'Entrada 5€',
    'Dança livre a noite toda',
    'Prática Social\n\nAberta a todo o mundo!',
    '',
  ])('não é gratuito: %s', (text) => {
    expect(priceFromDescription(text)).toBeUndefined()
  })

  it.each([
    ['💵 12€ | 10€ para alunos Swing n’ Smile', '12€ | 10€'],
    ['(1 class: 15€ | 2 classes: 20€)', '15€ | 20€'],
    ['Aula<br>💵 12€ | 10€ para alunos<br>Entrada grátis', '12€ | 10€'],
    ['<p>Preços</p><p>€8 | €10</p>', '8€ | 10€'],
    ['🎟️ 3 options: 45€/70€/95€', '45€ | 70€ | 95€'],
    ['🎟️ 3 opções: 45€ / 70€ / 95€', '45€ | 70€ | 95€'],
  ])('tabela de valores: %s', (text, price) => {
    expect(priceFromDescription(text)).toBe(price)
  })

  it.each(['Aula 10€ | Festa', 'Rua X | Lisboa', '10€ ou 12€ | 5€ e 7€', '17/07 · 10€', 'Aula 10€ / Festa', 'www.site.pt/precos 10€'])(
    'não é tabela de valores: %s',
    (text) => {
      expect(priceFromDescription(text)).toBeUndefined()
    },
  )

  it.each([
    ['€10 gets you the class and a beer/ soft dri', '10€ com bebida'],
    ['€10 gets you the class and a beer/ soft drink', '10€ com bebida'],
    ['Entrada 8€, inclui uma bebida', '8€ com bebida'],
  ])('valor com bebida: %s', (text, price) => {
    expect(priceFromDescription(text)).toBe(price)
  })

  it.each(['Drinks from 2€ at the bar', '5€ class, 10€ with a beer'])('não é valor com bebida: %s', (text) => {
    expect(priceFromDescription(text)).toBeUndefined()
  })
})
