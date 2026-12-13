// @vitest-environment jsdom
import '../../../test/dom'
import { fireEvent, render, screen } from '@testing-library/react'
import { useState } from 'react'
import { describe, expect, it } from 'vitest'
import { ToggleGroup } from './ToggleGroup'

function Links({ alternate }: { alternate?: boolean }) {
  const [selected, setSelected] = useState<readonly ('with' | 'without')[]>(['with', 'without'])
  return (
    <ToggleGroup
      label="Redes"
      look="buttons"
      alternate={alternate}
      options={[
        { value: 'with', label: 'Com Link' },
        { value: 'without', label: 'Sem Link' },
      ]}
      selected={selected}
      onChange={setSelected}
    />
  )
}

const pressed = () => screen.getAllByRole('button').map((button) => button.getAttribute('aria-pressed'))

describe('ToggleGroup', () => {
  it('com alternate, desligar o único ligado liga o outro', () => {
    render(<Links alternate />)
    fireEvent.click(screen.getByRole('button', { name: 'Com Link' }))
    expect(pressed()).toEqual(['false', 'true'])
    fireEvent.click(screen.getByRole('button', { name: 'Sem Link' }))
    expect(pressed()).toEqual(['true', 'false'])
  })

  it('sem alternate, o último ligado fica ligado', () => {
    render(<Links />)
    fireEvent.click(screen.getByRole('button', { name: 'Com Link' }))
    fireEvent.click(screen.getByRole('button', { name: 'Sem Link' }))
    expect(pressed()).toEqual(['false', 'true'])
  })
})
