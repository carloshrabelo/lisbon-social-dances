// @vitest-environment jsdom
import { describe, expect, it } from 'vitest'
import { byLabel, textOf } from './trackLabels'

const button = (text: string) => {
  const element = document.createElement('button')
  element.innerHTML = text
  return element
}

describe('trackLabels', () => {
  it('textOf junta os espaços', () => {
    expect(textOf(button('  Tem <b>aula</b>\n '))).toBe('Tem aula')
  })

  it('byLabel acha a opção pelo rótulo, ou pelo extra', () => {
    const value = byLabel([{ value: 'yes', label: 'Tem aula' }], { Todos: 'all' })
    expect(value(button('Tem aula'))).toBe('yes')
    expect(value(button('Todos'))).toBe('all')
    expect(value(button('Outro'))).toBeUndefined()
  })
})
