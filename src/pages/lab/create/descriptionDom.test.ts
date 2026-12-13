// @vitest-environment jsdom
import { describe, expect, it } from 'vitest'
import {
  appendLine,
  chipifyDescription,
  decorateChips,
  insertChip,
  removeChips,
  renderDescription,
  replaceChip,
  unlinkVenue,
  serializeDescription,
} from './descriptionDom'

const editor = (text = '') => {
  const root = document.createElement('div')
  renderDescription(root, text)
  return root
}
const chipTags = (root: HTMLElement) => [...root.querySelectorAll<HTMLElement>('[data-style-chip]')].map((chip) => chip.dataset.tag)

describe('descrição com chips', () => {
  it('texto → chips → o mesmo texto', () => {
    const text = 'Aula de salsa às 21h\nDepois Bachata e SBK até às 2h'
    const root = editor(text)
    expect(chipTags(root)).toEqual(['Salsa', 'Bachata', 'SBK'])
    expect(serializeDescription(root)).toBe(text)
  })

  it('ao digitar, vira chip o que não está mais no cursor', () => {
    const root = document.createElement('div')
    const node = document.createTextNode('Kizomba e Salsa ')
    root.append(node)
    // Cursor depois de "Salsa ": pode virar "Salsa Cubana", então só a Kizomba vira chip.
    const caret = chipifyDescription(root, { node, offset: 16 })
    expect(chipTags(root)).toEqual(['Kizomba'])
    expect(caret?.node.textContent).toBe(' e Salsa ')
    expect(caret?.offset).toBe(9)
    chipifyDescription(root, null) // ao sair do campo, todos
    expect(chipTags(root)).toEqual(['Kizomba', 'Salsa'])
    expect(serializeDescription(root)).toBe('Kizomba e Salsa ')
  })

  it('o estilo escolhido entra no fim, separado por espaço', () => {
    const root = editor('Festa com DJ')
    insertChip(root, 'Latinas', null)
    expect(serializeDescription(root)).toBe('Festa com DJ Latinas')
  })

  it('sem tag no título, marca os conjuntos e siglas (o app não os lê na descrição); repetidos não', () => {
    const root = editor('Latinas e Kizomba, Kizomba de novo')
    decorateChips(root, { titleHasTag: false, hasLocation: false })
    const [latinas, kizomba, again] = root.querySelectorAll<HTMLElement>('[data-style-chip]')
    expect(latinas.hasAttribute('data-warn')).toBe(true)
    expect(kizomba.hasAttribute('data-warn')).toBe(false)
    expect(again.hasAttribute('data-warn')).toBe(false)
    decorateChips(root, { titleHasTag: true, hasLocation: false })
    expect(latinas.hasAttribute('data-warn')).toBe(false)
  })

  it('editar um chip troca o texto, que volta a virar chip; vazio tira o chip', () => {
    const root = editor('Aula de salsa às 21h com @prof_rui')
    const [style, profile] = root.querySelectorAll<HTMLElement>('[data-style-chip]')
    replaceChip(root, style, 'bachata')
    chipifyDescription(root, null)
    expect(chipTags(root)).toEqual(['Bachata', 'prof_rui'])
    replaceChip(root, profile, '')
    expect(serializeDescription(root)).toBe('Aula de bachata às 21h com ')
  })

  it('desvincular o local tira o 📍 da linha e deixa o texto, sem chip', () => {
    const root = editor('Festa\n📍 Clube Recreativo do Exemplo, Rua Exemplo 10, 1100-000 Lisboa\nFim')
    const chip = root.querySelector<HTMLElement>('[data-kind=venue]')!
    const end = unlinkVenue(root, chip)
    expect(serializeDescription(root)).toBe('Festa\nClube Recreativo do Exemplo, Rua Exemplo 10, 1100-000 Lisboa\nFim')
    // O ponto devolvido fica no fim do texto do local, antes da quebra de linha.
    const before = document.createRange()
    before.setStart(root, 0)
    before.setEnd(end.startContainer, end.startOffset)
    expect(before.toString()).toBe('Festa\nClube Recreativo do Exemplo, Rua Exemplo 10, 1100-000 Lisboa')
    chipifyDescription(root, null)
    expect(root.querySelector('[data-kind=venue]')).toBeNull()
  })

  it('tira todos os chips de um estilo, sem deixar espaço duplo', () => {
    const root = editor('Salsa e Kizomba, depois Salsa')
    removeChips(root, 'salsa')
    expect(serializeDescription(root)).toBe('e Kizomba, depois ')
  })

  it('preço numa linha nova no fim', () => {
    const root = editor('Festa')
    appendLine(root, 'Preço: 10€ | 15€')
    expect(serializeDescription(root)).toBe('Festa\nPreço: 10€ | 15€')
  })
})
